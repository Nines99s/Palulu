import type { Pal } from '../types/breeding';
import { getDisplayName } from '../lib/breeding';

interface PalIconProps {
  pal: Pal;
  size?: number;
  locale?: 'zh' | 'en';
  showName?: boolean;
}

export function PalIcon({ pal, size = 48, locale = 'zh', showName = false }: PalIconProps) {
  return (
    <div className="pal-icon-wrap">
      <img
        className="pal-icon"
        src={pal.iconUrl}
        alt={getDisplayName(pal, locale)}
        width={size}
        height={size}
        loading="lazy"
        onError={(e) => {
          (e.target as HTMLImageElement).src = `data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect fill="#334155" width="100%" height="100%" rx="8"/><text x="50%" y="55%" text-anchor="middle" fill="#94a3b8" font-size="10">?</text></svg>`,
          )}`;
        }}
      />
      {showName && <span className="pal-icon-name">{getDisplayName(pal, locale)}</span>}
    </div>
  );
}
