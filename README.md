# Palulu

幻兽帕鲁（Palworld）**1.0 正式版**配种查询、帕鲁百科与互动地图工具。纯前端应用，支持浏览器访问与 Windows 桌面版。

> 本项目为非官方 fan 工具，与 Pocketpair 无任何关联。游戏数据来自社区公开整理，仅供参考，请以游戏内表现为准。

---

## 功能

| 模块 | 说明 |
|------|------|
| **配种查询** | 单步 `A + B = C`（正向 / 反向合一）、多代配种链路、拼音与编号搜索、方案收藏 |
| **帕鲁百科** | 被动词条、主动技能、工作适性图鉴，以及配种机制速查 |
| **互动地图** | 帕鲁戈斯岛地图；雕像、手记、技能果树、敌人据点等标点筛选与已获取标记 |
| **桌面版** | Electron 打包，配种与百科可离线使用（地图瓦片默认在线加载） |

**数据规模（随版本更新可能变化）：**

- 可配种帕鲁：299
- 地图标点：490（雕像 360 · 手记 55 · 技能果树 31 · 敌人据点 44）

---

## 快速开始

### 环境要求

- Node.js 20+（推荐 LTS）
- npm

### Web 版

```bash
npm install
npm run dev       # 开发：http://localhost:5173
npm run build     # 构建：输出到 dist/
npm run preview   # 预览构建结果
```

### 桌面版（Windows x64）

```bash
npm install
npm run electron:dev      # 开发：Vite + Electron 窗口
npm run electron:build    # 打包：release/win-unpacked/Palulu.exe
```

桌面版打包会重新生成数据并镜像帕鲁图标，首次构建需联网，耗时较久。

---

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动 Web 开发服务器 |
| `npm run build` | 生产构建（会先执行 `generate-data`） |
| `npm run electron:dev` | Electron 开发模式 |
| `npm run electron:build` | 打包 Windows 桌面应用 |
| `npm run generate-data` | 重新拉取并合并配种数据 |
| `npm run generate-map-pois` | 重新生成地图标点数据 |
| `npm run lint` | 代码检查（oxlint） |

收藏夹与地图「已获取」标记保存在浏览器 / 本机 `localStorage`，不同环境之间不互通。

---

## 技术栈

React 19 · Vite 8 · TypeScript · 原生 CSS · pinyin-pro

无后端服务；配种与链路计算均在浏览器端完成。数据以静态 JSON 形式随项目分发，构建时可通过脚本更新。

---

## 目录概览

```
Palulu/
├── src/                 # 前端源码
│   ├── components/      # UI 组件
│   ├── lib/             # 配种引擎、搜索、收藏等逻辑
│   └── data/            # 配种、地图、百科等静态数据
├── public/              # 静态资源（含帕鲁图标）
├── scripts/             # 数据生成与打包脚本
├── electron/            # Electron 主进程
└── dist/                # Web 构建输出（git 忽略）
```

---

## 数据来源

| 来源 | 用途 |
|------|------|
| [paldb.cc](https://paldb.cc/) | 配种 CombiRank、特殊组合、中文名、图标等 |
| [blaynem/paldex](https://github.com/blaynem/paldex) | 帕鲁基础信息、部分特殊配种 |
| [palworld.caimogu.cc](https://palworld.caimogu.cc/) | 部分编号与资料回退 |
| [palworld.gg](https://palworld.gg/) | 互动地图瓦片（在线加载） |

请遵守各数据源的使用惯例。帕鲁名称、图标等版权归原权利方所有。

---

## 常见问题

**配种结果与游戏不一致？**  
优先对照 [paldb.cc 配种计算器](https://paldb.cc/cn/Breeding_Farm) 验证；可能是特殊配种未收录，或游戏版本更新后数据尚未同步。

**为什么 `npm run build` 会跑数据生成？**  
为保证构建产物中的数据与生成脚本一致。仅改 UI 时，直接 `npm run dev` 即可，会使用仓库内已有 JSON。

**地图离线能用吗？**  
标点数据已内置；地图瓦片默认从 palworld.gg 在线加载。桌面版配种与百科模块可完全离线。

---

## 许可证

本项目源码以 [MIT License](./LICENSE) 发布。

游戏相关素材与数据不属于本项目，其权利归 Pocketpair 及 respective 数据提供者所有。

---

## 作者

Nines99
