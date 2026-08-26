export type SkillElement =
  | 'Neutral'
  | 'Fire'
  | 'Water'
  | 'Electric'
  | 'Grass'
  | 'Ice'
  | 'Ground'
  | 'Dark'
  | 'Dragon';

export interface ActiveSkill {
  id: string;
  nameZh: string;
  nameEn: string;
  element: SkillElement;
  /** 冷却时间（秒） */
  cooldown: number;
  /** 威力 */
  power: number;
  effect: string;
  /** 获取方式说明（可多条） */
  acquisition: string[];
  note?: string;
  /** 对应技能果实物品名（英文 wiki 原文） */
  fruitLabel?: string;
}

export const SKILL_ELEMENTS: Record<SkillElement, { label: string; className: string }> = {
  Neutral: { label: '无属性', className: 'elem-neutral' },
  Fire: { label: '火属性', className: 'elem-fire' },
  Water: { label: '水属性', className: 'elem-water' },
  Electric: { label: '雷属性', className: 'elem-electric' },
  Grass: { label: '草属性', className: 'elem-grass' },
  Ice: { label: '冰属性', className: 'elem-ice' },
  Ground: { label: '地属性', className: 'elem-ground' },
  Dark: { label: '暗属性', className: 'elem-dark' },
  Dragon: { label: '龙属性', className: 'elem-dragon' },
};

export { ACTIVE_SKILLS, ACTIVE_SKILL_COUNT } from './activeSkillsData';
