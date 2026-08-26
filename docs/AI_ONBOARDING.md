# Palulu AI 上手指南（相对 PROJECT.md 的增量与全貌）

> **本文档定位**：在 [PROJECT.md](./PROJECT.md)（2026-07-16 基线）之上，汇总**当前代码库的真实状态**与**后续迭代新增内容**，供 AI Agent / 新开发者快速上手。  
> 配种公式、数据字段细节仍以根目录 [README.md](../README.md) 为准；实现细节以本文件 + 源码为准。

---

## 1. 项目是什么

| 项 | 说明 |
|----|------|
| 显示名称 | **Palulu** — 幻兽帕鲁配种查询与百科工具 |
| npm / 包名 | `palu`（历史命名，Electron `productName` 为 Palulu） |
| 游戏版本 | Palworld 1.0 正式版 |
| 形态 | 纯前端 SPA（Vite + React 19 + TS），**可选 Electron 桌面版** |
| 作者 | Nines99 |
| 入口 | `src/main.tsx` → `src/App.tsx` |

**应用分区（`AppSection`）：**

| 分区 | 路由状态 | 说明 |
|------|----------|------|
| `home` | 默认首页 | 双卡片入口：配种查询 / 百科图鉴；帕鲁图标背景拼贴 |
| `breeding` | 配种功能区 | 原单步 + 链路查询、收藏夹（逻辑未变，抽至 `BreedingSection`） |
| `wiki` | 百科图鉴 | 被动词条一览 + 配种机制速查（静态数据，无配种引擎依赖） |

**用户能做什么：**

1. **首页导航** — 从 Palulu 首页进入配种或百科两大功能
2. **单步查询** — 三框 `A + B = C`，任意填两项即可（正向 / 求父本 / 求母本 / 求全部父母对）
3. **链路查询** — 多代配种路径 `A → … → E`（BFS，最长 5 步，结果上限 80 条）
4. **帕鲁搜索** — 下拉框支持中文、拼音、编号、英文名
5. **收藏夹** — 单步 / 链路方案本地持久化（`localStorage`）
6. **已有帕鲁筛选** — 链路结果按持有帕鲁过滤（全部 / 材料齐全 / 包含已选材料）
7. **百科图鉴** — 114 条 1.0 被动词条（含获取方式）+ 配种机制与词条 build 推荐
8. **离线图标** — 帕鲁头像本地镜像，首页 / 头图 / 百科均使用 `./icons/`

**当前数据规模（2026-07-17）：**

| 指标 | 数值 |
|------|------|
| 帕鲁总数（JSON） | meta 字段为准；可配种下拉 **299**（已剔除 `BOSS_*`） |
| 特殊组合 | **191** |
| 被动词条（百科静态） | **114** 条（含世界树 tier） |
| 邻接表预计算 | ~299² 次 `breed` |

---

## 2. 相对 PROJECT.md / 旧版 Palu 的新增与变更

### 2.1 产品形态：Palulu 三分区（2026-07-17 重大更新）

| 变更 | 说明 | 关键文件 |
|------|------|----------|
| 品牌更名 | 用户可见名 **Palulu**；`index.html` / Electron 窗口标题已更新 | `HomePage.tsx`, `index.html`, `electron/main.cjs`, `package.json` |
| 首页 | 居中双卡片 + 网格光晕背景 + 14 只帕鲁浮动拼贴 + 标题区 3 只基础帕鲁 | `HomePage.tsx`, `App.css` |
| 配种抽离 | 原 `App.tsx` 内联配种 UI → `BreedingSection`；含返回首页 | `BreedingSection.tsx`, `App.tsx` |
| 百科图鉴 | 被动词条 Tab + 配种机制 Tab；与配种区共用 `mode-tabs` 样式 | `WikiPage.tsx`, `App.css` |
| 分区路由 | `useState<AppSection>`，无 react-router；条件渲染三个分区 | `App.tsx`, `types/app.ts` |
| Header 增强 | 可配置标题 / 副标题 / 返回首页 / 是否显示头图拼贴 | `AppHeader.tsx` |

**首页帕鲁图标配置（改 UI 时改 `HomePage.tsx` 顶部常量）：**

| 常量 | 当前 devName | 中文名（参考） |
|------|--------------|----------------|
| `HERO_PAL_DEVS[0]` | `SheepBall` | 棉悠悠 |
| `HERO_PAL_DEVS[1]` | `PinkCat` | 捣蛋猫 |
| `HERO_PAL_DEVS[2]` | `WoolFox` | 米露菲 |
| `WIKI_CARD_PAL` | `WorldTreeDragon` | 枯星龙 |
| 配种卡片图标 | `SheepBall` | 棉悠悠 |
| `HOME_COLLAGE` | 14 只 | 梦沫姬、维斯塔拉、宗铭丸、黑月女王、Neptilius 等 1.0 / 高颜值帕鲁 |

### 2.2 百科数据层

| 变更 | 说明 | 关键文件 |
|------|------|----------|
| 被动词条 | 114 条 Palworld 1.0 词条；含 rank（世界树/虹色/金/白/负面）、分类、效果、**获取方式** | `passiveSkillsData.ts`, `passiveSkills.ts` |
| 配种指南 | 词条遗传要点、工作/战斗 build 推荐、应避免词条 | `breedingGuide.ts` |
| 词条 UI | 搜索（名/效果/获取方式）、分类 Chip、按 rank 分组；虹色与金色样式分离 | `WikiPage.tsx`, `App.css` |

**词条稀有度 CSS 类名：**

| rank | 类名 | 视觉 |
|------|------|------|
| 5 世界树 | `rank-world-tree` | 紫色 |
| 4 虹色 | `rank-rainbow` | 青绿 + 彩虹渐变（贴近游戏虹色 tier） |
| 3 金色 | `rank-gold` | 琥珀金 |
| 1–2 | `rank-mid` | 蓝色 |
| 负面 | `rank-low` | 红色 |

### 2.3 UI / 交互（配种区，继承自上一版）

| 变更 | 说明 | 关键文件 |
|------|------|----------|
| 主题滚动条 | 主页面 `html` + 抽屉 + 下拉列表统一细滚动条 | `App.css` |
| 单步结果统一布局 | 统一公式行 `A + B = C`；反向结果双列 `pair-list-2col` | `BreedingQuery.tsx` |
| 链路回到顶部 | 结果区滚出视口后显示固定 ↑ 按钮 | `ScrollToTopButton.tsx` |
| Tab 切换优化 | `useTransition`；链路 BFS + session 缓存 | `BreedingSection.tsx`, `chainSession.ts` |
| 链路筛选三选一 | **显示全部 / 仅材料齐全 / 包含已选材料** | `chainFilter.ts` |
| 收藏夹 | 仅 **breeding** 分区显示侧边栏星形按钮 | `BreedingSection.tsx` |

### 2.4 数据与离线化（继承）

| 变更 | 说明 | 关键文件 |
|------|------|----------|
| 图标本地镜像 | `public/icons/{devName}.webp`；JSON `iconUrl` 为 `./icons/...` | `mirror-icons.mjs` |
| 剔除 Boss | `BOSS_*` 不参与配种、不写入 JSON | `generate-data.mjs` |
| 下拉仅可配种 | 各选择器使用 `ctx.breedablePals` | `breeding.ts` |

### 2.5 工程化（继承）

| 变更 | 说明 |
|------|------|
| Electron | `npm run electron:dev` / `electron:build`；详见 **[docs/ELECTRON.md](ELECTRON.md)** |
| 构建变体 | `build:app` = mirror-icons + 编译（适合离线打包） |

### 2.6 PROJECT.md / 旧文档中已过时、勿再采信

- ❌ 项目名仅「Palu」→ 用户面向品牌为 **Palulu**
- ❌ 「单页双 Tab 即全部 UI」→ 现为 **首页 + 配种 + 百科** 三分区
- ❌ 「被动技能未实现」→ 百科已提供 **静态 114 条**（非游戏内个体词条计算）
- ❌ 其余见 §2.5 旧版 onboarding（437 帕鲁、CDN 图标等）

---

## 3. 目录结构（当前）

```
Palu/
├── README.md
├── docs/
│   ├── PROJECT.md                    # 2026-07-16 基线（部分过时）
│   └── AI_ONBOARDING.md              # 本文件：当前全貌
├── electron/
│   ├── main.cjs                      # 窗口标题 Palulu
│   └── preload.cjs
├── scripts/
│   ├── generate-data.mjs
│   ├── mirror-icons.mjs
│   └── lib/mirror-icons.mjs
├── public/
│   ├── favicon.svg
│   └── icons/                        # ~299 张本地 webp
└── src/
    ├── main.tsx
    ├── App.tsx                       # AppSection 三分区路由
    ├── App.css                       # 含 home-* / wiki-* 样式
    ├── data/
    │   ├── breeding-data.json        # 配种数据（generate-data）
    │   ├── passiveSkills.ts          # 词条类型与 re-export
    │   ├── passiveSkillsData.ts      # 114 条被动词条
    │   └── breedingGuide.ts          # 配种机制百科文案
    ├── types/
    │   ├── app.ts                    # AppSection, WikiTopicId
    │   ├── breeding.ts
    │   └── favorites.ts
    ├── lib/                          # 配种引擎（百科不依赖）
    │   ├── breeding.ts
    │   ├── palSearch.ts
    │   ├── chainFilter.ts
    │   ├── chainSession.ts
    │   └── favorites.ts
    ├── hooks/
    ├── context/
    └── components/
        ├── HomePage.tsx              # 首页
        ├── BreedingSection.tsx       # 配种分区（含单步/链路 Tab）
        ├── WikiPage.tsx              # 百科分区
        ├── AppHeader.tsx
        ├── BreedingQuery.tsx         # UnifiedQuery
        ├── ChainQuery.tsx
        ├── ScrollToTopButton.tsx
        ├── PalSelect.tsx / PalIcon.tsx / ...
        └── Favorites*.tsx
```

---

## 4. 架构与数据流

```mermaid
flowchart TB
  subgraph data [数据层]
    GEN[generate-data.mjs]
    JSON[breeding-data.json]
    PASSIVE[passiveSkillsData.ts]
    GUIDE[breedingGuide.ts]
    ICONS[public/icons/*.webp]
    GEN --> JSON
    GEN --> ICONS
  end

  subgraph engine [引擎层]
    CTX[createBreedingContext]
    BREED[breed / findPairs]
    CHAIN[findBreedingChains + chainCache]
    SESSION[chainSession]
    JSON --> CTX
    CTX --> BREED
    CTX --> CHAIN
  end

  subgraph ui [UI 层]
    APP[App.tsx]
    HOME[HomePage]
    BREED_UI[BreedingSection]
    WIKI[WikiPage]
    APP --> HOME
    APP --> BREED_UI
    APP --> WIKI
    HOME -->|navigate breeding| BREED_UI
    HOME -->|navigate wiki| WIKI
    BREED_UI --> CTX
    BREED_UI --> SESSION
    WIKI --> PASSIVE
    WIKI --> GUIDE
    HOME --> ICONS
  end
```

### 4.1 启动流程

1. `App.tsx` import `breeding-data.json`
2. `useMemo(() => createBreedingContext(data))` 构建配种 Context（全应用共享一次）
3. `FavoritesProvider` 从 `localStorage` 键 `palu-favorites-v1` 加载收藏
4. 默认 `section === 'home'` 渲染 `HomePage`

### 4.2 分区导航

```typescript
type AppSection = 'home' | 'breeding' | 'wiki';
```

| section | 渲染 | 返回首页 |
|---------|------|----------|
| `home` | `HomePage` | — |
| `breeding` | `BreedingSection` + 收藏侧栏 | Header「← 返回首页」 |
| `wiki` | 简化 Header + `WikiPage` | Header「← 返回首页」 |

**注意：** 切换分区时 `BreedingSection` 会 unmount，但链路结果仍靠 `chainSession` + `chainCache` 在 remount 后恢复。

### 4.3 配种区内 Tab（`AppMode`）

| mode | 组件 | 说明 |
|------|------|------|
| `single` | `UnifiedQuery` | 三框 A/B/C |
| `chain` | `ChainQuery` | 起点/终点默认空；条件挂载 + session |

### 4.4 百科区内 Tab（`WikiTopicId`）

| topic | 内容 |
|-------|------|
| `passives` | 114 条词条卡片；搜索 + 分类筛选 |
| `breeding` | 公式、遗传规则、工作/战斗 build 推荐、配种策略 |

---

## 5. 核心 API 速查

### 5.1 配种 `createBreedingContext(data)`

与上一版相同，见 `src/lib/breeding.ts`：

```typescript
{
  breedablePals, palByDev, forwardEdges, palSearchIndex,
  breed, findPairs, findChains, hasCachedChains,
}
```

### 5.2 链路筛选 `chainFilter.ts`

```typescript
type ChainOwnershipFilter = 'all' | 'fully_owned' | 'uses_owned';
```

### 5.3 链路会话 `chainSession.ts`

键 `` `${startId}|${goalId}` ``；快照含 result、ownedIds、ownershipFilter、expandedGroups。

### 5.4 百科静态数据

```typescript
// passiveSkills.ts
export const PASSIVE_SKILLS: PassiveSkill[];  // 114 条
export const PASSIVE_SKILL_COUNT: number;

// breedingGuide.ts
export const BREEDING_INHERITANCE_POINTS: string[];
export const WORK_BUILD_RECOMMENDATIONS: BuildRecommendation[];
export const COMBAT_BUILD_RECOMMENDATIONS: BuildRecommendation[];
export const BREEDING_STRATEGY_TIPS: { title; body }[];
export const PASSIVES_TO_AVOID: { context; avoid; reason }[];
```

**扩展百科词条：** 编辑 `passiveSkillsData.ts`（勿改 generated JSON）。  
**扩展配种建议：** 编辑 `breedingGuide.ts`。

---

## 6. 数据管道要点

```bash
npm run generate-data    # 联网抓取配种 JSON + 镜像图标
npm run mirror-icons     # 仅镜像（可 --force）
npm run dev              # 开发服务器
npm run build            # generate-data + 构建
npm run build:app        # 离线打包用（不 regenerate）
npm run electron:dev     # Vite + Electron
npm run electron:build   # 桌面版打包
```

百科词条 / 配种指南为**手写静态 TS**，不随 `generate-data` 更新；游戏补丁后需人工对照 paldb / Wiki 修订。

---

## 7. UI 组件速查

| 组件 | 职责 |
|------|------|
| `HomePage` | 首页背景拼贴、双卡片导航、Palulu 标题 |
| `BreedingSection` | 配种分区容器；Header + 单步/链路 Tab + 收藏 |
| `WikiPage` | 百科双 Tab；词条列表 + 配种机制文章 |
| `UnifiedQuery` | 单步 A+B=C |
| `ChainQuery` | 链路 BFS、三态筛选、折叠、回到顶部 |
| `AppHeader` | 头图拼贴（可选）、返回按钮、标题定制 |
| `FavoritesDrawer` | 收藏夹（仅 breeding 分区入口） |

### 7.1 样式约定补充

| 类名前缀 | 用途 |
|----------|------|
| `home-*` | 首页背景、卡片、标题帕鲁 |
| `wiki-*` | 百科词条卡片、build 推荐、avoid 表 |
| `mode-tabs` | 配种 Tab **与** 百科 Tab 共用（统一样式） |
| `rank-rainbow` / `rank-gold` | 词条稀有度标签（虹色 vs 金色） |
| `pair-formula-*` / `chain-*` | 配种结果区（继承） |

---

## 8. 性能与陷阱（AI 必读）

| 主题 | 说明 |
|------|------|
| 三分区 unmount | 离开 `breeding` 会卸载 Query 组件；链路靠 session/cache 恢复 |
| 百科无引擎开销 | `WikiPage` 不调用 BFS；词条为静态数组 filter |
| BFS 耗时 | 主线程 ~0.5–2s；`chainCache` 缓解重复查询 |
| 首页帕鲁图 | `HOME_COLLAGE` 使用 `devName`；缺失则 `onError` 隐藏 |
| devName 键 | 配种逻辑一律 `devName`，禁止 `nameEn` |
| 勿手改 breeding JSON | 持久变更走 `generate-data.mjs` |
| localStorage 键 | 仍为 `palu-favorites-v1`（未随品牌更名） |

---

## 9. 尚未实现

- 收藏项点击回填查询表单
- 属性 / 元素筛选（配种下拉）
- 链路 Web Worker 化
- 个体值、游戏内个体词条遗传概率计算
- URL 深链接 / 分区路由持久化
- 百科词条与 `generate-data` 自动同步

---

## 10. 快速定位表

| 需求 | 首选文件 |
|------|----------|
| 改首页布局 / 背景帕鲁 | `HomePage.tsx`, `App.css` → `home-*` |
| 改品牌 / 分区路由 | `App.tsx`, `types/app.ts`, `index.html` |
| 改百科词条 | `passiveSkillsData.ts`, `WikiPage.tsx` |
| 改配种机制文案 / build 推荐 | `breedingGuide.ts` |
| 改配种公式 / 链路 | `breeding.ts`, `ChainQuery.tsx` |
| 改收藏 | `favorites.ts`, `FavoritesDrawer.tsx` |
| 改数据抓取 | `generate-data.mjs` |
| 桌面版 | `electron/main.cjs`, `package.json` |

---

## 11. 版本记录

| 日期 | 说明 |
|------|------|
| 2026-07-16 | PROJECT.md 基线：双模式配种查询、收藏、链路 BFS |
| 2026-07-17 | UI 滚动条、链路筛选三态、离线图标、session/cache |
| 2026-07-17 | **Palulu 品牌**；首页三分区（home / breeding / wiki） |
| 2026-07-17 | **百科图鉴**：114 条 1.0 被动词条 + 配种机制/build 推荐 |
| 2026-07-17 | 首页视觉：帕鲁拼贴背景、毛玻璃卡片、虹色/金词条样式分离 |

---

## 12. 建议阅读顺序（给 AI）

1. **本文件 §1–§2** — Palulu 三分区与百科增量  
2. **[README.md](../README.md)** — 配种公式与 JSON 字段  
3. **`src/App.tsx`** — 分区路由  
4. **`src/components/BreedingSection.tsx` + `breeding.ts`** — 配种功能  
5. **`src/components/WikiPage.tsx` + `passiveSkillsData.ts`** — 百科  
6. **`src/components/HomePage.tsx`** — 首页与帕鲁拼贴配置  
7. **[PROJECT.md](./PROJECT.md)** — 历史参考；冲突以本文件为准  
