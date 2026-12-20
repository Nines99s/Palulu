import { useState } from 'react';
import { PAL_ELEMENTS, type PalElement } from '../data/palElements';

interface PalElementBadgeProps {
  element: PalElement;
  size?: number;
}

/** 游戏内属性图标（T_Icon_element），透明底色圆角徽章，无文字 */
export function PalElementBadge({ element, size = 16 }: PalElementBadgeProps) {
  const meta = PAL_ELEMENTS[element];
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="element-text" title={meta.label}>{meta.label}</span>;
  return (
    <span className={`wiki-pal-elem-badge ${meta.className}`} title={meta.label} aria-label={meta.label}>
      <img
        className="wiki-pal-elem-icon" onError={() => setBroken(true)}
        src={meta.iconUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
      />
    </span>
  );
}

interface PalElementBadgesProps {
  elements: string[];
  size?: number;
}

export function PalElementBadges({ elements, size = 16 }: PalElementBadgesProps) {
  const parsed = elements.filter((e): e is PalElement => e in PAL_ELEMENTS);
  if (parsed.length === 0) return null;

  return (
    <div className="wiki-pal-elem-badges">
      {parsed.map((element) => (
        <PalElementBadge key={element} element={element} size={size} />
      ))}
    </div>
  );
}
