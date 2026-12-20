import type { Pal } from '../types/breeding';
import type { AppSection } from '../types/app';

interface HomeCollageItem {
  devName: string;
  size: number;
  top?: string;
  left?: string;
  right?: string;
  bottom?: string;
  rotate: number;
  opacity: number;
  blur?: number;
  floatDelay?: number;
}

/** 首页背景 — 高颜值 + 1.0 新增帕鲁 */
const HOME_COLLAGE: HomeCollageItem[] = [
  { devName: 'OctopusGirl_Neutral', size: 92, top: '7%', left: '5%', rotate: -14, opacity: 0.36, floatDelay: 0 },
  { devName: 'MoonChild', size: 76, top: '16%', left: '18%', rotate: 10, opacity: 0.3, floatDelay: 1.2 },
  { devName: 'SamuraiDog', size: 80, bottom: '14%', left: '7%', rotate: 8, opacity: 0.32, floatDelay: 2.4 },
  { devName: 'Alpaca', size: 84, top: '44%', left: '2%', rotate: -8, opacity: 0.28, floatDelay: 0.8 },
  { devName: 'FlowerDoll', size: 88, bottom: '20%', left: '22%', rotate: -6, opacity: 0.3, floatDelay: 1.8 },
  { devName: 'LilyQueen_Dark', size: 104, top: '8%', right: '4%', rotate: 12, opacity: 0.38, floatDelay: 0.4 },
  { devName: 'PoseidonOrca', size: 96, top: '22%', right: '14%', rotate: -10, opacity: 0.34, floatDelay: 1.6 },
  { devName: 'LegendDeer', size: 90, bottom: '12%', right: '9%', rotate: 10, opacity: 0.32, floatDelay: 2.2 },
  { devName: 'LotusDragon', size: 86, top: '50%', right: '3%', rotate: -12, opacity: 0.3, floatDelay: 1 },
  { devName: 'GoldenHorse', size: 82, top: '68%', right: '20%', rotate: 8, opacity: 0.28, floatDelay: 1.4 },
  { devName: 'NightBlueHorse', size: 78, top: '30%', left: '32%', rotate: 14, opacity: 0.22, blur: 1, floatDelay: 2.6 },
  { devName: 'GhostDragon', size: 88, bottom: '30%', right: '26%', rotate: -16, opacity: 0.26, floatDelay: 0.6 },
  { devName: 'BlueSkyDragon', size: 84, top: '58%', left: '11%', rotate: 6, opacity: 0.24, floatDelay: 2.8 },
  { devName: 'Plesiosaur', size: 80, top: '74%', left: '38%', rotate: -10, opacity: 0.22, blur: 1, floatDelay: 1.0 },
];

/** 标题上方跳动点缀 — 可爱基础帕鲁 */
const HERO_PAL_DEVS = ['SheepBall', 'PinkCat', 'WoolFox'] as const;

/** 百科图鉴卡片图标 */
const WIKI_CARD_PAL = 'WorldTreeDragon';

/** 世界地图卡片图标 */
const MAP_CARD_PAL = 'Eagle';

interface HomePageProps {
  pals: Pal[];
  breedableCount: number;
  uniqueBreedCount: number;
  onNavigate: (section: AppSection) => void;
}

export function HomePage({ pals, breedableCount, uniqueBreedCount, onNavigate }: HomePageProps) {
  const palByDev = new Map(pals.map((p) => [p.devName, p]));

  return (
    <div className="home-page">
      <div className="home-bg" aria-hidden="true">
        <div className="home-bg-grid" />
        <div className="home-bg-glow home-bg-glow-a" />
        <div className="home-bg-glow home-bg-glow-b" />
        <div className="home-bg-glow home-bg-glow-c" />
        <div className="home-pal-field">
          {HOME_COLLAGE.map((item) => {
            const pal = palByDev.get(item.devName);
            if (!pal) return null;
            return (
              <img
                key={item.devName}
                className={`home-pal-tile${item.floatDelay != null ? ' home-pal-float' : ''}`}
                src={pal.iconUrl}
                alt=""
                width={item.size}
                height={item.size}
                style={{
                  width: item.size,
                  height: item.size,
                  top: item.top,
                  left: item.left,
                  right: item.right,
                  bottom: item.bottom,
                  transform: `rotate(${item.rotate}deg)`,
                  opacity: item.opacity,
                  filter: item.blur ? `blur(${item.blur}px) saturate(1.05)` : 'saturate(1.05)',
                  animationDelay: item.floatDelay != null ? `${item.floatDelay}s` : undefined,
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            );
          })}
        </div>
        <div className="home-bg-vignette" />
      </div>

      <div className="home-content">
        <div className="home-hero">
          <p className="home-eyebrow">Palworld 1.0 · 非官方工具</p>
          <div className="home-title-row">
            {HERO_PAL_DEVS.map((devName) => {
              const pal = palByDev.get(devName);
              if (!pal) return null;
              return (
                <img
                  key={devName}
                  className="home-title-pal"
                  src={pal.iconUrl}
                  alt=""
                  width={52}
                  height={52}
                />
              );
            })}
          </div>
          <h1 className="home-title">
            Pal<span className="home-title-accent">ulu</span>
          </h1>
          <p className="home-tagline">幻兽帕鲁配种查询与常用资料百科</p>
        </div>

        <div className="home-cards">
          <button type="button" className="home-card home-card-breeding" onClick={() => onNavigate('breeding')}>
            <span className="home-card-icon" aria-hidden="true">
              {palByDev.get('SheepBall') && (
                <img src={palByDev.get('SheepBall')!.iconUrl} alt="" width={36} height={36} />
              )}
            </span>
            <span className="home-card-label">配种查询</span>
            <span className="home-card-desc">单步 A + B = C · 多代链路规划</span>
            <span className="home-card-meta">
              {breedableCount} 只可配种 · {uniqueBreedCount} 条跨物种规则
            </span>
          </button>

          <button type="button" className="home-card home-card-wiki" onClick={() => onNavigate('wiki')}>
            <span className="home-card-icon" aria-hidden="true">
              {palByDev.get(WIKI_CARD_PAL) && (
                <img src={palByDev.get(WIKI_CARD_PAL)!.iconUrl} alt="" width={36} height={36} />
              )}
            </span>
            <span className="home-card-label">百科图鉴</span>
            <span className="home-card-desc">被动词条效果 · 配种机制说明</span>
            <span className="home-card-meta">常用资料速查</span>
          </button>

          <button type="button" className="home-card home-card-map" onClick={() => onNavigate('map')}>
            <span className="home-card-icon" aria-hidden="true">
              {palByDev.get(MAP_CARD_PAL) && (
                <img src={palByDev.get(MAP_CARD_PAL)!.iconUrl} alt="" width={36} height={36} />
              )}
            </span>
            <span className="home-card-label">世界地图</span>
            <span className="home-card-desc">帕鲁戈斯岛全图 · 高清瓦片缩放</span>
            <span className="home-card-meta">拖动平移 · 双指缩放</span>
          </button>
        </div>

        <footer className="home-footer">
          <p>© {new Date().getFullYear()} Nines99 · Palulu · 著作权所有</p>
        </footer>
      </div>
    </div>
  );
}
