/** 配种机制百科 — 1.0 词条推荐与遗传要点（参考 Game8 / palworld.wiki.gg / 社区指南） */

export interface BuildRecommendation {
  id: string;
  title: string;
  subtitle: string;
  passives: string[];
  effect: string;
  note?: string;
}

export const BREEDING_INHERITANCE_POINTS = [
  '子代最多携带 4 个被动词条，也可能只继承 1～2 个甚至为空',
  '遗传时合并父母双方词条池（去重），子代从合并池中随机抽取，并非 100% 稳定遗传',
  '父母词条越「干净」（负面越少），目标词条遗传概率越高；空槽位不会引入负面词条',
  '父母双方拥有相同词条时，该词条在遗传 roll 中权重更高（约 2 倍）',
  '传说、虹色等词条可通过多代配种跨物种传递，但需配合物种配种公式规划链路',
  '帕鲁手术台可植入部分词条（如运动健将、无限精力、凶猛等），用于补齐最后 1 个槽位',
  '1.0 后期：特殊蛋糕 + 古代配种牧场可显著改善遗传一致性；八云搭档技能可在捕获时填充空槽',
];

export const WORK_BUILD_RECOMMENDATIONS: BuildRecommendation[] = [
  {
    id: 'work_speed_max',
    title: '极限生产（手工/冶炼）',
    subtitle: '堆叠工作速度，适合据点核心岗位',
    passives: ['卓越技艺', '工匠精神', '社畜', '认真'],
    effect: '工作速度合计约 +175%（词条加算堆叠）',
    note: '社畜带攻击 -30%，仅用于不参与战斗的纯工作帕鲁',
  },
  {
    id: 'work_sustain',
    title: '长效运转（减维护）',
    subtitle: '降低饥饿与 SAN 消耗，减少吃饭/崩溃',
    passives: ['极限绝食', '明镜止水', '节食大师', '工作狂'],
    effect: '饱腹度下降 -20%～35%；SAN 下降 -15%～20%',
    note: '可与工作速度词条分槽搭配，如「卓越技艺 + 极限绝食 + 明镜止水 + 工匠精神」',
  },
  {
    id: 'work_24h',
    title: '昼夜不停（24h 据点）',
    subtitle: '适合需要夜间持续产出的岗位',
    passives: ['吸血鬼', '不眠', '卓越技艺', '极限绝食'],
    effect: '夜间不睡眠；工作速度 +75%；饥饿消耗降低',
    note: '吸血鬼为虹色词条，需配种或钓鱼绿光获取',
  },
  {
    id: 'work_ranch',
    title: '牧场 / 掉落向',
    subtitle: '1.0 新增，提升牧场产出',
    passives: ['牧场之主', '慷慨就义', '奉献精神', '卓越技艺'],
    effect: '牧场适应性 +2；自身掉落 +50%～100%',
    note: '「牧场之主」为虹色；与战斗词条互斥时优先保牧场向',
  },
  {
    id: 'work_breed_farm',
    title: '配种牧场',
    subtitle: '加速产蛋与孵化',
    passives: ['博爱主义者', '育婴师', '极限绝食', '工作狂'],
    effect: '产蛋速度 +100%；据点内孵化/产蛋 +30%',
    note: '育婴师仅对据点内配种牧场生效，不影响古代孵化场',
  },
  {
    id: 'work_early',
    title: '前期过渡',
    subtitle: '易获取、性价比较高',
    passives: ['工匠精神', '认真', '节食大师', '工作狂'],
    effect: '工作速度 +70%；维护成本降低',
    note: '工匠精神可通过配种逐步遗传，无需一开始就追求虹色',
  },
];

export const COMBAT_BUILD_RECOMMENDATIONS: BuildRecommendation[] = [
  {
    id: 'combat_dps',
    title: '纯输出（Boss / 塔）',
    subtitle: '最高攻击堆叠，工作惩罚可忽略',
    passives: ['传说', '鬼神', '肌肉猛男', '凶猛'],
    effect: '攻击约 +100%；防御 +25%；移速 +20%',
    note: '单属性帕鲁可将「凶猛」换为对应属性「X 帝」（+30% 属性伤）',
  },
  {
    id: 'combat_balanced',
    title: '均衡战斗（通用）',
    subtitle: '攻防兼顾，适合大部分战斗场景',
    passives: ['传说', '鬼神', '凶猛', '沉着冷静'],
    effect: '攻击约 +70%；防御 +25%；技能冷却 -30%',
    note: '1.0 社区推荐：比纯输出更灵活，适合技能型帕鲁',
  },
  {
    id: 'combat_immortality',
    title: '生存输出（1.0 虹色）',
    subtitle: '无负面代价的高生存 build',
    passives: ['不死之身', '传说', '鬼神', '金刚之躯'],
    effect: '攻击 +65%；HP 自然恢复 +100%；窃取生命 +5%；防御 +50%',
    note: '「不死之身」为 1.0 新增虹色，适合持久战',
  },
  {
    id: 'combat_glass',
    title: '世界树玻璃大炮',
    subtitle: '极高上限，带明确代价',
    passives: ['破坏神', '双刃圣剑', '鬼神', '凶猛'],
    effect: '攻击可达 +130% 以上；最大 HP -50% 或防御 -30%',
    note: '仅世界树区域获取；需配合后排定位或治疗',
  },
  {
    id: 'combat_tank',
    title: '坦克 / 骑战',
    subtitle: '承伤与骑乘兼顾',
    passives: ['传说', '顽强肉体', '凶猛', '特殊体质'],
    effect: '防御 +45% 以上；免疫硬直/中毒/灼烧；攻击 +40%',
    note: '1.0「顽强肉体」已加强为免疫硬直',
  },
  {
    id: 'combat_mount',
    title: '骑乘探索 / 机动',
    subtitle: '移动与耐力向',
    passives: ['传说', '神速', '运动健将', '永动机'],
    effect: '移速约 +70%；最大耐力 +75%；攻防均有加成',
    note: '「凌空微步」可替代神速（连续跳跃 +2，1.0 新增）',
  },
  {
    id: 'combat_early',
    title: '前期过渡',
    subtitle: '2～3 个优质词条即可应对中期',
    passives: ['凶猛', '肌肉猛男', '勇敢'],
    effect: '攻击约 +60%',
    note: '传说需从传说帕鲁配种链引入，建议后期再追第 4 槽',
  },
];

export const BREEDING_STRATEGY_TIPS = [
  {
    title: '先定用途，再选词条',
    body: '战斗帕鲁与工作帕鲁词条方向完全不同。给工作帕鲁堆「肌肉猛男」会严重降低产能；给战斗帕鲁堆「社畜」同样不划算。',
  },
  {
    title: '三好一空 > 四槽混杂',
    body: '3 个目标词条 + 1 空槽，优于 4 槽里混入「胆小」「偷懒成瘾」等负面。空槽不会遗传负面，手术台还可后期补齐。',
  },
  {
    title: '金字塔配种法',
    body: '先用两只各带 1～2 个目标词条的「干净」父母配种，逐步合并到同一只帕鲁上，再跨物种传递到目标种类（可用 Palulu 链路查询规划物种链）。',
  },
  {
    title: '传说词条单独规划',
    body: '「传说」仅来自传说帕鲁（空涡龙、圣光骑士、混沌骑士、唤冬兽等）及其后代，通常需额外 3～6 代子链；建议与其他 3 个词条并行培育，最后再合并。',
  },
  {
    title: '反向查询选低 Rank 父母',
    body: '确定目标物种后，优先选 CombiRank 较低、更易野外捕获的父母组合，减少刷材料时间。',
  },
];

export const PASSIVES_TO_AVOID = [
  { context: '工作帕鲁', avoid: ['肌肉猛男', '粗暴', '消极主义者', '偷懒成瘾'], reason: '降低工作速度或攻击惩罚影响据点效率' },
  { context: '战斗帕鲁', avoid: ['社畜', '和平主义', '手下留情', '慢性子'], reason: '降低攻击或延长技能冷却' },
  { context: '通用', avoid: ['贪吃', '无底之胃', '毁灭欲望', '情绪不稳'], reason: '增加饥饿或 SAN 消耗，频繁中断工作' },
];
