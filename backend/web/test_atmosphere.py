"""全球大气环流接口的离线测试。"""

from datetime import datetime, timezone
from unittest.mock import patch

from django.core.cache import cache
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from .atmosphere import (
    AtmosphereDataError,
    _build_section_payload,
    _require_coverage,
    _streamfunction,
    normalize_requested_time,
    wind_components,
)


class AtmosphereModelTests(SimpleTestCase):
    def test_normalize_requested_time_accepts_utc_iso_hour(self):
        value = normalize_requested_time('2024-01-15T12:00Z')
        self.assertEqual(value, datetime(2024, 1, 15, 12, tzinfo=timezone.utc))

    def test_normalize_requested_time_rejects_non_hour(self):
        with self.assertRaisesMessage(ValueError, '整点'):
            normalize_requested_time('2024-01-15T12:30')

    def test_wind_components_use_meteorological_from_direction(self):
        u_value, v_value = wind_components(10, 0)
        self.assertAlmostEqual(u_value, 0)
        self.assertAlmostEqual(v_value, -10)

        u_value, v_value = wind_components(10, 90)
        self.assertAlmostEqual(u_value, -10)
        self.assertAlmostEqual(v_value, 0)

    def test_streamfunction_has_zero_at_top_and_accumulates_downward(self):
        levels = (1000, 500, 100)
        meridional = [[2.0, 2.0, 2.0], [1.0, 1.0, 1.0]]
        result = _streamfunction((30.0, 60.0), levels, meridional)
        self.assertEqual(result[0][2], 0)
        self.assertGreater(result[0][0], result[0][1])
        self.assertGreater(result[0][0], result[1][0])

    def test_section_payload_builds_zonal_means(self):
        latitudes = (-80, -60, -40, -20, 0, 20, 40, 60, 80)
        longitudes = tuple(range(-165, 166, 30))
        levels = (1000, 850, 700, 500, 400, 300, 200, 100)
        points = []
        for _latitude in latitudes:
            for _longitude in longitudes:
                hourly = {}
                for level in levels:
                    hourly[f'wind_speed_{level}hPa'] = [10.0]
                    hourly[f'wind_direction_{level}hPa'] = [270.0]
                points.append({'hourly': hourly})

        payload = _build_section_payload(points)

        self.assertEqual(len(payload['latitudes']), len(latitudes))
        self.assertEqual(len(payload['zonalWind']), len(latitudes))
        self.assertAlmostEqual(payload['zonalWind'][1][0], 10.0, places=2)
        self.assertAlmostEqual(payload['meridionalWind'][1][0], 0.0, places=2)

    def test_coverage_rejects_mostly_missing_upstream_fields(self):
        with self.assertRaisesMessage(AtmosphereDataError, '覆盖率过低'):
            _require_coverage([None, None, 1.0], 0.5, '地面风场')


class AtmosphereEndpointTests(APITestCase):
    def setUp(self):
        cache.clear()

    @patch('web.api.build_snapshot')
    def test_snapshot_endpoint_returns_payload_and_cache_header(self, mocked):
        mocked.return_value = {'meta': {'requestedAtUtc': '2024-01-15T12:00Z'}}
        response = self.client.get(
            '/api/atmosphere/snapshot/?time=2024-01-15T12:00Z'
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['meta']['requestedAtUtc'], '2024-01-15T12:00Z')
        self.assertIn('max-age=900', response['Cache-Control'])
        mocked.assert_called_once()

    def test_snapshot_endpoint_rejects_invalid_time(self):
        response = self.client.get('/api/atmosphere/snapshot/?time=bad-time')
        self.assertEqual(response.status_code, 400)
        self.assertIn('时间格式', response.data['detail'])

    @patch('web.api.build_snapshot', side_effect=AtmosphereDataError('源站繁忙'))
    def test_snapshot_endpoint_maps_upstream_failure_to_503(self, _mocked):
        response = self.client.get(
            '/api/atmosphere/snapshot/?time=2024-01-15T12:00Z'
        )
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data['detail'], '源站繁忙')
