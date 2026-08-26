import type { SkillElement } from './activeSkills';
import { SKILL_ELEMENTS } from './activeSkills';

export type PalElement = SkillElement;

const ICON_BASE = 'https://cdn.paldb.cc/image/Pal/Texture/UI/Main_Menu';

/** paldb T_prt_palstatus_element_XX 与游戏属性对应 */
const ELEMENT_ICON_INDEX: Record<PalElement, string> = {
  Neutral: '00',
  Fire: '01',
  Water: '02',
  Electric: '03',
  Grass: '04',
  Dark: '05',
  Dragon: '06',
  Ground: '07',
  Ice: '08',
};

export const PAL_ELEMENTS = Object.fromEntries(
  (Object.keys(SKILL_ELEMENTS) as PalElement[]).map((key) => [
    key,
    {
      ...SKILL_ELEMENTS[key],
      /** 游戏内属性图标（paldb 1.0 T_Icon_element_XX，仅图标无文字） */
      iconUrl: `${ICON_BASE}/T_Icon_element_${ELEMENT_ICON_INDEX[key]}.webp`,
    },
  ]),
) as Record<PalElement, { label: string; className: string; iconUrl: string }>;

export function asPalElements(elements: string[]): PalElement[] {
  return elements.filter((e): e is PalElement => e in SKILL_ELEMENTS);
}

export function getPalElementSearchTerms(elements: string[]): string[] {
  return asPalElements(elements).flatMap((el) => {
    const meta = PAL_ELEMENTS[el];
    return [meta.label, meta.label.replace(/属性$/, ''), el];
  });
}
