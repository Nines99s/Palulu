import { useMemo, useState } from 'react';
import {
  PASSIVE_SKILLS,
  PASSIVE_SKILL_COUNT,
  PASSIVE_RANK_LABELS,
  PASSIVE_SKILL_CATEGORIES,
  type PassiveSkill,
  type PassiveSkillCategory,
  type PassiveSkillRank,
} from '../data/passiveSkills';
import {
  ACTIVE_SKILLS,
  ACTIVE_SKILL_COUNT,
  SKILL_ELEMENTS,
  type ActiveSkill,
  type SkillElement,
} from '../data/activeSkills';
import type { WikiTopicId } from '../types/app';
import {
  BREEDING_INHERITANCE_POINTS,
  WORK_BUILD_RECOMMENDATIONS,
  COMBAT_BUILD_RECOMMENDATIONS,
  BREEDING_STRATEGY_TIPS,
  PASSIVES_TO_AVOID,
  type BuildRecommendation,
} from '../data/breedingGuide';
import breedingData from '../data/breeding-data.json';
import type { BreedingData, BossPalDrop, Pal, PalDrop } from '../types/breeding';
import type { PalSearchEntry } from '../lib/palSearch';
import { filterAndSortWorkPals, type WorkDexSort } from '../lib/workPalDex';
import {
  getActiveWorkEntries,
  getPalWorkSuitability,
  WORK_TYPE_ORDER,
  WORK_TYPES,
  type WorkType,
} from '../data/workSuitability';
import { SKILL_FRUIT_GUIDE } from '../lib/moveRecommendations';
import { PalIcon } from './PalIcon';
import { PalElementBadges } from './PalElementBadge';

const WIKI_TOPICS: { id: WikiTopicId; label: string; hint: string }[] = [
  { id: 'workDex', label: '工作帕鲁', hint: '工作适性' },
  { id: 'passives', label: '被动词条', hint: '效果与稀有度' },
  { id: 'activeSkills', label: '主动技能', hint: '技能果实' },
  { id: 'breeding', label: '配种机制', hint: '公式与遗传规则' },
];

const SKILL_ELEMENT_ORDER: SkillElement[] = [
  'Neutral',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Ground',
  'Dark',
  'Dragon',
];

function ActiveSkillCard({ skill }: { skill: ActiveSkill }) {
  const el = SKILL_ELEMENTS[skill.element];
  return (
    <article className="wiki-skill-card">
      <div className="wiki-skill-head">
        <h3 className="wiki-skill-name">{skill.nameZh}</h3>
        <span className={`wiki-elem-tag ${el.className}`}>{el.label}</span>
      </div>
      <p className="wiki-skill-en">{skill.nameEn}</p>
      <div className="wiki-skill-stats">
        <span className="wiki-stat">威力 {skill.power}</span>
        <span className="wiki-stat">冷却 {skill.cooldown}s</span>
      </div>
      <p className="wiki-skill-effect">{skill.effect}</p>
      <div className="wiki-skill-acquisition">
        <span className="wiki-acquisition-label">获取方式</span>
        <ul className="wiki-acquisition-list">
          {skill.acquisition.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      {skill.note && <p className="wiki-skill-note">{skill.note}</p>}
    </article>
  );
}

function ActiveSkillsPanel() {
  const [query, setQuery] = useState('');
  const [element, setElement] = useState<SkillElement | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACTIVE_SKILLS.filter((s) => {
      if (element !== 'all' && s.element !== element) return false;
      if (!q) return true;
      const acquisitionText = s.acquisition.join(' ').toLowerCase();
      return (
        s.nameZh.includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.effect.includes(q) ||
        acquisitionText.includes(q) ||
        (s.note?.includes(q) ?? false)
      );
    });
  }, [query, element]);

  const grouped = useMemo(() => {
    const map = new Map<SkillElement, ActiveSkill[]>();
    for (const el of SKILL_ELEMENT_ORDER) map.set(el, []);
    for (const skill of filtered) {
      map.get(skill.element)?.push(skill);
    }
    return SKILL_ELEMENT_ORDER.filter((el) => (map.get(el)?.length ?? 0) > 0).map((el) => ({
      element: el,
      skills: map.get(el) ?? [],
    }));
  }, [filtered]);

  return (
    <div className="wiki-panel">
      <div className="wiki-intro card">
        <h2>主动技能 · 技能果实</h2>
        <p>
          Palworld <strong>1.0 正式版</strong>收录 <strong>{ACTIVE_SKILL_COUNT}</strong>{' '}
          个可通过<strong>技能果实</strong>学习的主动战斗技能，按九种属性分类。任意帕鲁均可学习任意技能果实，最多装备{' '}
          <strong>3 个</strong>主动技能。
        </p>
        <ul className="wiki-list wiki-compact-list">
          {SKILL_FRUIT_GUIDE.orchard.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="wiki-toolbar">
        <input
          type="search"
          className="wiki-search"
          placeholder="搜索技能名、效果或获取方式…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="wiki-filter-chips">
          <button
            type="button"
            className={element === 'all' ? 'active' : ''}
            onClick={() => setElement('all')}
          >
            全部
          </button>
          {SKILL_ELEMENT_ORDER.map((el) => (
            <button
              key={el}
              type="button"
              className={`${element === el ? 'active' : ''} ${SKILL_ELEMENTS[el].className}`}
              onClick={() => setElement(el)}
            >
              {SKILL_ELEMENTS[el].label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="wiki-empty">没有匹配的技能，试试其他关键词或属性。</p>
      ) : (
        grouped.map(({ element: el, skills }) => (
          <section key={el} className="wiki-rank-section">
            <h3 className="wiki-rank-heading">
              <span className={`wiki-elem-tag ${SKILL_ELEMENTS[el].className}`}>
                {SKILL_ELEMENTS[el].label}
              </span>
              <span className="wiki-rank-count">{skills.length} 个</span>
            </h3>
            <div className="wiki-skill-grid">
              {skills.map((s) => (
                <ActiveSkillCard key={s.id} skill={s} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function WorkTypeIcon({ type, size = 16 }: { type: WorkType; size?: number }) {
  const meta = WORK_TYPES[type];
  const [broken, setBroken] = useState(false);
  if (broken) return <span aria-hidden="true">{meta.label[0]}</span>;
  return (
    <img
      className="wiki-work-icon" onError={() => setBroken(true)}
      src={meta.iconUrl}
      alt=""
      width={size}
      height={size}
      loading="lazy"
    />
  );
}

function WorkLevelBadge({
  type,
  level,
  highlight,
  farmDrops,
}: {
  type: WorkType;
  level: number;
  highlight?: boolean;
  farmDrops?: string[];
}) {
  const meta = WORK_TYPES[type];
  const title =
    type === 'monster_farm' && farmDrops?.length
      ? `${meta.label} Lv.${level} · 产出：${farmDrops.join('、')}`
      : `${meta.label} Lv.${level}`;

  return (
    <span
      className={`wiki-work-badge ${meta.className}${highlight ? ' highlight' : ''}`}
      title={title}
    >
      <WorkTypeIcon type={type} size={14} />
      <span className="wiki-work-badge-label">{meta.label}</span>
      <span className="wiki-work-badge-level">{level}</span>
      {type === 'monster_farm' && farmDrops && farmDrops.length > 0 && (
        <span className="wiki-work-farm-drops">{farmDrops.join('、')}</span>
      )}
    </span>
  );
}

function formatDropQuantity(drop: PalDrop): string {
  if (drop.minDrop === drop.maxDrop) return String(drop.minDrop);
  return `${drop.minDrop}–${drop.maxDrop}`;
}

function formatDropLabel(drop: PalDrop, extra?: string): string {
  const qty = formatDropQuantity(drop);
  const suffix = extra ?? (drop.dropRate < 100 ? `${drop.dropRate}%` : '');
  if (suffix) return `${drop.itemName} ${qty} (${suffix})`;
  return `${drop.itemName} ${qty}`;
}

function formatBossDropLabel(drop: BossPalDrop): string {
  const ratePart = drop.dropRate < 100 ? ` · ${drop.dropRate}%` : '';
  return formatDropLabel(drop, `Lv.${drop.minLevel}${ratePart}`);
}

function DropTagList<T extends PalDrop>({
  drops,
  className,
  formatLabel,
  keyPrefix,
}: {
  drops: T[];
  className: string;
  formatLabel: (drop: T) => string;
  keyPrefix: string;
}) {
  return (
    <div className="wiki-drop-tags">
      {drops.map((drop) => (
        <span
          key={`${keyPrefix}-${drop.itemName}-${drop.minDrop}-${drop.maxDrop}-${drop.dropRate}`}
          className={`wiki-drop-tag ${className}${drop.dropRate < 100 ? ' rare' : ''}`}
          title={formatLabel(drop)}
        >
          <span className="wiki-drop-tag-text">{formatLabel(drop)}</span>
        </span>
      ))}
    </div>
  );
}

function PalDropsSection({ pal }: { pal: Pal }) {
  const hasFarm = (pal.farmDrops?.length ?? 0) > 0;
  const hasNormalButcher = (pal.normalButcherDrops?.length ?? 0) > 0;
  const hasBossButcher = (pal.bossButcherDrops?.length ?? 0) > 0;
  if (!hasFarm && !hasNormalButcher && !hasBossButcher) return null;

  const bossLevels = [...new Set(pal.bossButcherDrops?.map((d) => d.minLevel) ?? [])].sort(
    (a, b) => a - b,
  );

  return (
    <div className="wiki-work-row-drops">
      {hasFarm && (
        <div className="wiki-drop-group">
          <span className="wiki-drop-label">牧场产出</span>
          <div className="wiki-drop-tags">
            {pal.farmDrops!.map((item) => (
              <span key={item} className="wiki-drop-tag wiki-drop-farm">
                <span className="wiki-drop-tag-text">{item}</span>
              </span>
            ))}
          </div>
        </div>
      )}
      {hasNormalButcher && (
        <div className="wiki-drop-group">
          <span className="wiki-drop-label">普通体型 · 肢解掉落</span>
          <DropTagList
            drops={pal.normalButcherDrops!}
            className="wiki-drop-butcher"
            formatLabel={formatDropLabel}
            keyPrefix="normal"
          />
        </div>
      )}
      {hasBossButcher && (
        <div className="wiki-drop-group wiki-drop-group-boss">
          <span className="wiki-drop-label">头目体型 · 肢解掉落</span>
          {bossLevels.length <= 1 ? (
            <DropTagList
              drops={pal.bossButcherDrops!}
              className="wiki-drop-butcher wiki-drop-boss"
              formatLabel={formatBossDropLabel}
              keyPrefix="boss"
            />
          ) : (
            bossLevels.map((level) => (
              <div key={level} className="wiki-drop-tier">
                <span className="wiki-drop-tier-label">Lv.{level}+</span>
                <DropTagList
                  drops={pal.bossButcherDrops!.filter((d) => d.minLevel === level)}
                  className="wiki-drop-butcher wiki-drop-boss"
                  formatLabel={formatBossDropLabel}
                  keyPrefix={`boss-${level}`}
                />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function WorkPalRow({
  pal,
  workFilter,
}: {
  pal: Pal;
  workFilter: WorkType | 'all';
}) {
  const suitability = getPalWorkSuitability(pal);
  const activeWorks = getActiveWorkEntries(suitability);

  return (
    <article className="wiki-work-row">
      <div className="wiki-work-row-main">
        <PalIcon pal={pal} size={44} />
        <div className="wiki-work-row-info">
          <div className="wiki-work-row-title">
            <span className="wiki-work-index">#{pal.index}</span>
            <h4>{pal.nameZh}</h4>
            {pal.elements?.length ? <PalElementBadges elements={pal.elements} /> : <span className="wiki-muted">属性待核实</span>}
          </div>
          <p className="wiki-work-row-en">{pal.nameEn}</p>
        </div>
        {workFilter !== 'all' && (
          <div className="wiki-work-row-focus">
            <WorkLevelBadge
              type={workFilter}
              level={suitability[workFilter]}
              highlight
              farmDrops={workFilter === 'monster_farm' ? pal.farmDrops : undefined}
            />
          </div>
        )}
      </div>
      <div className="wiki-work-row-abilities">
        {activeWorks.length === 0 ? (
          <span className="wiki-work-none">{pal.workStatus === 'unknown' ? '适性待核实' : '无工作适性'}</span>
        ) : (
          activeWorks.map(({ type, level }) => (
            <WorkLevelBadge
              key={type}
              type={type}
              level={level}
              highlight={workFilter === type}
              farmDrops={type === 'monster_farm' ? pal.farmDrops : undefined}
            />
          ))
        )}
      </div>
      <PalDropsSection pal={pal} />
    </article>
  );
}

function WorkPalDexPanel({ searchIndex }: { searchIndex: PalSearchEntry[] }) {
  const data = breedingData as BreedingData;
  const [query, setQuery] = useState('');
  const [workFilter, setWorkFilter] = useState<WorkType | 'all'>('all');
  const [sort, setSort] = useState<WorkDexSort>('index');



  const filtered = useMemo(
    () => filterAndSortWorkPals(searchIndex, query, workFilter, sort),
    [searchIndex, query, workFilter, sort],
  );

  const handleWorkFilter = (type: WorkType | 'all') => {
    setWorkFilter(type);
    if (type !== 'all' && sort === 'index') {
      setSort('level');
    }
    if (type === 'all' && sort === 'level') {
      setSort('index');
    }
  };

  return (
    <div className="wiki-panel">
      <div className="wiki-intro card">
        <h2>工作帕鲁图鉴</h2>
        <p>
          收录 <strong>{data.pals.length}</strong> 只帕鲁的工作适性，涵盖生火、发电、手工等{' '}
          <strong>{WORK_TYPE_ORDER.length}</strong> 种工作类型（1.0 正式版）。适性等级越高，对应工作的效率越好。
          每只帕鲁名称旁标注<strong>属性图标</strong>（1.0 游戏内图标，悬停可看属性名），支持双属性，可按「火」「龙属性」等关键词搜索。
        </p>
        <p className="wiki-muted">
          工作等级取自 PalDB 分类表的 Level 列，不含四星列。当前有 {data.pals.filter((p) => p.workStatus === 'unknown').length} 种适性待核实。掉落沿用历史记录，尚未逐项实测。牧场适性会标注产出物品；
          <strong>击败、捕获、肢解</strong>共用同一张掉落表（Possible Drops），图鉴中标注为「击败/肢解掉落」。
          捕获后再用切肉刀或肢解传送带可<strong>再 roll 一次</strong>相同表。1.0 已移除「采油」适性，原油请使用
          <strong>原油提炼机</strong>（需帕鲁发电）；部分帕鲁可在牧场产出<strong>优质帕鲁油</strong>（如趴趴鲶）。
        </p>
      </div>

      <div className="wiki-toolbar">
        <input
          type="search"
          className="wiki-search"
          placeholder="搜索帕鲁名、编号、拼音、属性、牧场产出或击败/肢解掉落…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="wiki-work-sort">
          <label htmlFor="work-sort">排序</label>
          <select
            id="work-sort"
            className="wiki-work-sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as WorkDexSort)}
          >
            <option value="index">图鉴编号</option>
            <option value="level" disabled={workFilter === 'all'}>
              适性等级
            </option>
            <option value="name">中文名</option>
          </select>
        </div>
      </div>

      <div className="wiki-filter-chips wiki-work-filter-chips">
        <button
          type="button"
          className={workFilter === 'all' ? 'active' : ''}
          onClick={() => handleWorkFilter('all')}
        >
          全部
        </button>
        {WORK_TYPE_ORDER.map((type) => (
          <button
            key={type}
            type="button"
            className={`${workFilter === type ? 'active' : ''} ${WORK_TYPES[type].className}`}
            onClick={() => handleWorkFilter(type)}
          >
            <WorkTypeIcon type={type} size={14} />
            {WORK_TYPES[type].label}
          </button>
        ))}
      </div>

      <p className="wiki-result-count">
        共 <strong>{filtered.length}</strong> 只帕鲁
        {workFilter !== 'all' && (
          <>
            {' '}
            · 筛选：<strong>{WORK_TYPES[workFilter].label}</strong>
          </>
        )}
      </p>

      {filtered.length === 0 ? (
        <p className="wiki-empty">没有匹配的帕鲁，试试其他关键词或工作类型。</p>
      ) : (
        <div className="wiki-work-list">
          {filtered.map((pal) => (
            <WorkPalRow key={pal.devName} pal={pal} workFilter={workFilter} />
          ))}
        </div>
      )}
    </div>
  );
}

const RANK_ORDER: PassiveSkillRank[] = [5, 4, 3, 2, 1, -1, -2, -3];

function rankClass(rank: PassiveSkillRank): string {
  if (rank === 5) return 'rank-world-tree';
  if (rank === 4) return 'rank-rainbow';
  if (rank === 3) return 'rank-gold';
  if (rank >= 1) return 'rank-mid';
  return 'rank-low';
}

function PassiveSkillCard({ skill }: { skill: PassiveSkill }) {
  const cat = PASSIVE_SKILL_CATEGORIES[skill.category];
  return (
    <article className="wiki-skill-card">
      <div className="wiki-skill-head">
        <h3 className="wiki-skill-name">{skill.nameZh}</h3>
        <span className={`wiki-skill-rank ${rankClass(skill.rank)}`}>
          {PASSIVE_RANK_LABELS[skill.rank]}
        </span>
      </div>
      <p className="wiki-skill-en">{skill.nameEn}</p>
      <p className="wiki-skill-effect">{skill.effect}</p>
      <div className="wiki-skill-tags">
        <span className="wiki-tag">{cat.label}</span>
      </div>
      <div className="wiki-skill-acquisition">
        <span className="wiki-acquisition-label">获取方式</span>
        <ul className="wiki-acquisition-list">
          {skill.acquisition.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      {skill.note && <p className="wiki-skill-note">{skill.note}</p>}
    </article>
  );
}

function PassivesPanel() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PassiveSkillCategory | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PASSIVE_SKILLS.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (!q) return true;
      const acquisitionText = s.acquisition.join(' ').toLowerCase();
      return (
        s.nameZh.includes(q) ||
        s.nameEn.toLowerCase().includes(q) ||
        s.effect.includes(q) ||
        acquisitionText.includes(q) ||
        (s.note?.includes(q) ?? false)
      );
    });
  }, [query, category]);

  const grouped = useMemo(() => {
    const map = new Map<PassiveSkillRank, PassiveSkill[]>();
    for (const rank of RANK_ORDER) map.set(rank, []);
    for (const skill of filtered) {
      map.get(skill.rank)?.push(skill);
    }
    return RANK_ORDER.filter((r) => (map.get(r)?.length ?? 0) > 0).map((r) => ({
      rank: r,
      skills: map.get(r) ?? [],
    }));
  }, [filtered]);

  return (
    <div className="wiki-panel">
      <div className="wiki-intro card">
        <h2>被动词条一览</h2>
        <p>
          Palworld <strong>1.0 正式版</strong>共收录 <strong>{PASSIVE_SKILL_COUNT}</strong>{' '}
          条常用帕鲁被动词条（含世界树、虹色、金色等）。帕鲁最多携带{' '}
          <strong>4 个</strong>词条；优质词条可通过配种遗传，负面词条可逐步洗除。
        </p>
      </div>

      <div className="wiki-toolbar">
        <input
          type="search"
          className="wiki-search"
          placeholder="搜索词条名、效果或获取方式…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="wiki-filter-chips">
          <button
            type="button"
            className={category === 'all' ? 'active' : ''}
            onClick={() => setCategory('all')}
          >
            全部
          </button>
          {(Object.entries(PASSIVE_SKILL_CATEGORIES) as [PassiveSkillCategory, { label: string }][]).map(
            ([id, { label }]) => (
              <button
                key={id}
                type="button"
                className={category === id ? 'active' : ''}
                onClick={() => setCategory(id)}
              >
                {label}
              </button>
            ),
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="wiki-empty">没有匹配的词条，试试其他关键词或分类。</p>
      ) : (
        grouped.map(({ rank, skills }) => (
          <section key={rank} className="wiki-rank-section">
            <h3 className="wiki-rank-heading">
              <span className={`wiki-skill-rank ${rankClass(rank)}`}>{PASSIVE_RANK_LABELS[rank]}</span>
              <span className="wiki-rank-count">{skills.length} 条</span>
            </h3>
            <div className="wiki-skill-grid">
              {skills.map((s) => (
                <PassiveSkillCard key={s.id} skill={s} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function BuildRecommendationCard({ build }: { build: BuildRecommendation }) {
  return (
    <article className="wiki-build-card">
      <div className="wiki-build-head">
        <h4 className="wiki-build-title">{build.title}</h4>
        <p className="wiki-build-subtitle">{build.subtitle}</p>
      </div>
      <div className="wiki-build-passives">
        {build.passives.map((p) => (
          <span key={p} className="wiki-build-passive-tag">
            {p}
          </span>
        ))}
      </div>
      <p className="wiki-build-effect">{build.effect}</p>
      {build.note && <p className="wiki-build-note">{build.note}</p>}
    </article>
  );
}

function BreedingGuidePanel() {
  const { meta, pals, uniqueBreeds } = breedingData;
  const special = new Set(uniqueBreeds.map((rule) => rule.child));
  const sameOnly = pals.filter((p) => p.canParent && !p.formulaEligible && !special.has(p.devName));
  const excluded = pals.filter((p) => !p.canParent);
  return (
    <div className="wiki-panel">
      <div className="wiki-intro card">
        <h2>配种机制速查</h2>
        <p>
          Palworld {meta.version} · 数据包 <strong>{meta.dataVersion}</strong> · 来源采集日期 {meta.generatedAt}
        </p>
        <p>
          {meta.palCount} 种图鉴记录中，{meta.breedableCount} 种可作为亲本。普通公式覆盖 {meta.formulaEligibleCount} 种子代，
          另有 {meta.uniqueBreedCount} 条跨物种特殊配方（含性别条件）。
        </p>
        <details>
          <summary>查看数据来源与适用范围</summary>
          <ul className="wiki-list">
            {meta.sources.map((source) => <li key={source}>{source}</li>)}
          </ul>
          <p>已隔离 {meta.excludedRules.length} 条特殊表记录。{excluded.map((p) => p.nameZh).join('、')} 仅供百科查询。</p>
          <p>公开资料与计算器样本不能替代游戏内实测。查询不模拟随机变异和特殊头目形态，其他游戏版本可能不同。</p>
        </details>
      </div>

      <section className="wiki-article card">
        <h3>同种配种</h3>
        <details>
          <summary>在当前规则中，仅有同种配方的帕鲁（{sameOnly.length} 种）</summary>
          <p>{sameOnly.map((p) => p.nameZh).join('、')}</p>
        </details>
      </section>

      <section className="wiki-article card">
        <h3>标准配种公式（{meta.version}）</h3>
        <div className="wiki-formula-box">
          <code>子代强度 = ⌊(父 A 强度 + 父 B 强度 + 1) ÷ 2⌋</code>
        </div>
        <p>
          配种力取自 PalDB CombiRank。普通公式在候选池中选距离最近者，同距时按锁定优先级决胜。变异标记独立于公式资格。
        </p>
        <p>
          当前可配种物种中有 {meta.breedableCount - meta.formulaEligibleCount} 种无法通过标准公式产出。
          可在配种查询中反查特殊配方或选择同种配种。
        </p>
      </section>

      <section className="wiki-article card">
        <h3>计算优先级</h3>
        <ol className="wiki-ordered-list">
          <li>
            <strong>特殊配种</strong> — 特定父母组合固定产出（如佩克龙 + 伏特喵 → 派克龙），通常无需区分顺序，暗巫猫与焰巫狐需核对性别
          </li>
          <li>
            <strong>同种配种</strong> — 当前收录的可配种物种同种配对产出自身（如 Frostallion × Frostallion）
          </li>
          <li>
            <strong>标准公式</strong> — 按 CombiRank 就近匹配
          </li>
        </ol>
      </section>

      <section className="wiki-article card">
        <h3>反向查询</h3>
        <p>给定目标子代 C，可求：</p>
        <ul className="wiki-list">
          <li>所有可行父母对（A + B = C）</li>
          <li>固定一方后求另一方（A + ? = C 或 ? + B = C）</li>
          <li>多代链路：从已有帕鲁 A 经若干步配种得到目标 E（最长 5 步）</li>
        </ul>
      </section>

      <section className="wiki-article card">
        <h3>词条遗传（1.0）</h3>
        <ul className="wiki-list">
          {BREEDING_INHERITANCE_POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <p className="wiki-muted">
          词条遗传涉及概率，Palulu 提供物种配种查询；词条规划请结合下方推荐方案，在「被动词条」Tab 查看各词条效果与获取方式。
        </p>
      </section>

      <section className="wiki-article card">
        <h3>工作帕鲁词条推荐</h3>
        <p className="wiki-section-lead">
          1.0 工作向核心思路：<strong>堆工作速度</strong> + <strong>降饥饿/SAN 维护</strong>。
          虹色「卓越技艺」（+75%）为当前最强工作速度词条；世界树「恶魔之手」（+90%）上限更高但 SAN 消耗更快。
        </p>
        <div className="wiki-build-grid">
          {WORK_BUILD_RECOMMENDATIONS.map((b) => (
            <BuildRecommendationCard key={b.id} build={b} />
          ))}
        </div>
      </section>

      <section className="wiki-article card">
        <h3>战斗帕鲁词条推荐</h3>
        <p className="wiki-section-lead">
          战斗向优先 <strong>攻击堆叠</strong>，其次生存或属性增伤。常见顶配为「传说 + 鬼神 + 肌肉猛男 +
          凶猛」；1.0 虹色「不死之身」提供无代价生存向选择；世界树词条适合追求极限但需接受 HP/防御代价。
        </p>
        <div className="wiki-build-grid">
          {COMBAT_BUILD_RECOMMENDATIONS.map((b) => (
            <BuildRecommendationCard key={b.id} build={b} />
          ))}
        </div>
      </section>

      <section className="wiki-article card">
        <h3>配种策略要点</h3>
        <ul className="wiki-strategy-list">
          {BREEDING_STRATEGY_TIPS.map((tip) => (
            <li key={tip.title}>
              <strong>{tip.title}</strong> — {tip.body}
            </li>
          ))}
        </ul>
      </section>

      <section className="wiki-article card">
        <h3>应避免的搭配</h3>
        <div className="wiki-avoid-table">
          {PASSIVES_TO_AVOID.map((row) => (
            <div key={row.context} className="wiki-avoid-row">
              <span className="wiki-avoid-context">{row.context}</span>
              <span className="wiki-avoid-tags">
                {row.avoid.map((p) => (
                  <span key={p} className="wiki-avoid-tag">
                    {p}
                  </span>
                ))}
              </span>
              <span className="wiki-avoid-reason">{row.reason}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function WikiPage({ searchIndex }: { searchIndex: PalSearchEntry[] }) {
  const [topic, setTopic] = useState<WikiTopicId>('workDex');

  return (
    <div className="wiki-page">
      <div className="mode-tabs">
        {WIKI_TOPICS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={topic === t.id ? 'active' : ''}
            onClick={() => setTopic(t.id)}
          >
            {t.label}
            <span className="tab-hint">{t.hint}</span>
          </button>
        ))}
      </div>

      {topic === 'passives' && <PassivesPanel />}
      {topic === 'activeSkills' && <ActiveSkillsPanel />}
      {topic === 'workDex' && <WorkPalDexPanel searchIndex={searchIndex} />}
      {topic === 'breeding' && <BreedingGuidePanel />}
    </div>
  );
}
