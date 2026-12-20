import type { Pal } from '../types/breeding';

interface HeaderCollageItem {
  devName: string;
  size: number;
  top: string;
  left?: string;
  right?: string;
  rotate: number;
  opacity: number;
}

const COLLAGE_LAYOUT: HeaderCollageItem[] = [
  { devName: 'SheepBall', size: 96, top: '6%', left: '2%', rotate: -14, opacity: 0.42 },
  { devName: 'Penguin', size: 72, top: '18%', left: '14%', rotate: 8, opacity: 0.34 },
  { devName: 'Kitsunebi', size: 80, top: '52%', left: '6%', rotate: -6, opacity: 0.36 },
  { devName: 'PinkCat', size: 64, top: '68%', left: '18%', rotate: 12, opacity: 0.3 },
  { devName: 'Anubis', size: 104, top: '8%', right: '3%', rotate: 10, opacity: 0.45 },
  { devName: 'LazyDragon', size: 88, top: '22%', right: '14%', rotate: -8, opacity: 0.38 },
  { devName: 'ElecPanda', size: 76, top: '50%', right: '8%', rotate: 6, opacity: 0.35 },
  { devName: 'BlackCentaur', size: 92, top: '62%', right: '20%', rotate: -12, opacity: 0.4 },
];

interface AppHeaderProps {
  pals: Pal[];
  breedableCount: number;
  uniqueBreedCount: number;
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  showCollage?: boolean;
}

export function AppHeader({
  pals,
  breedableCount,
  uniqueBreedCount,
  title = '幻兽帕鲁 · 配种查询',
  subtitle,
  showBack = false,
  onBack,
  showCollage = true,
}: AppHeaderProps) {
  const palByDev = new Map(pals.map((p) => [p.devName, p]));
  const resolvedSubtitle =
    subtitle ??
    `Palworld 1.0 · ${breedableCount} 只可配种 · ${uniqueBreedCount} 条跨物种规则`;

  return (
    <header className="header">
      {showCollage && (
        <div className="header-collage" aria-hidden="true">
          {COLLAGE_LAYOUT.map((item) => {
            const pal = palByDev.get(item.devName);
            if (!pal) return null;
            return (
              <img
                key={item.devName}
                className="header-pal-tile"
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
                  transform: `rotate(${item.rotate}deg)`,
                  opacity: item.opacity,
                }}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            );
          })}
        </div>
      )}
      {showCollage && <div className="header-overlay" aria-hidden="true" />}
      <div className="header-inner">
        {showBack && onBack && (
          <button type="button" className="header-back-btn" onClick={onBack}>
            ← 返回首页
          </button>
        )}
        <h1>{title}</h1>
        <p className="subtitle">{resolvedSubtitle}</p>
      </div>
    </header>
  );
}
