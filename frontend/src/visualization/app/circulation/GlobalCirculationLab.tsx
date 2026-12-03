import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon } from "../home/Icons";
import { BrandMark } from "../home/Icons";
import type { Theme } from "../theme";
import { fetchAtmosphereSnapshot } from "./api";
import { CirculationMap } from "./CirculationMap";
import { ZonalCirculation } from "./ZonalCirculation";
import {
  JET_BINS,
  SURFACE_WIND_BINS,
  formatLatitude,
  formatLongitude,
  formatUtcTime,
  latitudeBandName,
  windDirectionLabel,
} from "./model";
import type {
  AtmosphereSnapshot,
  CirculationMode,
  MapProbe,
  SectionProbe,
} from "./types";
import "./circulation.css";

interface GlobalCirculationLabProps {
  theme: Theme;
  onToggleTheme: () => void;
  onBackHome: () => void;
}

interface ModeDefinition {
  id: CirculationMode;
  index: string;
  title: string;
  short: string;
  kicker: string;
  description: string;
}

type Probe = MapProbe | SectionProbe;

const MODES: ModeDefinition[] = [
  {
    id: "surface",
    index: "01",
    title: "地面风与气压",
    short: "地面",
    kicker: "SURFACE CIRCULATION",
    description:
      "海平面气压等值线与 10 m 风场叠合。注意赤道低压、副热带高压和副极地低压所在的纬度。",
  },
  {
    id: "jet",
    index: "02",
    title: "250 hPa 急流",
    short: "急流",
    kicker: "UPPER-LEVEL JET",
    description:
      "用 250 hPa 风速显示急流核心，以 500 hPa 位势高度等值线辅助辨认槽脊和急流弯曲。",
  },
  {
    id: "circulation",
    index: "03",
    title: "三圈环流",
    short: "环流",
    kicker: "MERIDIONAL OVERTURNING",
    description:
      "背景是纬向风，深色等值线是经向质量流函数。上升支、下沉支与高低空回流共同构成环流圈。",
  },
];

const CELL_CARDS = [
  {
    id: "hadley",
    latitude: 15,
    name: "哈得来环流",
    english: "HADLEY",
    range: "0°—30°",
    tone: "热带",
    description:
      "赤道附近空气受热上升，高空向极流动，在副热带下沉；近地面则形成信风和副热带高压。",
  },
  {
    id: "ferrel",
    latitude: 45,
    name: "费雷尔环流",
    english: "FERREL",
    range: "30°—60°",
    tone: "中纬",
    description:
      "热力上是被动环流圈，由中纬天气系统和涡旋维持。近地面盛行西风，向极输送热量与水汽。",
  },
  {
    id: "polar",
    latitude: 72,
    name: "极地环流",
    english: "POLAR",
    range: "60°—90°",
    tone: "高纬",
    description:
      "极地冷却下沉、近地面向赤道流出，在 60° 附近抬升。它与极锋和中纬气旋活动紧密相关。",
  },
] as const;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function utcParts(value = new Date()): { date: string; hour: string } {
  return {
    date: `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(
      value.getUTCDate(),
    )}`,
    hour: pad(value.getUTCHours()),
  };
}

function latestSynopticParts(value = new Date()): { date: string; hour: string } {
  const parts = utcParts(value);
  const synopticHour = Math.floor(Number(parts.hour) / 6) * 6;
  return { date: parts.date, hour: pad(synopticHour) };
}

function dateInputValue(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate(),
  )}`;
}

function maxDateValue(): string {
  return dateInputValue(new Date(Date.now() + 16 * 86_400_000));
}

function requestTime(date: string, hour: string): string {
  return `${date}T${hour}:00`;
}

function formatSpeed(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(1)} m/s`;
}

function formatPressure(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(0)} hPa`;
}

function formatHeight(value: number | null): string {
  return value === null ? "—" : `${value.toFixed(0)} m`;
}

export default function GlobalCirculationLab({
  theme,
  onToggleTheme,
  onBackHome,
}: GlobalCirculationLabProps) {
  const initial = latestSynopticParts();
  const [mode, setMode] = useState<CirculationMode>("surface");
  const [draftDate, setDraftDate] = useState(initial.date);
  const [draftHour, setDraftHour] = useState(initial.hour);
  const [requestedTime, setRequestedTime] = useState(
    requestTime(initial.date, initial.hour),
  );
  const [snapshot, setSnapshot] = useState<AtmosphereSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [probe, setProbe] = useState<Probe | null>(null);
  const [selectedLatitude, setSelectedLatitude] = useState(30);
  const [jetThreshold, setJetThreshold] = useState(30);
  const [announcement, setAnnouncement] = useState(
    "正在载入全球 GFS 大气场。",
  );
  const cacheRef = useRef(new Map<string, AtmosphereSnapshot>());
  const requestIdRef = useRef(0);
  const activeMode = MODES.find((item) => item.id === mode) ?? MODES[0];

  const loadTime = useCallback(async (time: string) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const cached = cacheRef.current.get(time);
    if (cached) {
      setSnapshot(cached);
      setLoading(false);
      setError("");
      setAnnouncement(`已切换到 ${formatUtcTime(cached.meta.dataTimeUtc)} UTC。`);
      return;
    }

    setLoading(true);
    setError("");
    setAnnouncement(`正在获取 ${time.replace("T", " ")} UTC 的全球大气场。`);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    try {
      const next = await fetchAtmosphereSnapshot(time, controller.signal);
      if (requestIdRef.current !== requestId) return;
      cacheRef.current.set(time, next);
      setSnapshot(next);
      setAnnouncement(
        `全球大气场已载入：${formatUtcTime(next.meta.dataTimeUtc)} UTC。`,
      );
    } catch (caught) {
      if (requestIdRef.current !== requestId) return;
      if (caught instanceof DOMException && caught.name === "AbortError") {
        setError("全球场请求超时，请稍后重试。");
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "全球大气场暂时无法获取。",
        );
      }
      setAnnouncement("全球大气场载入失败。");
    } finally {
      window.clearTimeout(timeout);
      if (requestIdRef.current === requestId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTime(requestedTime);
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadTime, requestedTime]);

  const maxJet = useMemo(() => {
    const values = snapshot?.grid.jetWindSpeed.filter(
      (value): value is number => value !== null,
    );
    return values?.length ? Math.max(...values) : null;
  }, [snapshot]);

  const selectedBand = latitudeBandName(selectedLatitude);
  const visibleProbe = probe;

  function submitTime() {
    const time = requestTime(draftDate, draftHour);
    setRequestedTime(time);
  }

  function jumpToOffset(days: number) {
    const next = new Date(Date.now() + days * 86_400_000);
    const parts = latestSynopticParts(next);
    setDraftDate(parts.date);
    setDraftHour(parts.hour);
    setRequestedTime(requestTime(parts.date, parts.hour));
  }

  function selectLatitude(latitude: number) {
    setSelectedLatitude(latitude);
    setAnnouncement(
      `已选择 ${formatLatitude(latitude)}，属于${latitudeBandName(latitude)}。`,
    );
  }

  const modeHelp =
    mode === "surface"
      ? {
          title: "先找气压带，再看风如何斜穿等压线",
          items: [
            "赤道附近找低压带与辐合风。",
            "30° 附近找副热带高压和信风回流。",
            "40°—60° 附近寻找西风与移动性低压。",
          ],
        }
      : mode === "jet"
        ? {
            title: "把急流看成一条会弯曲的高速带",
            items: [
              `当前阈值：${jetThreshold} m/s，只看达到阈值的核心。`,
              "副热带急流多在 25°—35°，极锋急流多在 40°—60°。",
              "500 hPa 等高线的槽前常对应急流加速和天气系统发展。",
            ],
          }
        : {
            title: "沿逆时针/顺时针环流圈判断上升与下沉",
            items: [
              "点击环流圈卡片，地图与剖面同步选中对应纬度。",
              "等值线越密，说明经向环流和垂直运动越强。",
              "单时次剖面用于观察，稳定三圈结构需季节平均验证。",
            ],
          };

  return (
    <div className="cir-app" data-theme={theme}>
      <a className="cir-skip-link" href="#cir-workbench">
        跳到全球大气场实验
      </a>
      <header className="cir-topbar">
        <button
          aria-label="返回可视化实验室"
          className="cir-brand"
          onClick={onBackHome}
          type="button"
        >
          <BrandMark className="cir-brand-mark" />
          <span>
            <strong>全球大气环流实验室</strong>
            <small>QUANHEZI · PLANETARY CIRCULATION</small>
          </span>
        </button>
        <div className="cir-topbar-meta">
          <span>全球 GFS 网格</span>
          <i aria-hidden="true" />
          <span>Equal Earth</span>
          <i aria-hidden="true" />
          <span>UTC 时间</span>
        </div>
        <div className="cir-topbar-actions">
          <button
            aria-label={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
            className="cir-icon-button"
            onClick={onToggleTheme}
            title={theme === "dark" ? "切换到浅色主题" : "切换到深色主题"}
            type="button"
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
          </button>
          <button className="cir-home-button" onClick={onBackHome} type="button">
            实验室目录
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>

      <main className="cir-main">
        <section className="cir-hero" aria-labelledby="cir-title">
          <div className="cir-hero-copy">
            <span className="cir-kicker">ATMOSPHERE / 大气环流</span>
            <h1 id="cir-title">
              从一张全球场，
              <br />
              读出风带、急流与<span>三圈环流</span>。
            </h1>
            <p>
              选择任一 UTC 时次，获取 NOAA GFS 的全球风场与气压场；
              在等面积世界图上追踪天气尺度波动，再切换剖面观察纬向平均环流。
            </p>
          </div>
          <div className="cir-hero-summary" aria-label="当前数据摘要">
            <div>
              <span>资料时次</span>
              <strong>
                {snapshot ? formatUtcTime(snapshot.meta.dataTimeUtc) : "读取中"}
              </strong>
              <small>UTC</small>
            </div>
            <div>
              <span>急流核心</span>
              <strong>{maxJet === null ? "—" : maxJet.toFixed(0)}</strong>
              <small>m / s · 250 hPa</small>
            </div>
            <div>
              <span>网格</span>
              <strong>{snapshot?.meta.mapResolutionDegrees ?? "—"}°</strong>
              <small>GFS · 双线性显示</small>
            </div>
            <div>
              <span>资料类型</span>
              <strong>
                {snapshot?.meta.sourceKind === "historical"
                  ? "历史预报"
                  : snapshot?.meta.sourceKind === "forecast"
                    ? "业务预报"
                    : "近实时"}
              </strong>
              <small>NOAA GFS</small>
            </div>
          </div>
        </section>

        <section className="cir-databar" aria-label="时间与数据来源">
          <div className="cir-time-form">
            <label>
              <span>日期</span>
              <input
                max={maxDateValue()}
                min="2022-01-01"
                onChange={(event) => setDraftDate(event.target.value)}
                type="date"
                value={draftDate}
              />
            </label>
            <label>
              <span>UTC 小时</span>
              <select
                onChange={(event) => setDraftHour(event.target.value)}
                value={draftHour}
              >
                {Array.from({ length: 24 }, (_, hour) => pad(hour)).map(
                  (hour) => (
                    <option key={hour} value={hour}>
                      {hour}:00
                    </option>
                  ),
                )}
              </select>
            </label>
            <button
              className="cir-load-button"
              disabled={loading}
              onClick={submitTime}
              type="button"
            >
              {loading ? "正在载入…" : "载入此全球场"}
              <Icon name="arrowRight" size={15} />
            </button>
          </div>
          <div className="cir-quick-times" aria-label="快速切换时间">
            <button onClick={() => jumpToOffset(0)} type="button">
              最近时次
            </button>
            <button onClick={() => jumpToOffset(-1)} type="button">
              24 小时前
            </button>
            <button onClick={() => jumpToOffset(-7)} type="button">
              7 天前
            </button>
          </div>
          <a
            className="cir-source"
            href={snapshot?.meta.sourceUrl ?? "https://open-meteo.com/en/docs/gfs-api"}
            rel="noopener noreferrer"
            target="_blank"
          >
            数据：{snapshot?.meta.source ?? "NOAA GFS / Open-Meteo"}
            <span aria-hidden="true">↗</span>
          </a>
        </section>

        <nav className="cir-mode-tabs" aria-label="大气场视图">
          {MODES.map((item) => (
            <button
              aria-pressed={mode === item.id}
              className={mode === item.id ? "is-active" : ""}
              key={item.id}
              onClick={() => {
                setMode(item.id);
                setProbe(null);
              }}
              type="button"
            >
              <span>{item.index}</span>
              <strong>{item.title}</strong>
              <small>{item.kicker}</small>
            </button>
          ))}
        </nav>

        <section className="cir-workbench" id="cir-workbench">
          <div className="cir-main-column">
            <article className="cir-visual-card" aria-busy={loading}>
              <header className="cir-card-head">
                <div>
                  <span className="cir-card-kicker">{activeMode.kicker}</span>
                  <h2>{activeMode.title}</h2>
                  <p>{activeMode.description}</p>
                </div>
                <div className="cir-card-badges">
                  <span className="cir-live-badge">
                    <i />
                    {loading ? "FETCHING" : "GFS"}
                  </span>
                  <span>UTC</span>
                </div>
              </header>

              <div className="cir-visual-stage">
                {!snapshot && loading && <LoadingState />}
                {!snapshot && !loading && error && (
                  <ErrorState message={error} onRetry={() => loadTime(requestedTime)} />
                )}
                {snapshot && (
                  <>
                    {mode === "circulation" ? (
                      <ZonalCirculation
                        onProbeChange={setProbe}
                        onSelectedLatitude={selectLatitude}
                        section={snapshot.section}
                        selectedLatitude={selectedLatitude}
                      />
                    ) : (
                      <CirculationMap
                        jetThreshold={jetThreshold}
                        mode={mode}
                        onProbeChange={setProbe}
                        onSelectedLatitude={selectLatitude}
                        selectedLatitude={selectedLatitude}
                        snapshot={snapshot}
                      />
                    )}
                    {loading && (
                      <div className="cir-refreshing" role="status">
                        <span />
                        正在更新全球场…
                      </div>
                    )}
                    {error && !loading && (
                      <div className="cir-inline-error" role="alert">
                        <span>{error}</span>
                        <button
                          onClick={() => loadTime(requestedTime)}
                          type="button"
                        >
                          重试
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {snapshot && (
                <>
                  <Legend mode={mode} jetThreshold={jetThreshold} />
                  <ProbeReadout
                    mode={mode}
                    probe={visibleProbe}
                    selectedLatitude={selectedLatitude}
                  />
                  <div className="cir-band-shortcuts" aria-label="纬度带快捷选择">
                    {[
                      { label: "低纬 / 哈得来", latitude: 15 },
                      { label: "中纬 / 费雷尔", latitude: 45 },
                      { label: "高纬 / 极地", latitude: 72 },
                    ].map((item) => (
                      <button
                        aria-pressed={
                          Math.abs(selectedLatitude - item.latitude) < 1
                        }
                        key={item.label}
                        onClick={() => selectLatitude(item.latitude)}
                        type="button"
                      >
                        <span>{formatLatitude(item.latitude)}</span>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </article>

            <article className="cir-reading-card">
              <div>
                <span className="cir-card-kicker">READING GUIDE / 读图顺序</span>
                <h2>{modeHelp.title}</h2>
              </div>
              <ol>
                {modeHelp.items.map((item, index) => (
                  <li key={item}>
                    <span>{pad(index + 1)}</span>
                    {item}
                  </li>
                ))}
              </ol>
            </article>
          </div>

          <aside className="cir-side">
            {mode === "jet" && snapshot && (
              <section className="cir-side-card">
                <div className="cir-side-heading">
                  <span>JET THRESHOLD</span>
                  <strong>{jetThreshold} m/s</strong>
                </div>
                <input
                  aria-label="急流风速显示阈值"
                  max="80"
                  min="20"
                  onChange={(event) => setJetThreshold(Number(event.target.value))}
                  step="5"
                  type="range"
                  value={jetThreshold}
                />
                <p>
                  阈值越高，画面越只保留最狭窄的高速核心。比较冬季和夏季时，
                  应保持同一阈值。
                </p>
              </section>
            )}

            <section className="cir-side-card">
              <div className="cir-side-heading">
                <span>SELECTION / 当前纬度</span>
                <strong>{formatLatitude(selectedLatitude)}</strong>
              </div>
              <div className="cir-band-result">
                <span>{selectedBand}</span>
                <strong>
                  {Math.abs(selectedLatitude) < 30
                    ? "上升运动活跃，近地面信风向赤道汇聚"
                    : Math.abs(selectedLatitude) < 60
                      ? "中纬西风与天气涡旋向极输送热量"
                      : "极地冷却下沉，近地面东风向外流出"}
                </strong>
              </div>
              <p>
                点击地图、剖面或下方纬度带，会把选择同步到另一个视图。
              </p>
            </section>

            <section className="cir-cell-list">
              <div className="cir-side-heading">
                <span>THREE CELLS / 三圈环流</span>
                <strong>教学判读</strong>
              </div>
              {CELL_CARDS.map((cell) => (
                <button
                  className={
                    Math.abs(selectedLatitude - cell.latitude) < 1
                      ? "is-active"
                      : ""
                  }
                  key={cell.id}
                  onClick={() => {
                    setMode("circulation");
                    selectLatitude(cell.latitude);
                  }}
                  type="button"
                >
                  <span className="cir-cell-index">{cell.english}</span>
                  <strong>{cell.name}</strong>
                  <small>{cell.range} · {cell.tone}</small>
                  <p>{cell.description}</p>
                  <i aria-hidden="true">→</i>
                </button>
              ))}
            </section>

            <section className="cir-data-note">
              <span>DATA NOTE</span>
              <p>
                {snapshot?.meta.notice ??
                  "正在读取数据说明。三圈环流是气候平均概念，单时次剖面需要谨慎解释。"}
              </p>
            </section>
          </aside>
        </section>

        <section className="cir-principles" aria-labelledby="cir-principles-title">
          <div className="cir-principles-head">
            <span className="cir-card-kicker">FROM FIELD TO CIRCULATION</span>
            <h2 id="cir-principles-title">同一组大气场，三种读图尺度。</h2>
          </div>
          <div className="cir-principle-grid">
            <article>
              <span>01 / 地面</span>
              <h3>气压差驱动风，摩擦改变交角</h3>
              <p>
                海平面气压显示大尺度高低压分布；近地面风受气压梯度力、
                地转偏向力与摩擦共同控制，因此会斜穿等压线。
              </p>
            </article>
            <article>
              <span>02 / 高空</span>
              <h3>急流位于强温度梯度与位势高度密集带</h3>
              <p>
                250 hPa 风速带常沿 500 hPa 槽脊弯曲。副热带急流与极锋急流
                在季节变化中会增强、减弱或彼此接近。
              </p>
            </article>
            <article>
              <span>03 / 平均</span>
              <h3>三圈环流需要纬向平均与时间平均</h3>
              <p>
                经向质量流函数把纬向平均的南北风与垂直运动联系起来；
                稳定的哈得来、费雷尔与极地环流应从季节或多时次平均中确认。
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="cir-footer">
        <div>
          <BrandMark className="cir-footer-mark" />
          <p>
            全球大气环流实验室 · GFS 教学抽样网格，不用于业务预报或灾害决策。
          </p>
        </div>
        <button onClick={onBackHome} type="button">
          返回实验室目录 ↑
        </button>
      </footer>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="cir-loading" role="status">
      <span className="cir-loading-orbit" aria-hidden="true">
        <i />
      </span>
      <strong>正在读取全球 GFS 场</strong>
      <p>首次载入需要从上游汇总规则网格，通常需要数秒。</p>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="cir-error" role="alert">
      <span>DATA UNAVAILABLE</span>
      <h3>这一时次暂时没有载入成功</h3>
      <p>{message}</p>
      <button onClick={onRetry} type="button">
        重新载入
      </button>
    </div>
  );
}

function Legend({
  mode,
  jetThreshold,
}: {
  mode: CirculationMode;
  jetThreshold: number;
}) {
  if (mode === "circulation") {
    return (
      <div className="cir-legend">
        <div className="cir-legend-ramp">
          <span>经向风 / 纬向风剖面</span>
          <div className="cir-gradient cir-gradient--wind" />
          <div className="cir-legend-ends">
            <span>东风</span>
            <span>0</span>
            <span>西风</span>
          </div>
        </div>
        <div className="cir-legend-line">
          <i />
          经向质量流函数等值线
        </div>
        <span className="cir-legend-note">单位：m/s · 流函数为相对强度</span>
      </div>
    );
  }

  const bins = mode === "jet" ? JET_BINS : SURFACE_WIND_BINS;
  return (
    <div className="cir-legend">
      <div className="cir-legend-ramp">
        <span>{mode === "jet" ? "250 hPa 风速" : "10 m 风速"} / m·s⁻¹</span>
        <div
          className={
            mode === "jet"
              ? "cir-gradient cir-gradient--jet"
              : "cir-gradient cir-gradient--surface"
          }
        />
        <div className="cir-legend-ends">
          {bins.map((value, index) => (
            <span key={value}>
              {index === bins.length - 1 ? `${value}+` : value}
            </span>
          ))}
        </div>
      </div>
      {mode === "surface" ? (
        <div className="cir-legend-line">
          <i />
          等压线间隔 12 hPa
        </div>
      ) : (
        <div className="cir-legend-line">
          <i className="is-dashed" />
          500 hPa 位势高度 · 200 m 间隔
        </div>
      )}
      {mode === "jet" && (
        <span className="cir-legend-note">显示阈值：≥ {jetThreshold} m/s</span>
      )}
    </div>
  );
}

function ProbeReadout({
  mode,
  probe,
  selectedLatitude,
}: {
  mode: CirculationMode;
  probe: Probe | null;
  selectedLatitude: number;
}) {
  if (mode === "circulation") {
    const sectionProbe = probe && "levelHpa" in probe ? probe : null;
    return (
      <div className="cir-probe" aria-live="polite">
        <span className="cir-probe-title">
          <i />
          {sectionProbe
            ? "剖面探针"
            : `${formatLatitude(selectedLatitude)} · ${latitudeBandName(selectedLatitude)}`}
        </span>
        <div>
          <span>纬度</span>
          <strong>{formatLatitude(sectionProbe?.latitude ?? selectedLatitude)}</strong>
        </div>
        <div>
          <span>气压</span>
          <strong>
            {sectionProbe ? `${sectionProbe.levelHpa.toFixed(0)} hPa` : "悬停读取"}
          </strong>
        </div>
        <div>
          <span>纬向风</span>
          <strong>{formatSpeed(sectionProbe?.zonalWind ?? null)}</strong>
        </div>
        <div>
          <span>经向风</span>
          <strong>{formatSpeed(sectionProbe?.meridionalWind ?? null)}</strong>
        </div>
      </div>
    );
  }

  const mapProbe = probe && "meanSeaLevelPressure" in probe ? probe : null;
  return (
    <div className="cir-probe" aria-live="polite">
      <span className="cir-probe-title">
        <i />
        {mapProbe
          ? `${formatLatitude(mapProbe.latitude)} · ${formatLongitude(mapProbe.longitude)}`
          : `已选 ${formatLatitude(selectedLatitude)} · 悬停读取`}
      </span>
      {mode === "surface" ? (
        <>
          <div>
            <span>海平面气压</span>
            <strong>{formatPressure(mapProbe?.meanSeaLevelPressure ?? null)}</strong>
          </div>
          <div>
            <span>10 m 风速</span>
            <strong>{formatSpeed(mapProbe?.surfaceWindSpeed ?? null)}</strong>
          </div>
          <div>
            <span>风向</span>
            <strong>
              {windDirectionLabel(mapProbe?.surfaceWindDirection ?? null)}
            </strong>
          </div>
          <div>
            <span>所在风带</span>
            <strong>{latitudeBandName(mapProbe?.latitude ?? selectedLatitude)}</strong>
          </div>
        </>
      ) : (
        <>
          <div>
            <span>250 hPa 风速</span>
            <strong>{formatSpeed(mapProbe?.jetWindSpeed ?? null)}</strong>
          </div>
          <div>
            <span>500 hPa 高度</span>
            <strong>{formatHeight(mapProbe?.height500 ?? null)}</strong>
          </div>
          <div>
            <span>风向</span>
            <strong>{windDirectionLabel(mapProbe?.jetWindDirection ?? null)}</strong>
          </div>
          <div>
            <span>判读带</span>
            <strong>{latitudeBandName(mapProbe?.latitude ?? selectedLatitude)}</strong>
          </div>
        </>
      )}
    </div>
  );
}
