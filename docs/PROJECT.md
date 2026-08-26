# Palu 项目文档（AI / 开发者）

> **阅读本文档后，AI Agent 应能**：理解项目全貌、定位代码、扩展功能而不破坏现有架构。  
> 数据与算法细节见根目录 [README.md](../README.md)；本文档侧重**当前实现状态**与**模块关系**。

---

## 1. 项目概述

| 项 | 说明 |
|----|------|
| 名称 | Palu — 幻兽帕鲁配种查询 |
| 游戏版本 | Palworld 1.0 正式版 |
| 类型 | 纯前端 SPA，无后端 |
| 作者 | Nines99 |
| 入口 | `src/main.tsx` → `src/App.tsx` |

**核心能力：**

1. **单步查询** — 统一三框 `A + B = C`，支持正向/反向/部分条件查询
2. **链路查询** — 多代配种路径 `A → … → E`（BFS，最长 5 步）
3. **帕鲁搜索** — 所有选择框支持中文、拼音、编号搜索
4. **收藏夹** — 单步/链路方案收藏，`localStorage` 持久化
5. **已有帕鲁筛选** — 链路结果按持有帕鲁过滤，标注需补充材料

---

## 2. 功能演进总结（相对初始版本）

初始版本仅有「正向查询 + 反向查询」两个 Tab。后续迭代如下：

| 阶段 | 功能 | 关键文件 |
|------|------|----------|
| 统一查询 | 合并为 `A+B=C` 三框，任意两框即可查 | `BreedingQuery.tsx`, `resolveUnifiedQuery()` |
| 链路查询 | BFS 多代路径，预计算邻接表，Rank 剪枝 | `breeding.ts` → `findBreedingChains()` |
| 可搜索下拉 | `PalSelect` 改为 Combobox，拼音搜索 | `PalSelect.tsx`, `palSearch.ts`, `pinyin-pro` |
| 已有帕鲁筛选 | 链路按持有帕鲁过滤、缺失标注 | `ChainQuery.tsx`, `chainFilter.ts`, `OwnedPalPicker.tsx` |
| 收藏系统 | 侧边栏 + 抽屉，本地持久化 | `favorites.ts`, `useFavorites.ts`, `FavoritesDrawer.tsx` |
| 链路 UI 优化 | 按步数折叠；`useTransition` + `useDeferredValue` 防卡顿 | `ChainQuery.tsx` |
| 头图 | 8 个帕鲁头像拼贴（paldb CDN） | `AppHeader.tsx` |
| 链路初始态 | 起点/终点默认为空，避免 Tab 切换触发重算 | `App.tsx` |
| 收藏夹增强 | 词条带小图标；取消收藏二次确认 | `FavoritesDrawer.tsx` |
| 页脚 | 著作权 Nines99 | `App.tsx` |

**尚未实现：**

- 收藏项点击回填查询表单
- 属性 / 元素筛选
- 链路 Web Worker 化（当前 BFS 仍在主线程，约 1–2s）
- 个体值、被动技能等扩展字段

---

## 3. 目录结构（当前）

```
Palu/
├── README.md                      # 数据模型、配种算法、数据管道（偏静态）
├── docs/
│   └── PROJECT.md                 # 本文件：实现状态、架构、AI 扩展指南
├── package.json
├── scripts/
│   └── generate-data.mjs          # 抓取合并 → breeding-data.json
├── public/
│   ├── favicon.svg
│   └── icons.svg
└── src/
    ├── main.tsx
    ├── App.tsx                    # 根布局：Tab、收藏 Provider、页脚
    ├── App.css                    # 全局样式（含抽屉、模态框、头图）
    ├── index.css
    ├── data/
    │   └── breeding-data.json     # 勿手改；npm run generate-data
    ├── types/
    │   ├── breeding.ts            # 帕鲁、配种、链路类型
    │   └── favorites.ts           # 收藏类型
    ├── lib/                       # 纯逻辑，无 React 依赖
    │   ├── breeding.ts            # 配种引擎 + 链路 BFS + Context 工厂
    │   ├── palSearch.ts           # 拼音/中文搜索索引
    │   ├── chainFilter.ts         # 链路「已有帕鲁」分析
    │   └── favorites.ts           # 收藏 CRUD、localStorage、格式化
    ├── hooks/
    │   └── useFavorites.ts        # 收藏状态 Hook
    ├── context/
    │   └── FavoritesContext.tsx   # FavoritesProvider + useFavoritesContext
    └── components/
        ├── AppHeader.tsx          # 头图帕鲁拼贴
        ├── BreedingQuery.tsx      # UnifiedQuery（单步 A+B=C）
        ├── ChainQuery.tsx         # 链路查询面板
        ├── PalSelect.tsx          # 可搜索 Combobox
        ├── PalIcon.tsx            # 帕鲁图标
        ├── OwnedPalPicker.tsx     # 多选已有帕鲁
        ├── FavoriteButton.tsx     # ☆ 收藏按钮
        ├── FavoritesDrawer.tsx    # 收藏夹抽屉 + 取消确认模态框
        └── FavoritesSidebarButton.tsx
```

---

## 4. 架构与数据流

```mermaid
flowchart TB
  subgraph data [数据层]
    JSON[breeding-data.json]
    GEN[generate-data.mjs]
    GEN --> JSON
  end

  subgraph engine [引擎层 src/lib]
    CTX[createBreedingContext]
    BREED[breed / findPairs]
    CHAIN[findBreedingChains]
    SEARCH[buildPalSearchIndex]
    FAV_LIB[favorites load/save]
    JSON --> CTX
    CTX --> BREED
    CTX --> CHAIN
    CTX --> SEARCH
  end

  subgraph ui [UI 层]
    APP[App.tsx]
    SINGLE[UnifiedQuery]
    CHAIN_UI[ChainQuery]
    DRAWER[FavoritesDrawer]
    APP --> SINGLE
    APP --> CHAIN_UI
    APP --> DRAWER
    SINGLE --> CTX
    CHAIN_UI --> CTX
    DRAWER --> FAV_LIB
  end
```

### 4.1 启动流程

1. `App.tsx` import `breeding-data.json`
2. `useMemo(() => createBreedingContext(data))` 构建一次：
   - `palByDev`、`breedablePals`、`uniqueMap`
   - `forwardEdges`（约 437² 次 `breed`，~250ms）
   - `palSearchIndex`（拼音索引）
3. `FavoritesProvider` 从 `localStorage` 键 `palu-favorites-v1` 加载收藏

### 4.2 查询模式（`AppMode`）

| mode | 组件 | 说明 |
|------|------|------|
| `single` | `UnifiedQuery` | 三框 A/B/C，见 `resolveUnifiedQuery` |
| `chain` | `ChainQuery` | 起点 A、终点 E；**默认为空**，用户选定后才 BFS |

`ChainQuery` 仅在 `mode === 'chain'` 时挂载，避免隐藏时占用资源。

---

## 5. 配种引擎 API（`src/lib/breeding.ts`）

### 5.1 `createBreedingContext(data)` 返回值

```typescript
{
  data: BreedingData;
  palByDev: Map<string, Pal>;
  breedablePals: Pal[];
  parentCandidates: Pal[];
  forwardEdges: Map<string, BreedEdge[]>;
  palSearchIndex: PalSearchEntry[];
  breed(parentA, parentB): BreedingResult | null;
  findPairs(target, fixedParent?): BreedingPair[];
  findChains(start, goal, maxSteps?): { chains; truncated };
}
```

### 5.2 单步统一查询 `resolveUnifiedQuery(A?, B?, C?, ctx)`

| 已填条件 | `kind` | 行为 |
|----------|--------|------|
| A + B | `forward` | 计算子代；若同时填 C 则 `mismatch` 比对 |
| A + C，无 B | `find_parent_b` | 求所有 B |
| B + C，无 A | `find_parent_a` | 求所有 A |
| 仅 C | `find_all_pairs` | 所有父母对 |
| 少于 2 项 | `incomplete` | 提示补全 |

### 5.3 链路查询 `findBreedingChains`

- **模型**：每步 `lineage + mate → child`，下一步 lineage 为上一步 child
- **算法**：BFS + 父指针重建路径
- **剪枝**：
  - 最长 **5** 步
  - 中间节点最短深度剪枝（`bestDepth`）
  - 公式步 Rank 启发式（子代离目标 Rank 过远则跳过）
  - 结果上限 **80** 条（`truncated: true`）
- **邻接表**：`buildForwardEdges` 在 Context 创建时预计算

### 5.4 关键约定

- 所有配种逻辑使用 **`devName`**，不要用 `nameEn`
- 特殊配种父母顺序无关（无序键 `a+b`）

---

## 6. 搜索系统（`src/lib/palSearch.ts`）

- 依赖：`pinyin-pro`
- `buildPalSearchIndex(pals)`：为每只帕鲁生成 `searchText`（中文、英文、编号、全拼、首字母）
- `filterPalSearch(entries, query)`：实时过滤
- `PalSelect`：Combobox，支持键盘上下、Enter、Esc；可 `allowEmpty`

---

## 7. 链路筛选（`src/lib/chainFilter.ts`）

```typescript
analyzeChainOwnership(chain, ownedDevNames, startDevName)
filterChainsByOwnership(chains, owned, start, onlyFullyOwned)
```

- 起点 A **始终视为已有**
- `onlyFullyOwned`：仅显示 `requiredMates` 全部在已有集合中的方案
- 否则按「缺失数量」升序排序

---

## 8. 收藏系统

### 8.1 存储

| 项 | 值 |
|----|-----|
| localStorage 键 | `palu-favorites-v1` |
| 类型 | `Favorite = SinglePairFavorite \| ChainFavorite` |
| 去重键 | `favoriteId(input)` — 父母对或链路步骤序列 |

### 8.2 数据流

```
FavoriteButton.toggleFavorite(input)
  → useFavorites → saveFavorites → localStorage

FavoritesDrawer
  → 展示 + 按结果帕鲁搜索
  → 取消收藏 → UnfavoriteConfirmModal → removeFavorite
```

### 8.3 收藏入口

- 单步：结果卡片、父母对列表上的 `FavoriteButton`
- 链路：每个 `ChainCard` 右上角

---

## 9. UI 组件速查

| 组件 | Props 要点 | 职责 |
|------|------------|------|
| `AppHeader` | `pals`, counts | 头图 8 帕鲁拼贴 + 标题 |
| `UnifiedQuery` | `parentA/B/C` ids | 单步查询与结果展示 |
| `ChainQuery` | `startId`, `goalId` | 链路 BFS、折叠、已有帕鲁、查询中状态 |
| `PalSelect` | `searchIndex?`, `allowEmpty?` | 可搜索单选 |
| `OwnedPalPicker` | `ownedIds: Set` | 多选已有帕鲁 |
| `FavoritesDrawer` | `open`, `ctx` | 抽屉 + 确认模态框 |
| `FavoritesSidebarButton` | `count` | 右侧固定星形按钮 |

### 9.1 链路查询性能与交互

- `useDeferredValue(startId/goalId)`：选择框即时响应，计算用延迟值
- `useTransition`：结果更新为低优先级，可被用户操作打断
- `computing` 时显示「查询中…」，不展示旧结果
- 按步数分组，**默认仅展开最短步数组**；可点击折叠/展开

---

## 10. 类型索引（`src/types/`）

### `breeding.ts`

- `Pal`, `BreedingData`, `UniqueBreed`
- `BreedingResult`, `BreedingPair`, `BreedingChain`, `BreedingStep`
- `UnifiedQueryKind`, `UnifiedQueryResult`
- `AppMode`: `'single' | 'chain'`

### `favorites.ts`

- `SinglePairFavorite`, `ChainFavorite`, `FavoriteInput`
- `ChainStepFavorite`（仅存 devName + 中文名，展示时从 `palByDev` 取图标）

---

## 11. 样式约定（`App.css`）

- CSS 变量主题：深色背景 `--bg`，强调色 `--accent`
- 组件类名前缀：`pal-`, `chain-`, `favorite-`, `drawer-`, `confirm-modal-`
- 无 CSS-in-JS、无 UI 框架

---

## 12. AI 扩展指南

### 12.1 添加新查询模式

1. `types/breeding.ts` — 扩展 `AppMode` 或新 result 类型
2. `lib/breeding.ts` — 纯函数实现
3. `components/XxxQuery.tsx` — UI
4. `App.tsx` — 注册 Tab；**重计算逻辑放 lib，不要塞进组件**

### 12.2 修改配种数据

1. 改 `scripts/generate-data.mjs`
2. `npm run generate-data`
3. 检查 `meta.missingZhNames` / `meta.missingIndexNames` 应为空

### 12.3 扩展收藏

1. `types/favorites.ts` — 新 `kind` 字段
2. `lib/favorites.ts` — `favoriteId` 去重逻辑
3. `FavoritesDrawer.tsx` — 新条目渲染 + 图标行

### 12.4 性能注意

| 操作 | 复杂度 / 耗时 | 说明 |
|------|----------------|------|
| `findPairs` 无固定父母 | O(n²), n≈299 | 可接受 |
| `buildForwardEdges` | O(n²) 一次 | Context 创建时 |
| `findBreedingChains` | BFS，最坏较大 | 已剪枝 + 80 条上限；主线程 ~1–2s |
| `palSearchIndex` | O(n) 一次 | 随 Context 构建 |

### 12.5 禁止 / 慎用

- ❌ 手改 `breeding-data.json` 作为持久方案
- ❌ 用 `nameEn` 作配种键
- ❌ 在 `useEffect` 里无取消地重复调用 `findChains`
- ⚠️ 链路 Tab 初始不要预填起点终点（会触发 BFS）

---

## 13. 开发与构建

```bash
npm install
npm run dev          # 开发，默认 :5173
npm run generate-data
npm run build        # 含 generate-data
npm run lint         # oxlint
```

---

## 14. 版权与数据

- **著作权**：© Nines99（见 `App.tsx` 页脚）
- **数据来源**：paldex、paldb.cc、palworld.caimogu.cc（非官方 fan 工具）
- **图标**：paldb.cc CDN，头图与收藏夹均引用 `iconUrl`

---

## 15. 版本记录

| 日期 | 说明 |
|------|------|
| 2026-07-16 | 初始版：数据管道、双模式查询、中英文编号补全 |
| 2026-07-16 | 统一 A+B=C、链路 BFS、拼音搜索、已有帕鲁筛选 |
| 2026-07-16 | 收藏夹、头图拼贴、性能与 UX 优化、本文档 |

---

## 16. 快速定位表（AI 常用）

| 需求 | 首选文件 |
|------|----------|
| 改配种公式/优先级 | `src/lib/breeding.ts` → `breedParents` |
| 改链路步数上限 | `breeding.ts` → `DEFAULT_MAX_CHAIN_STEPS` |
| 改下拉搜索 | `src/lib/palSearch.ts`, `PalSelect.tsx` |
| 改收藏格式/存储键 | `src/lib/favorites.ts`, `types/favorites.ts` |
| 改头图帕鲁列表 | `AppHeader.tsx` → `COLLAGE_LAYOUT` |
| 改页面 Tab / 初始状态 | `App.tsx` |
| 改数据抓取 | `scripts/generate-data.mjs` |
