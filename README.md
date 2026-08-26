# Palulu — 幻兽帕鲁工具

Palworld **1.0 正式版**配种查询、帕鲁百科与互动地图工具。支持 Web 与 **Electron 桌面版**。

> **桌面版打包与使用** → **[docs/ELECTRON.md](docs/ELECTRON.md)**  
> **AI / 开发者** → **[docs/AI_ONBOARDING.md](docs/AI_ONBOARDING.md)** · **[docs/PROJECT.md](docs/PROJECT.md)**

---

## 功能模块

| 模块 | 说明 |
|------|------|
| 首页 | 配种 / 百科 / 地图入口 |
| 配种查询 | 单步 A+B=C、多代链路、拼音搜索、收藏夹 |
| 帕鲁百科 | 工作适性、主动技能等静态资料 |
| 互动地图 | 帕鲁戈斯岛瓦片地图；雕像、手记、技能果树、敌人据点；已获取标记（本地持久化） |

---

## 快速开始

### Web 版

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # 生产构建 → dist/
```

### 桌面版（Electron）

```bash
npm install
npm run electron:dev      # 开发：Vite + Electron 窗口
npm run electron:build    # 打包 → release/win-unpacked/Palulu.exe
```

详见 **[docs/ELECTRON.md](docs/ELECTRON.md)**。

---

## 任务完成总结（截至目前）

| 阶段 | 内容 | 状态 |
|------|------|------|
| 1. 数据层 | 抓取并整合 Palworld 1.0 配种数据 | ✅ |
| 2. 配种引擎 | 标准公式、特殊配种、同种配种 | ✅ |
| 3. 单步查询 | 统一 A + B = C 三框（正向/反向合一） | ✅ |
| 4. 链路查询 | BFS 多代路径，最长 5 步，已有帕鲁筛选 | ✅ |
| 5. 搜索与收藏 | 拼音 Combobox、localStorage 收藏夹 | ✅ |
| 6. 中文名/编号 | 437 条帕鲁补全 | ✅ |
| 7. 互动地图 | 瓦片地图、标点筛选、已获取标记 | ✅ |
| 8. 桌面版 | Electron 打包（Windows x64） | ✅ |

**当前数据规模（随 `generate-data` / `generate-map-pois` 更新）：**

- 帕鲁总数：437 · 可配种：299 · 特殊组合：191
- 地图标点：490（雕像 / 手记 / 技能果树 / 敌人据点等）

**可扩展方向（见 [docs/PROJECT.md](docs/PROJECT.md)）：** 收藏回填、属性筛选、链路 Worker 化、个体值等。

---

## 技术栈

| 类别 | 选型 |
|------|------|
| 框架 | React 19 |
| 构建 | Vite 8 |
| 语言 | TypeScript 6 |
| 样式 | 原生 CSS（`App.css`） |
| 数据 | 静态 JSON，构建时生成 |
| 搜索 | pinyin-pro |
| Lint | oxlint |

无后端；配种与链路计算在浏览器端完成。

---

## 目录结构

```
Palu/
├── README.md                 # 本文件（数据与算法）
├── docs/PROJECT.md           # 实现状态与 AI 扩展指南（推荐阅读）
├── scripts/generate-data.mjs
├── src/
│   ├── App.tsx               # Tab、收藏、页脚
│   ├── lib/                  # breeding, palSearch, chainFilter, favorites
│   ├── types/                # breeding, favorites
│   ├── hooks/                # useFavorites
│   ├── context/              # FavoritesProvider
│   ├── components/           # 查询、头图、收藏、选择框等
│   └── data/breeding-data.json
└── dist/
```

**扩展原则：** 业务逻辑 → `src/lib/`；类型 → `src/types/`；数据 → `generate-data.mjs`；UI → `src/components/`。

---

## 数据模型

数据文件：`src/data/breeding-data.json`

### 顶层结构

```typescript
interface BreedingData {
  meta: {
    version: string;           // 游戏版本标识，如 "1.0"
    generatedAt: string;       // ISO 时间戳
    sources: string[];         // 数据来源列表
    formula: string;           // 标准配种公式描述
    palCount: number;
    breedableCount: number;
    uniqueBreedCount: number;
    paldbOnlyNames: string[];  // 仅存在于 paldb、不在 paldex 的英文名列表
    missingZhNames: [];        // 生成后仍缺中文名（正常应为空）
    missingIndexNames: [];     // 生成后仍缺编号（正常应为空）
  };
  pals: Pal[];
  uniqueBreeds: UniqueBreed[];
}
```

### Pal（帕鲁）

| 字段 | 类型 | 说明 |
|------|------|------|
| `devName` | string | 游戏内部 ID，**配种计算的唯一键**（如 `SheepBall`、`WingGolem`） |
| `index` | string | 图鉴编号（如 `1`、`17B`、`00-1`） |
| `nameEn` | string | 英文名 |
| `nameZh` | string | 中文名 |
| `elements` | string[] | 属性列表 |
| `combiRank` | number \| null | 配种强度值；null 表示不可作为公式子代 |
| `sortOrder` | number | paldb 配种表顺序，用于同距决胜 |
| `formulaEligible` | boolean | 是否可作为标准公式子代（paldb Combi 表 Yes 列） |
| `canBeChild` | boolean | 是否可出现在配种查询可选列表中 |
| `iconUrl` | string | 图标 CDN URL |
| `indexOrder` | number | 内部排序权重（由 `index` 解析） |

**注意：** 同一帕鲁的 `devName` 与 `nameEn` 可能不对应（如 `devName: "WingGolem"` 对应 `nameEn: "Knocklem"` / `nameZh: "泰锋"`）。所有配种逻辑必须使用 `devName`。

### UniqueBreed（特殊配种）

```typescript
interface UniqueBreed {
  type: 'unique' | 'same_species';
  parentA: string;   // devName
  parentB: string;   // devName
  child: string;     // devName
}
```

- `unique`：特定父母组合固定产出（如佩克龙 + 伏特喵 → 派克龙）
- `same_species`：同种配种产出自身（如 Frostallion + Frostallion → Frostallion）

---

## 配种算法

实现位置：`src/lib/breeding.ts`

### 标准公式（Palworld 1.0）

```
childRank = floor((parentA.combiRank + parentB.combiRank + 1) / 2)
```

在 `canBeChild === true` 且 `formulaEligible === true` 的帕鲁中，找 `combiRank` 与 `childRank` **距离最小**者作为子代。若距离相同，取 `sortOrder` 更小者（paldb 配种表顺序，即 1.0 决胜值）。

**注意：** 1.0 中有约 155 种帕鲁（如百合女王、空涡龙、传说帕鲁等）**不能**通过标准公式产出，仅能通过特殊配种或同种配种获得；这类帕鲁 `formulaEligible === false`。

### 计算优先级（`breedParents`）

1. **特殊配种** — 查 `uniqueBreeds`（来源：paldb.cc Breed Unique 1.0 表，**不含**已废弃的旧版融合）
2. **同种配种** — 父母相同且该 devName 在 `same_species` 集合中
3. **标准公式** — 按 CombiRank 计算（仅 `formulaEligible === true` 的帕鲁可成为公式子代）

### 1.0 已移除的特殊配种（旧版 → 现况）

| 旧版父母 | 旧版子代 | 1.0 现况 |
|----------|----------|----------|
| 叶胖达 + 花丽娜 | 百合女王 | 仅百合女王 + 百合女王 |
| 叶胖达 + 霹雳犬 | 暴电熊 | 仅暴电熊 + 暴电熊 |
| 苍焰狼 + 魔渊龙 | 异构格里芬 | 仅异构格里芬 + 异构格里芬 |
| 烽歌龙 + 阿努比斯 | 荷鲁斯 | 仅荷鲁斯 + 荷鲁斯 |
| 暴电熊 + 佩克龙 | 波鲁杰克斯 | 仅波鲁杰克斯 + 波鲁杰克斯 |
| 企丸王 + 火绒狐 | 阿努比斯 | 已改为公式产出（如 Sibelyx 等） |

完整废弃列表见 `scripts/lib/deprecated-unique-breeds-1_0.mjs`。

### 反向查询（`findAllPairsForChild`）

给定目标帕鲁 C：

1. 遍历 `uniqueBreeds` 中 `child === C.devName` 的条目
2. 若 C 可参与标准配种，暴力枚举所有可配种父母对（或固定一方后枚举另一方），用 `breedParents` 验证

固定一方（A + X）时，传入 `fixedParent` 参数。

### 对外 API（`createBreedingContext`）

```typescript
const ctx = createBreedingContext(data);

ctx.palByDev.get('SheepBall');
ctx.breedablePals;
ctx.palSearchIndex;                      // 拼音搜索索引
ctx.forwardEdges;                        // 链路邻接表
ctx.breed(parentA, parentB);
ctx.findPairs(targetPal, fixedParent?);
ctx.findChains(start, goal, maxSteps?);   // { chains, truncated }
```

单步统一查询见 `resolveUnifiedQuery()`；链路、收藏、筛选详见 [docs/PROJECT.md](docs/PROJECT.md)。

---

## 数据生成流程

脚本：`scripts/generate-data.mjs`  
命令：`npm run generate-data`

```
┌─────────────────────────────────────────────────────────────┐
│  数据源                                                      │
├─────────────────────────────────────────────────────────────┤
│  blaynem/paldex (GitHub)                                     │
│    ├── en/pals.json      → 英文名、devName、图鉴号、属性      │
│    ├── zh-Hans/pals.json → 中文名（旧版/部分）                │
│    └── en/unique_breeds.json → 补充特殊配种                   │
│  paldb.cc/Breeding_Farm    → 1.0 CombiRank、图标 URL（英文）   │
│  paldb.cc/cn/Breeding_Farm → 中文名、CombiRank 对齐           │
│  paldb.cc/cn/{Pal}         → ZukanIndex 编号（按需抓取）       │
│  palworld.caimogu.cc       → 编号回退（如泰拉瑞亚联动 00-1）   │
└─────────────────────────────────────────────────────────────┘
                              ↓
                    generate-data.mjs
                              ↓
                  src/data/breeding-data.json
```

### 合并策略

1. 以 paldex 为基础帕鲁池（按 `devName`）
2. 用 paldb 配种表覆盖 **CombiRank**（1.0 已重做，paldex 旧值不可用）
3. 中文名优先级：**paldb.cn 配种表 > paldex 简中 > 英文名**
4. 编号：paldex 已有则保留；缺失则从 paldb.cn 个体页解析 `ZukanIndex` + `ZukanIndexSuffix`；仍缺失则用踩蘑菇 `00-1` / `123B` 格式回退
5. 特殊配种：paldb 表格 + paldex `unique_breeds.json` 去重合并

### 生成耗时

首次或全量更新约 **1–2 分钟**（需网络，会并发抓取约 162 个 paldb.cn 个体页补编号）。

---

## 前端架构

页面为 **单步查询 / 链路查询** 两个 Tab，右侧收藏夹抽屉。组件与状态详见 [docs/PROJECT.md](docs/PROJECT.md) 第 4、9 节。

---

## 开发与构建

```bash
# 安装依赖
npm install

# 开发服务器（默认 http://localhost:5173）
npm run dev

# Electron 开发
npm run electron:dev

# 重新生成数据（需网络）
npm run generate-data
npm run generate-map-pois

# 生产构建（会先 generate-data）
npm run build

# Electron 桌面打包 → release/win-unpacked/
npm run electron:build

# 预览构建结果
npm run preview

# Lint
npm run lint
```

桌面版详细说明见 **[docs/ELECTRON.md](docs/ELECTRON.md)**。

---

## 功能扩展指南（给 AI / 开发者）

**请先阅读 [docs/PROJECT.md](docs/PROJECT.md)**，其中包含：

- 完整模块地图与数据流
- 单步/链路/收藏/搜索实现细节
- 性能约束与「禁止/慎用」清单
- 按需求快速定位文件表

### 游戏版本更新后

1. 检查 [paldb.cc/Breeding_Farm](https://paldb.cc/Breeding_Farm) 是否更新 CombiRank / 特殊配种表
2. 若 HTML 结构变化，更新 `scripts/generate-data.mjs` 中的正则解析
3. 运行 `npm run generate-data`，检查 `meta.missingZhNames` / `meta.missingIndexNames`
4. 更新 `meta.version` 字符串

### 新增帕鲁字段（如工作适应性、被动）

1. 扩展 `Pal` 接口（`src/types/breeding.ts`）
2. 在 `generate-data.mjs` 从 paldex / paldb 抓取并写入 JSON
3. UI 组件读取新字段展示

### 性能注意

- `findAllPairsForChild` 无固定父母时为 O(n²) 枚举，n ≈ 299，可接受
- 反向查询结果多时可分页或按 CombiRank 和排序
- 数据 JSON 约 330KB gzip 后 ~85KB，可整包 import；若膨胀考虑按模块拆分

---

## 数据来源与许可说明

| 来源 | 用途 |
|------|------|
| [blaynem/paldex](https://github.com/blaynem/paldex) | 帕鲁基础信息、部分特殊配种 |
| [paldb.cc](https://paldb.cc/) | 1.0 CombiRank、图标 CDN、中文名、编号 |
| [palworld.caimogu.cc](https://palworld.caimogu.cc/) | 编号回退（联动帕鲁等） |

本项目为非官方 fan 工具，数据来自公开解包/社区整理，与 Pocketpair 无关联。部署时请遵守各数据源的使用惯例，图标建议继续引用 paldb CDN 而非批量镜像。

---

## 常见问题

**Q: 为什么 `build` 会自动跑 `generate-data`？**  
A: 确保生产包内数据与最新脚本逻辑一致。本地纯 UI 开发可只跑 `npm run dev`（使用已有 JSON）。

**Q: 修改 `breeding-data.json` 手改生效吗？**  
A: 可以临时调试，但下次 `generate-data` 会覆盖。持久修改应改生成脚本。

**Q: 配种结果与游戏不一致？**  
A: 优先检查是否为特殊配种未收录，或 1.0 补丁后 CombiRank 变化。对照 paldb.cc 配种计算器验证。

**Q: `paldbOnlyNames` 是什么？**  
A: 仅出现在 paldb 1.0 配种表、未在 paldex 英文库中匹配到的帕鲁（多为新版本/联动），已通过 paldb.cn 补全中英文名与编号。

---

## 版本记录

| 日期 | 说明 |
|------|------|
| 2026-07-16 | 初始版本：数据管道、配种引擎、中英文编号补全 |
| 2026-07-16 | 统一查询、链路 BFS、拼音搜索、收藏夹、UX 优化；见 docs/PROJECT.md |
