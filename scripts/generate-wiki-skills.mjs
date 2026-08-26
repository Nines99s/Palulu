/**
 * 从 palworld.wiki.gg 主动技能列表 + paldb.cn 中文名生成百科静态数据
 * 运行: node scripts/generate-wiki-skills.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'src', 'data');

const WIKI_TABLE = readFileSync(
  join(__dirname, '..', 'scripts', 'sources', 'active-skills-wiki.txt'),
  'utf8',
);

const NAME_ZH = {
  'Acid Rain': '酸雨',
  'Air Blade': '风刃',
  'Air Cannon': '空气弹',
  'Apocalypse': '启示录',
  'Aqua Burst': '爆裂水球',
  'Aqua Gun': '水枪',
  'Aqua Surge': '涌浪',
  'Beam Slicer': '光束斩',
  'Blast Cannon': '龙息弹',
  'Blizzard Spike': '冰刺',
  'Bog Blast': '泥浆投掷',
  'Bubble Blast': '泡沫弹',
  'Charge Cannon': '充能炮',
  'Circle Vine': '缠绕地刺',
  'Comet Strike': '彗星冲击',
  'Crosswind': '十字风切',
  'Crystal Breath': '冰晶吐息',
  'Curtain Splash': '水幕',
  'Dark Arrow': '黑暗箭',
  'Dark Cannon': '黑暗弹',
  'Dark Laser': '暗黑雷射',
  'Dark Shot': '暗能弹',
  'Diamond Rain': '钻石雨',
  'Draconic Breath': '龙息',
  'Dragon Burst': '龙息弹',
  'Dragon Cannon': '龙息炮',
  'Dragon Meteor': '龙彗星',
  'Electric Ball': '电能球',
  'Fire Ball': '火球',
  'Flame Funnel': '烈焰漏斗',
  'Flame Wall': '火墙',
  'Flare Arrow': '烈焰箭',
  'Flare Storm': '烈焰风暴',
  'Freeze Wall': '寒冰之壁',
  'Grass Tornado': '绿野飓风',
  'Holy Burst': '圣光爆发',
  'Hydro Jet': '高压水枪',
  'Hydro Laser': '高压水炮',
  'Hydro Slicer': '水刀',
  'Ice Missile': '冰雪飞弹',
  'Iceberg': '冰柱',
  'Icicle Cutter': '冰刃',
  'Icicle Line': '冰柱线',
  'Ignis Blast': '烈焰射击',
  'Ignis Breath': '烈焰吐息',
  'Ignis Rage': '烈焰冲击',
  'Implode': '自爆',
  'Lightning Bolt': '雷击',
  'Lightning Streak': '闪电冲击',
  'Lightning Strike': '闪电强袭',
  'Lock-on Laser': '锁定激光',
  'Multicutter': '多重风刃',
  'Nightmare Ball': '恶梦球',
  'Pal Blast': '帕鲁冲击',
  'Plasma Funnel': '等离子浮游砲',
  'Poison Blast': '剧毒射击',
  'Power Bomb': '能量炸弹',
  'Power Shot': '能量射击',
  'Reflect Leaf': '反射叶刃',
  'Rock Lance': '岩枪',
  'Rockburst': '岩石爆发',
  'Sand Tornado': '沙暴',
  'Sand Twister': '沙旋',
  'Seed Machine Gun': '种子机关枪',
  'Seed Mine': '种子地雷',
  'Shadow Burst': '暗影爆发',
  'Shockwave': '冲击波',
  'Solar Blast': '太阳光束',
  'Spark Blast': '电火花',
  'Spine Vine': '地刺藤',
  'Spirit Fire': '鬼火',
  'Spirit Flame': '怨念',
  'Splash': '溅射',
  'Stone Beat': '岩石震击',
  'Stone Blast': '岩石连射',
  'Stone Cannon': '岩石炮',
  'Thunder Rain': '雷雨',
  'Thunder Spear': '雷矛',
  'Thunderstorm': '雷暴',
  'Tri-Lightning': '三重闪电',
  'TriSpark': '三重电球',
  'Umbral Surge': '暗影涌流',
  'Volcanic Rain': '火山雨',
  'Wind Cutter': '风切',
};

const ORCHARD_MUTATIONS = new Set(['Holy Burst', 'Flame Funnel', 'Thunder Spear', 'Dark Shot']);

const ELEMENT_LABELS = {
  Neutral: '无属性',
  Fire: '火属性',
  Water: '水属性',
  Electric: '雷属性',
  Grass: '草属性',
  Ice: '冰属性',
  Ground: '地属性',
  Dark: '暗属性',
  Dragon: '龙属性',
};

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function parseWikiRows(text) {
  const rows = [...text.matchAll(/\| ([^|]+) \| ([^|]+) \| (\d+) \| (\d+) \| ([^|]+) \| ([^|]+) \|/g)];
  return rows
    .filter((r) => r[6].includes('Skill Fruit'))
    .map((r) => ({
      nameEn: r[1].trim(),
      element: r[2].trim(),
      cooldown: Number(r[3]),
      power: Number(r[4]),
      effectEn: r[5].trim(),
      fruitLabel: r[6].trim().replace(/^File:[^ ]+ /, '').replace(/ icon\.png /, ' '),
    }));
}

function getAcquisition(skill) {
  const lines = [];
  if (ORCHARD_MUTATIONS.has(skill.nameEn)) {
    lines.push('技能树园变异产出（概率较低，需投入同属性技能果实 + 浇水帕鲁培育）');
  } else {
    lines.push('野外技能果实树采集（地图各处随机刷新）');
    lines.push('技能树园培育（投入 1 个同技能果实 → 收获 2 个，可批量复制）');
  }
  lines.push('部分技能果实可在商人处购买（如帕鲁保护组织哨站）');
  lines.push('任意属性帕鲁均可学习，不受自身属性限制');
  if (skill.fruitLabel) lines.push(`对应物品：${skill.fruitLabel}`);
  return lines;
}

function getNote(skill) {
  if (ORCHARD_MUTATIONS.has(skill.nameEn)) {
    return '1.0 技能树园变异专属技能之一，常规野外技能树不会刷新';
  }
  if (skill.nameEn === 'Implode') {
    return '使用后帕鲁会力竭；仅建议在一次性爆发或特定战术中使用';
  }
  if (skill.power >= 150) {
    return '该属性高威力终结技，冷却较长，适合作为主力输出技能';
  }
  if (skill.cooldown <= 4 && skill.power >= 30) {
    return '低冷却技能，适合作为起手或频繁输出';
  }
  return undefined;
}

function generateActiveSkills() {
  const skills = parseWikiRows(WIKI_TABLE).map((s) => ({
    id: slugify(s.nameEn),
    nameZh: NAME_ZH[s.nameEn] ?? s.nameEn,
    nameEn: s.nameEn,
    element: s.element,
    cooldown: s.cooldown,
    power: s.power,
    effect: NAME_ZH[s.nameEn] ? translateEffect(s) : s.effectEn,
    acquisition: getAcquisition(s),
    note: getNote(s),
    fruitLabel: s.fruitLabel,
  }));

  skills.sort((a, b) => {
    if (a.element !== b.element) return a.element.localeCompare(b.element);
    return b.power - a.power;
  });

  return skills;
}

function translateEffect(skill) {
  const en = parseWikiRows(WIKI_TABLE).find((s) => s.nameEn === skill.nameEn)?.effectEn ?? '';
  // 简要中文描述：优先使用常见技能固定文案
  const fixed = EFFECT_ZH[skill.nameEn];
  if (fixed) return fixed;
  return en;
}

const EFFECT_ZH = {
  'Acid Rain': '在前方制造酸云，降下酸雨攻击敌人。',
  'Air Blade': '向前方扇形区域射出锋利的气刃。',
  'Air Cannon': '快速射出高压空气弹。',
  'Apocalypse': '在周围生成多个暗黑龙卷风。',
  'Aqua Burst': '制造巨大水球并投向敌人。',
  'Aqua Gun': '直线射出水球。',
  'Aqua Surge': '从四面八方涌起水浪，在敌人位置汇聚爆炸并升起水柱。',
  'Beam Slicer': '以龙之力横扫前方区域，接触区域稍后也会爆炸。',
  'Blast Cannon': '向敌人位置发射龙属性能量弹，命中后碎裂并产生前方爆炸。',
  'Blizzard Spike': '制造巨大冰块砸向敌人，落地时对周围造成伤害。',
  'Bog Blast': '向敌人投掷粘性泥浆。',
  'Bubble Blast': '发射多个缓慢追踪敌人的气泡。',
  'Charge Cannon': '向敌人发射蕴含龙之力的大型能量弹，命中后大范围爆炸。',
  'Circle Vine': '在敌人位置及周围生出尖锐根须。',
  'Comet Strike': '从正上方落下陨石，冲击波波及周围区域。',
  'Crosswind': '在敌人前方汇聚风刃形成十字斩击。',
  'Crystal Breath': '用极寒气流笼罩敌人，造成持续伤害。',
  'Curtain Splash': '持续在敌人位置生成水柱墙壁。',
  'Dark Arrow': '发射追踪敌人的暗属性能量箭。',
  'Dark Cannon': '向敌人投掷暗属性能量球。',
  'Dark Laser': '积蓄黑暗能量后发射强力光束。',
  'Dark Shot': '发射逐渐加速的暗属性能量弹。',
  'Diamond Rain': '连续在敌人头顶落下多个冰块。',
  'Draconic Breath': '喷吐蕴含龙之力量的吐息，对前方造成持续伤害。',
  'Dragon Burst': '快速释放龙属性能量，伤害周围敌人。',
  'Dragon Cannon': '向敌人投掷蕴含龙之力量的能量球。',
  'Dragon Meteor': '召唤多颗小型陨石砸向敌人。',
  'Electric Ball': '发射缓慢追踪敌人的电球。',
  'Fire Ball': '制造巨大火球投向敌人，落地后大范围爆炸。',
  'Flame Funnel': '制造多个火属性能量球，从中连续射出火球。',
  'Flame Wall': '在敌人位置生成火墙，持续一段时间并灼伤接触的敌人。',
  'Flare Arrow': '连续发射三支追踪敌人的火焰箭。',
  'Flare Storm': '在两侧生成火焰龙卷风后掷向敌人。',
  'Freeze Wall': '从地面升起冰墙，持续一段时间并在承受足够伤害后碎裂。',
  'Grass Tornado': '在两侧生成草属性龙卷风后掷向敌人。',
  'Holy Burst': '在敌人位置及周围制造大范围光属性爆炸。',
  'Hydro Jet': '高速射出水球。',
  'Hydro Laser': '以极高水压扫射前方大范围区域。',
  'Hydro Slicer': '以压缩水流横扫前方，被击中区域稍后也会喷水爆发。',
  'Ice Missile': '制造飞向敌人的冰枪。',
  'Iceberg': '在敌人脚下召唤尖锐冰枪。',
  'Icicle Cutter': '制造新月形冰刃并向前投掷。',
  'Icicle Line': '生成沿直线移动的冰柱。',
  'Ignis Blast': '直线射出火球。',
  'Ignis Breath': '向敌人喷射火焰，造成持续伤害。',
  'Ignis Rage': '使周围地面充能，一定时间后爆炸。',
  'Implode': '赌上性命引发大爆炸，之后力竭。',
  'Lightning Bolt': '积蓄电能后释放强力电击。',
  'Lightning Streak': '快速放电，电击周围敌人。',
  'Lightning Strike': '作为避雷针引下雷电，电击周围区域。',
  'Lock-on Laser': '瞄准敌人后发射超高速激光。',
  'Multicutter': '连续发射三道直线飞行的风刃。',
  'Nightmare Ball': '制造巨大黑暗之球并高速射向敌人。',
  'Pal Blast': '积蓄破坏性能量后，向前方宽范围发射高能光束。',
  'Plasma Funnel': '制造两个电属性能量球，向敌人连续射出闪电弹。',
  'Poison Blast': '向敌人投掷毒淤泥。',
  'Power Bomb': '积蓄大量能量后发射大型破坏球。',
  'Power Shot': '将能量凝聚成冲击波射出。',
  'Reflect Leaf': '发射会在敌人或树木间反弹的风刃，最多反弹四次。',
  'Rock Lance': '在敌人脚下生成尖锐岩枪。',
  'Rockburst': '使地面震动后向周围投掷巨大石块。',
  'Sand Tornado': '在两侧生成沙暴龙卷风后掷向敌人。',
  'Sand Twister': '制造多个持续旋转的沙尘龙卷风。',
  'Seed Machine Gun': '向前方连射坚硬种子。',
  'Seed Mine': '发射爆炸种子，命中后引爆。',
  'Shadow Burst': '快速释放暗属性能量，伤害周围敌人。',
  'Shockwave': '快速放电，冲击周围敌人。',
  'Solar Blast': '积蓄太阳能后发射强力光束。',
  'Spark Blast': '释放向前扩散的球形闪电。',
  'Spine Vine': '沿地面追踪敌人并自下刺出尖刺藤蔓。',
  'Spirit Fire': '射出三团追踪敌人的鬼火。',
  'Spirit Flame': '发射三团执着追踪敌人的怨念火球。',
  'Splash': '生成沿直线移动的水柱。',
  'Stone Beat': '震动地面并将巨大岩石抛向空中。',
  'Stone Blast': '向前方连射石块。',
  'Stone Cannon': '挖起巨石并砸向敌人。',
  'Thunder Rain': '在敌人位置延迟落下雷电。',
  'Thunder Spear': '向前方直线射出高速雷电矛。',
  'Thunderstorm': '制造缓慢移向敌人的大型雷电龙卷风。',
  'Tri-Lightning': '从上方连续三次雷击敌人。',
  'TriSpark': '直线高速电球，同时发射追踪敌人的慢速电球。',
  'Umbral Surge': '射出向前方扇形扩散的高速暗属性能量球。',
  'Volcanic Rain': '向天空射出无数火山弹，稍后落在周围。',
  'Wind Cutter': '射出直线飞行的高速风刃。',
};

function generateActiveSkillsTs(skills) {
  return `/** 自动生成 — 运行 node scripts/generate-wiki-skills.mjs 更新 */
import type { ActiveSkill } from './activeSkills';

export const ACTIVE_SKILLS: ActiveSkill[] = ${JSON.stringify(skills, null, 2)};

export const ACTIVE_SKILL_COUNT = ACTIVE_SKILLS.length;
`;
}

function main() {
  const skills = generateActiveSkills();
  writeFileSync(join(OUT, 'activeSkillsData.ts'), generateActiveSkillsTs(skills));
  console.log(`Generated ${skills.length} active skills`);
}

main();
