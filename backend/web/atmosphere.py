"""全球大气场数据的获取、抽样与教学化整理。

前端不直接下载 GRIB。本模块通过 Open-Meteo 的 GFS 全球产品取得单一 UTC
时刻的规则网格，再压缩成适合浏览器绘图的小型 JSON。近实时与历史预报使用
不同端点，但返回结构保持一致。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from math import cos, pi, radians, sin
import logging
from typing import Any

import requests
from django.core.cache import cache
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

logger = logging.getLogger(__name__)

FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
HISTORICAL_FORECAST_URL = (
    'https://historical-forecast-api.open-meteo.com/v1/forecast'
)
SOURCE_NAME = 'NOAA GFS 0.25°（经 Open-Meteo 提供）'
SOURCE_URL = 'https://open-meteo.com/en/docs/gfs-api'
DATA_MODEL = 'gfs_global'

MIN_DATA_TIME = datetime(2022, 1, 1, tzinfo=timezone.utc)
MAX_FORECAST_DAYS = 16
CACHE_VERSION = 'atmosphere-v1'
CURRENT_CACHE_SECONDS = 15 * 60
HISTORICAL_CACHE_SECONDS = 24 * 60 * 60

# 20° 是教学用原始抽样网格：足以辨认气压带、风带与急流。前端会做双线性
# 插值以改善显示，但不会伪装成原始分辨率。
MAP_LATITUDES = tuple(float(value) for value in range(-80, 81, 20))
MAP_LONGITUDES = tuple(float(value) for value in range(-180, 181, 20))

# 剖面只取对流层 1000–100 hPa。经度每 30° 取一个样本，用于求纬向平均。
SECTION_LATITUDES = tuple(float(value) for value in range(-80, 81, 20))
SECTION_LONGITUDES = tuple(float(value) for value in range(-165, 166, 30))
PRESSURE_LEVELS_HPA = (1000, 850, 700, 500, 400, 300, 200, 100)

EPSILON = 9.80665
EARTH_RADIUS_M = 6_371_000.0

MAP_VARIABLE_CHUNKS = (
    (
        'wind_speed_10m',
        'wind_direction_10m',
        'pressure_msl',
    ),
    (
        'wind_speed_250hPa',
        'wind_direction_250hPa',
        'geopotential_height_250hPa',
        'geopotential_height_500hPa',
    ),
)

SECTION_LEVEL_CHUNKS = (
    PRESSURE_LEVELS_HPA[:4],
    PRESSURE_LEVELS_HPA[4:],
)


class AtmosphereDataError(RuntimeError):
    """上游数据不可用或返回结构不完整。"""


def normalize_requested_time(raw_value: str | None) -> datetime:
    """把查询参数规范为 UTC 整点。

    Args:
        raw_value: ISO 8601 时间，例如 ``2026-11-05T12:00``。缺省时取当前整点。

    Returns:
        带 UTC 时区的整点时间。

    Raises:
        ValueError: 时间格式错误、分钟非零或超出可用范围。
    """
    now = datetime.now(timezone.utc)
    if raw_value:
        try:
            value = datetime.fromisoformat(raw_value.replace('Z', '+00:00'))
        except ValueError as exc:
            raise ValueError('时间格式应为 YYYY-MM-DDTHH:00（UTC）。') from exc
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        value = value.astimezone(timezone.utc)
        if value.minute or value.second or value.microsecond:
            raise ValueError('大气场按整点提供，请选择整点时间。')
    else:
        value = now.replace(minute=0, second=0, microsecond=0)

    upper_bound = (now + timedelta(days=MAX_FORECAST_DAYS)).replace(
        minute=0,
        second=0,
        microsecond=0,
    )
    if value < MIN_DATA_TIME:
        raise ValueError('当前接口提供 2022-01-01 之后的 GFS 历史预报数据。')
    if value > upper_bound:
        raise ValueError(f'最多可查看未来 {MAX_FORECAST_DAYS} 天的大气场。')
    return value


def snapshot_cache_key(requested_at: datetime) -> str:
    """生成与版本、模型和时间绑定的缓存键。"""
    return (
        f'{CACHE_VERSION}:{DATA_MODEL}:'
        f'{requested_at.strftime("%Y%m%d%H")}'
    )


def build_snapshot(requested_at: datetime) -> dict[str, Any]:
    """获取并整理一张全球大气场快照。"""
    key = snapshot_cache_key(requested_at)
    cached = cache.get(key)
    if cached is not None:
        return cached

    source_kind, endpoint = _endpoint_for_time(requested_at)
    map_points = _grid_points(MAP_LATITUDES, MAP_LONGITUDES)
    section_points = _grid_points(SECTION_LATITUDES, SECTION_LONGITUDES)

    try:
        with ThreadPoolExecutor(max_workers=4) as executor:
            map_futures = [
                executor.submit(
                    _fetch_points,
                    endpoint,
                    map_points,
                    variables,
                    requested_at,
                )
                for variables in MAP_VARIABLE_CHUNKS
            ]
            section_futures = [
                executor.submit(
                    _fetch_points,
                    endpoint,
                    section_points,
                    _section_variables(levels),
                    requested_at,
                )
                for levels in SECTION_LEVEL_CHUNKS
            ]
            map_chunks = [
                future.result()
                for future in map_futures
            ]
            section_chunks = [
                future.result()
                for future in section_futures
            ]
            map_points = _merge_hourly_chunks(
                map_chunks,
                len(map_points),
            )
            section_points = _merge_hourly_chunks(
                section_chunks,
                len(section_points),
            )
    except AtmosphereDataError:
        raise
    except Exception as exc:
        logger.exception('Unexpected atmospheric data failure')
        raise AtmosphereDataError('全球大气场暂时无法获取。') from exc

    map_payload = _build_map_payload(map_points)
    section_payload = _build_section_payload(section_points)
    _require_coverage(
        map_payload['surfaceWindSpeed'],
        minimum_ratio=0.6,
        label='地面风场',
    )
    _require_coverage(
        [
            value
            for row in section_payload['zonalWind']
            for value in row
        ],
        minimum_ratio=0.5,
        label='纬向剖面',
    )

    snapshot = {
        'meta': {
            'requestedAtUtc': requested_at.isoformat().replace('+00:00', 'Z'),
            'dataTimeUtc': requested_at.isoformat().replace('+00:00', 'Z'),
            'source': SOURCE_NAME,
            'sourceUrl': SOURCE_URL,
            'sourceKind': source_kind,
            'model': DATA_MODEL,
            'mapResolutionDegrees': 20,
            'sectionLongitudeSamples': len(SECTION_LONGITUDES),
            'pressureLevelsHpa': list(PRESSURE_LEVELS_HPA),
            'notice': (
                '三圈环流是气候平均概念；当前剖面用单一时刻的纬向平均'
                '经向质量流函数辅助判读。'
            ),
        },
        'grid': map_payload,
        'section': section_payload,
    }

    ttl = (
        CURRENT_CACHE_SECONDS
        if requested_at >= datetime.now(timezone.utc) - timedelta(days=2)
        else HISTORICAL_CACHE_SECONDS
    )
    cache.set(key, snapshot, timeout=ttl)
    return snapshot


def _endpoint_for_time(requested_at: datetime) -> tuple[str, str]:
    """选择近实时预报端点或历史预报端点。"""
    now = datetime.now(timezone.utc)
    if requested_at >= now - timedelta(days=5):
        return (
            'forecast' if requested_at > now else 'recent',
            FORECAST_URL,
        )
    return 'historical', HISTORICAL_FORECAST_URL


def _grid_points(
    latitudes: tuple[float, ...],
    longitudes: tuple[float, ...],
) -> tuple[tuple[float, float], ...]:
    return tuple((lat, lon) for lat in latitudes for lon in longitudes)


def _section_variables(levels: tuple[int, ...]) -> tuple[str, ...]:
    return tuple(
        variable
        for level in levels
        for variable in (
            f'wind_speed_{level}hPa',
            f'wind_direction_{level}hPa',
        )
    )


def _merge_hourly_chunks(
    chunks: list[list[dict[str, Any]]],
    point_count: int,
) -> list[dict[str, Any]]:
    """把分批取得的变量按网格点合并。"""
    merged = [{'hourly': {}} for _ in range(point_count)]
    for points in chunks:
        if len(points) != point_count:
            raise AtmosphereDataError('分批返回的网格数据长度不一致。')
        for index, point in enumerate(points):
            merged[index]['hourly'].update(point.get('hourly', {}))
    return merged


def _request_session() -> requests.Session:
    retry = Retry(
        total=2,
        connect=2,
        read=2,
        status=2,
        backoff_factor=0.45,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=frozenset({'GET'}),
        respect_retry_after_header=True,
    )
    adapter = HTTPAdapter(max_retries=retry)
    session = requests.Session()
    session.mount('https://', adapter)
    session.headers.update(
        {
            'User-Agent': 'GeoHub-Atmosphere-Lab/1.0',
            'Accept': 'application/json',
        }
    )
    return session


def _fetch_points(
    endpoint: str,
    points: tuple[tuple[float, float], ...],
    variables: tuple[str, ...],
    requested_at: datetime,
) -> list[dict[str, Any]]:
    """从 Open-Meteo 获取多点、单小时的 GFS 数据。"""
    params: dict[str, str] = {
        'latitude': ','.join(f'{lat:g}' for lat, _ in points),
        'longitude': ','.join(f'{lon:g}' for _, lon in points),
        'hourly': ','.join(variables),
        'timezone': 'GMT',
        'wind_speed_unit': 'ms',
        'models': DATA_MODEL,
        'start_hour': requested_at.strftime('%Y-%m-%dT%H:00'),
        'end_hour': requested_at.strftime('%Y-%m-%dT%H:00'),
    }
    if endpoint == HISTORICAL_FORECAST_URL:
        params['start_date'] = requested_at.strftime('%Y-%m-%d')
        params['end_date'] = requested_at.strftime('%Y-%m-%d')

    try:
        with _request_session() as session:
            response = session.get(endpoint, params=params, timeout=(12, 55))
            response.raise_for_status()
            payload = response.json()
    except requests.RequestException as exc:
        logger.warning('Open-Meteo unavailable: %s', exc)
        raise AtmosphereDataError('上游全球大气数据源暂时不可用。') from exc
    except ValueError as exc:
        logger.warning('Open-Meteo returned invalid JSON: %s', exc)
        raise AtmosphereDataError('上游数据格式异常。') from exc

    items = payload if isinstance(payload, list) else [payload]
    if len(items) != len(points):
        raise AtmosphereDataError('上游返回的网格点数不完整。')
    for point in items:
        if not isinstance(point, dict) or not isinstance(point.get('hourly'), dict):
            raise AtmosphereDataError('上游返回的数据结构不完整。')
    return items


def _value(point: dict[str, Any], variable: str) -> float | None:
    values = point.get('hourly', {}).get(variable)
    if not isinstance(values, list) or not values:
        return None
    value = values[0]
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _rounded(
    value: float | None,
    digits: int = 1,
) -> float | None:
    return None if value is None else round(value, digits)


def _require_coverage(
    values: list[float | None],
    minimum_ratio: float,
    label: str,
) -> None:
    """拒绝所需变量几乎全部缺失的上游响应。"""
    if not values:
        raise AtmosphereDataError(f'{label}没有可用数据。')
    valid = sum(value is not None for value in values)
    if valid / len(values) < minimum_ratio:
        raise AtmosphereDataError(
            f'{label}数据覆盖率过低（{valid}/{len(values)}）。'
        )


def _build_map_payload(points: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        'latitudes': list(MAP_LATITUDES),
        'longitudes': list(MAP_LONGITUDES),
        'surfaceWindSpeed': [
            _rounded(_value(point, 'wind_speed_10m')) for point in points
        ],
        'surfaceWindDirection': [
            _rounded(_value(point, 'wind_direction_10m')) for point in points
        ],
        'meanSeaLevelPressure': [
            _rounded(_value(point, 'pressure_msl'), 0) for point in points
        ],
        'jetWindSpeed': [
            _rounded(_value(point, 'wind_speed_250hPa')) for point in points
        ],
        'jetWindDirection': [
            _rounded(_value(point, 'wind_direction_250hPa')) for point in points
        ],
        'height250': [
            _rounded(_value(point, 'geopotential_height_250hPa'), 0)
            for point in points
        ],
        'height500': [
            _rounded(_value(point, 'geopotential_height_500hPa'), 0)
            for point in points
        ],
    }


def wind_components(
    speed: float | None,
    direction_degrees: float | None,
) -> tuple[float | None, float | None]:
    """把气象风向（风的来向）转换为东向、北向分量。"""
    if speed is None or direction_degrees is None:
        return None, None
    theta = radians(direction_degrees)
    return -speed * sin(theta), -speed * cos(theta)


def _build_section_payload(points: list[dict[str, Any]]) -> dict[str, Any]:
    lon_count = len(SECTION_LONGITUDES)
    level_count = len(PRESSURE_LEVELS_HPA)
    zonal_wind: list[list[float | None]] = []
    meridional_wind: list[list[float | None]] = []

    for lat_index in range(len(SECTION_LATITUDES)):
        u_row: list[float | None] = []
        v_row: list[float | None] = []
        for level in PRESSURE_LEVELS_HPA:
            u_values: list[float] = []
            v_values: list[float] = []
            start = lat_index * lon_count
            for point in points[start : start + lon_count]:
                speed = _value(point, f'wind_speed_{level}hPa')
                direction = _value(point, f'wind_direction_{level}hPa')
                u_value, v_value = wind_components(speed, direction)
                if u_value is not None and v_value is not None:
                    u_values.append(u_value)
                    v_values.append(v_value)
            if not u_values:
                u_row.append(None)
                v_row.append(None)
            else:
                u_row.append(round(sum(u_values) / len(u_values), 2))
                v_row.append(round(sum(v_values) / len(v_values), 2))
        zonal_wind.append(u_row)
        meridional_wind.append(v_row)

    streamfunction = _streamfunction(
        SECTION_LATITUDES,
        PRESSURE_LEVELS_HPA,
        meridional_wind,
    )
    if len(streamfunction[0]) != level_count:
        raise AtmosphereDataError('剖面数据维度异常。')

    return {
        'latitudes': list(SECTION_LATITUDES),
        'levelsHpa': list(PRESSURE_LEVELS_HPA),
        'zonalWind': zonal_wind,
        'meridionalWind': meridional_wind,
        'streamfunction': streamfunction,
    }


def _streamfunction(
    latitudes: tuple[float, ...],
    levels_hpa: tuple[int, ...],
    meridional_wind: list[list[float | None]],
) -> list[list[float | None]]:
    """按 ``∫ v dp`` 估算纬向平均经向质量流函数。

    返回值缩放为 10⁹ kg/s，仅用于比较环流方向与结构。由于缺少 0–10 hPa
    的顶层资料，这里将 10 hPa 作为积分上界；对对流层三圈环流的教学判读足够。
    """
    ascending = sorted(
        ((level, index) for index, level in enumerate(levels_hpa)),
        key=lambda item: item[0],
    )
    output = [
        [None for _ in levels_hpa]
        for _ in latitudes
    ]

    for lat_index, latitude in enumerate(latitudes):
        scale = 2 * pi * EARTH_RADIUS_M * cos(radians(latitude)) / EPSILON
        integral = 0.0
        previous_pressure = None
        previous_v = 0.0
        for level, source_index in ascending:
            value = meridional_wind[lat_index][source_index]
            current_v = 0.0 if value is None else value
            pressure_pa = level * 100.0
            if previous_pressure is not None:
                integral += (
                    0.5
                    * (previous_v + current_v)
                    * (pressure_pa - previous_pressure)
                )
            output[lat_index][source_index] = round(
                scale * integral * 1e-9,
                3,
            )
            previous_pressure = pressure_pa
            previous_v = current_v
    return output
