export type PassiveSkillRank = 5 | 4 | 3 | 2 | 1 | -1 | -2 | -3;

export type PassiveSkillCategory =
  | 'combat'
  | 'work'
  | 'player'
  | 'element'
  | 'resist'
  | 'world_tree'
  | 'negative';

export interface PassiveSkill {
  id: string;
  nameZh: string;
  nameEn: string;
  rank: PassiveSkillRank;
  category: PassiveSkillCategory;
  effect: string;
  /** 获取方式说明（可多条） */
  acquisition: string[];
  note?: string;
}

export const PASSIVE_SKILL_CATEGORIES: Record<
  PassiveSkillCategory,
  { label: string; description: string }
> = {
  combat: { label: '战斗', description: '提升帕鲁自身战斗能力' },
  work: { label: '工作', description: '提升据点生产与后勤效率' },
  player: { label: '骑乘/玩家', description: '强化骑乘或玩家属性' },
  element: { label: '属性增伤', description: '特定属性攻击伤害加成' },
  resist: { label: '属性抗性', description: '降低受到的属性伤害' },
  world_tree: { label: '世界树', description: '1.0 世界树区域专属，含强力加成与代价' },
  negative: { label: '负面', description: '降低能力，配种时可逐步洗除' },
};

export const PASSIVE_RANK_LABELS: Record<PassiveSkillRank, string> = {
  5: '世界树',
  4: '虹色 +4',
  3: '金色 +3',
  2: '蓝色 +2',
  1: '白色 +1',
  [-1]: '红色 -1',
  [-2]: '红色 -2',
  [-3]: '红色 -3',
};

export { PASSIVE_SKILLS, PASSIVE_SKILL_COUNT } from './passiveSkillsData';
