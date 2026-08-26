import type { Pal } from '../types/breeding';
import { ACTIVE_SKILLS, type ActiveSkill, type SkillElement } from '../data/activeSkills';

export interface RecommendedMove {
  skillId: string;
  nameZh: string;
  element: SkillElement;
  power: number;
  cooldown: number;
  reason: string;
}

export interface PalMoveRecommendation {
  devName: string;
  nameZh: string;
  nameEn: string;
  elements: SkillElement[];
  moves: RecommendedMove[];
  note?: string;
}

/** 各属性推荐技能 ID（技能果实可学） */
const FINISHER: Partial<Record<SkillElement, string>> = {
  Neutral: 'pal_blast',
  Fire: 'fire_ball',
  Water: 'hydro_laser',
  Electric: 'lightning_bolt',
  Grass: 'solar_blast',
  Ice: 'blizzard_spike',
  Ground: 'rock_lance',
  Dark: 'dark_laser',
  Dragon: 'dragon_meteor',
};

const MID_TIER: Partial<Record<SkillElement, string>> = {
  Neutral: 'power_bomb',
  Fire: 'ignis_breath',
  Water: 'aqua_burst',
  Electric: 'lightning_strike',
  Grass: 'grass_tornado',
  Ice: 'icicle_line',
  Ground: 'sand_tornado',
  Dark: 'nightmare_ball',
  Dragon: 'draconic_breath',
};

const FAST: Partial<Record<SkillElement, string>> = {
  Neutral: 'air_cannon',
  Fire: 'ignis_blast',
  Water: 'hydro_jet',
  Electric: 'spark_blast',
  Grass: 'wind_cutter',
  Ice: 'ice_missile',
  Ground: 'bog_blast',
  Dark: 'poison_blast',
  Dragon: 'dragon_cannon',
};

/** 无属性帕鲁的通用补盲技能 */
const NEUTRAL_COVERAGE = 'pal_blast';

const skillById = new Map(ACTIVE_SKILLS.map((s) => [s.id, s]));

function pickSkill(id: string | undefined, reason: string): RecommendedMove | null {
  if (!id) return null;
  const skill = skillById.get(id);
  if (!skill) return null;
  return {
    skillId: skill.id,
    nameZh: skill.nameZh,
    element: skill.element,
    power: skill.power,
    cooldown: skill.cooldown,
    reason,
  };
}

function asSkillElements(elements: string[]): SkillElement[] {
  return elements.filter((e): e is SkillElement =>
    [
      'Neutral',
      'Fire',
      'Water',
      'Electric',
      'Grass',
      'Ice',
      'Ground',
      'Dark',
      'Dragon',
    ].includes(e),
  );
}

/** 特定帕鲁的手动配招（覆盖算法，含专属技能说明） */
export const PAL_MOVE_OVERRIDES: Partial<
  Record<string, { moves: { skillId?: string; nameZh: string; reason: string }[]; note?: string }>
> = {
  JetDragon: {
    moves: [
      { nameZh: '龙彗星', skillId: 'dragon_meteor', reason: '龙属性最强技能果实终结技' },
      { nameZh: '龙息', skillId: 'draconic_breath', reason: '持续吐息，适合清小怪' },
      { nameZh: '帕鲁冲击', skillId: 'pal_blast', reason: '无属性高威力补盲' },
    ],
    note: '专属「光束彗星」需配种遗传，不在技能果实池',
  },
  Anubis: {
    moves: [
      { nameZh: '岩枪', skillId: 'rock_lance', reason: '地属性高威力，契合地系输出' },
      { nameZh: '岩石爆发', skillId: 'rockburst', reason: '范围岩石伤害' },
      { nameZh: '泥浆投掷', skillId: 'bog_blast', reason: '低冷却起手' },
    ],
    note: '专属「强力重拳」「大地粉碎」需配种遗传',
  },
  BlackGriffon: {
    moves: [
      { nameZh: '暗黑雷射', skillId: 'dark_laser', reason: '暗属性主力终结技' },
      { nameZh: '启示录', skillId: 'apocalypse', reason: '范围暗属性控制' },
      { nameZh: '圣光爆发', skillId: 'holy_burst', reason: '无属性范围补盲（树园变异）' },
    ],
    note: '专属「神圣灾祸」需配种遗传；圣光爆发仅技能树园变异产出',
  },
  SaintCentaur: {
    moves: [
      { nameZh: '帕鲁冲击', skillId: 'pal_blast', reason: '无属性顶级光束' },
      { nameZh: '圣光爆发', skillId: 'holy_burst', reason: '范围光属性（树园变异）' },
      { nameZh: '能量炸弹', skillId: 'power_bomb', reason: '中等冷却爆发' },
    ],
  },
  BlackCentaur: {
    moves: [
      { nameZh: '暗黑雷射', skillId: 'dark_laser', reason: '暗属性终结技' },
      { nameZh: '恶梦球', skillId: 'nightmare_ball', reason: '中距离暗属性输出' },
      { nameZh: '帕鲁冲击', skillId: 'pal_blast', reason: '无属性补盲' },
    ],
  },
  IceHorse: {
    moves: [
      { nameZh: '钻石雨', skillId: 'diamond_rain', reason: '冰属性高威力范围技' },
      { nameZh: '冰刺', skillId: 'blizzard_spike', reason: '单体冰属性终结' },
      { nameZh: '冰晶吐息', skillId: 'crystal_breath', reason: '持续冰属性伤害' },
    ],
  },
  KingBahamut: {
    moves: [
      { nameZh: '火球', skillId: 'fire_ball', reason: '火属性顶级终结技' },
      { nameZh: '烈焰漏斗', skillId: 'flame_funnel', reason: '持续火球压制（树园变异）' },
      { nameZh: '烈焰吐息', skillId: 'ignis_breath', reason: '近距离持续输出' },
    ],
  },
  ElecPanda: {
    moves: [
      { nameZh: '雷击', skillId: 'lightning_bolt', reason: '雷属性顶级终结技' },
      { nameZh: '雷矛', skillId: 'thunder_spear', reason: '直线穿透（树园变异）' },
      { nameZh: '三重闪电', skillId: 'tri_lightning', reason: '多段雷击' },
    ],
  },
  LilyQueen: {
    moves: [
      { nameZh: '太阳光束', skillId: 'solar_blast', reason: '草属性顶级终结技' },
      { nameZh: '十字风切', skillId: 'crosswind', reason: '范围草属性输出' },
      { nameZh: '风切', skillId: 'wind_cutter', reason: '低冷却起手' },
    ],
  },
  NightLady: {
    moves: [
      { nameZh: '暗黑雷射', skillId: 'dark_laser', reason: '暗属性主力' },
      { nameZh: '怨念', skillId: 'spirit_flame', reason: '追踪暗属性弹' },
      { nameZh: '暗能弹', skillId: 'dark_shot', reason: '树园变异低阶暗技' },
    ],
    note: '暗能弹（Dark Shot）为技能树园变异专属',
  },
  BlackMetalDragon: {
    moves: [
      { nameZh: '龙彗星', skillId: 'dragon_meteor', reason: '龙属性顶级输出' },
      { nameZh: '光束斩', skillId: 'beam_slicer', reason: '延迟爆炸范围技' },
      { nameZh: '龙息', skillId: 'draconic_breath', reason: '持续龙息' },
    ],
  },
  GrassMammoth: {
    moves: [
      { nameZh: '岩石震击', skillId: 'stone_beat', reason: '地属性最高威力技能果实' },
      { nameZh: '岩枪', skillId: 'rock_lance', reason: '单体地属性穿刺' },
      { nameZh: '沙暴', skillId: 'sand_tornado', reason: '双龙卷风范围' },
    ],
  },
  LazyDragon: {
    moves: [
      { nameZh: '高压水炮', skillId: 'hydro_laser', reason: '水属性顶级终结' },
      { nameZh: '涌浪', skillId: 'aqua_surge', reason: '大范围水柱爆发' },
      { nameZh: '高压水枪', skillId: 'hydro_jet', reason: '低冷却起手' },
    ],
  },
  CaptainPenguin: {
    moves: [
      { nameZh: '高压水炮', skillId: 'hydro_laser', reason: '水属性主力' },
      { nameZh: '爆裂水球', skillId: 'aqua_burst', reason: '中距离爆发' },
      { nameZh: '冰刺', skillId: 'blizzard_spike', reason: '冰属性补盲（双属性泛用）' },
    ],
  },
  VioletFairy: {
    moves: [
      { nameZh: '十字风切', skillId: 'crosswind', reason: '草属性范围输出' },
      { nameZh: '太阳光束', skillId: 'solar_blast', reason: '草属性终结' },
      { nameZh: '多重风刃', skillId: 'multicutter', reason: '三连风刃' },
    ],
  },
  PinkCat: {
    moves: [
      { nameZh: '空气弹', skillId: 'air_cannon', reason: '极低冷却起手' },
      { nameZh: '能量射击', skillId: 'power_shot', reason: '早期过渡输出' },
      { nameZh: '帕鲁冲击', skillId: 'pal_blast', reason: '后期替换为顶级无属性技' },
    ],
    note: '前期可用自身低阶技能，后期以技能果实替换',
  },
};

function fromOverride(devName: string, pal: Pal): PalMoveRecommendation | null {
  const override = PAL_MOVE_OVERRIDES[devName];
  if (!override) return null;

  const moves: RecommendedMove[] = [];
  for (const m of override.moves) {
    if (m.skillId) {
      const picked = pickSkill(m.skillId, m.reason);
      if (picked) {
        moves.push(picked);
        continue;
      }
    }
    moves.push({
      skillId: m.skillId ?? `custom_${m.nameZh}`,
      nameZh: m.nameZh,
      element: 'Neutral',
      power: 0,
      cooldown: 0,
      reason: m.reason,
    });
  }

  return {
    devName,
    nameZh: pal.nameZh,
    nameEn: pal.nameEn,
    elements: asSkillElements(pal.elements),
    moves: moves.slice(0, 3),
    note: override.note,
  };
}

function recommendAlgorithmic(pal: Pal): PalMoveRecommendation {
  const elements = asSkillElements(pal.elements);
  const primary = elements[0] ?? 'Neutral';
  const secondary = elements[1];
  const moves: RecommendedMove[] = [];

  const finisher = pickSkill(FINISHER[primary], `主属性 ${primary} 高威力终结技（技能果实）`);
  if (finisher) moves.push(finisher);

  if (secondary) {
    const sec =
      pickSkill(FINISHER[secondary], `副属性 ${secondary} STAB 输出`) ??
      pickSkill(MID_TIER[secondary], `副属性 ${secondary} 中距离技能`);
    if (sec) moves.push(sec);
  } else {
    const mid = pickSkill(MID_TIER[primary], '中冷却范围/持续输出');
    if (mid) moves.push(mid);
  }

  const fast = pickSkill(FAST[primary], '低冷却起手或填充');
  if (fast && !moves.some((m) => m.skillId === fast.skillId)) moves.push(fast);

  if (moves.length < 3 && primary !== 'Neutral') {
    const coverage = pickSkill(NEUTRAL_COVERAGE, '无属性高威力补盲');
    if (coverage && !moves.some((m) => m.skillId === coverage.skillId)) moves.push(coverage);
  }

  while (moves.length < 3) {
    const fallback = pickSkill(MID_TIER[primary], '补充输出手段');
    if (!fallback || moves.some((m) => m.skillId === fallback.skillId)) break;
    moves.push(fallback);
  }

  return {
    devName: pal.devName,
    nameZh: pal.nameZh,
    nameEn: pal.nameEn,
    elements,
    moves: moves.slice(0, 3),
    note:
      elements.length > 1
        ? '双属性帕鲁优先携带两个属性的 STAB 技能果实，第三格可补盲或低 CD 起手'
        : '单属性帕鲁建议「低 CD 起手 + 中距离输出 + 高威力终结」组合',
  };
}

export function recommendPalMoves(pal: Pal): PalMoveRecommendation {
  return fromOverride(pal.devName, pal) ?? recommendAlgorithmic(pal);
}

export function buildAllMoveRecommendations(pals: Pal[]): PalMoveRecommendation[] {
  return pals.map(recommendPalMoves);
}

export function findActiveSkill(id: string): ActiveSkill | undefined {
  return skillById.get(id);
}

export const SKILL_FRUIT_GUIDE = {
  intro:
    '技能果实（Skill Fruit）是可消耗道具，对帕鲁使用后可教会一个主动技能。任意属性帕鲁均可学习任意技能果实，不受自身属性限制；每只帕鲁最多装备 3 个主动技能。',
  orchard: [
    '在技能树园（Skillfruit Orchard）投入 1 个技能果实，指派具有「浇水」适性的帕鲁（最多 2 只，等级越高越快）',
    '培育完成后收获 2 个同类型技能果实，实现批量复制',
    '树园有低概率变异产出野外不刷新的技能：圣光爆发、烈焰漏斗、雷矛、暗能弹',
  ],
  sources: [
    '地图各处技能果实树（按属性分色，刷新随机）',
    '技能树园培育复制',
    '部分商人出售（如帕鲁保护组织哨站）',
    '宝箱低概率掉落',
  ],
};
