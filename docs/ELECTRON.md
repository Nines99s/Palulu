# Palulu 桌面版（Electron）

Palulu 可打包为 Windows 桌面应用，离线使用配种查询、百科与地图标记；地图瓦片默认在线加载，可选镜像到本地实现完全离线。

---

## 功能概览

| 模块 | 桌面版说明 |
|------|------------|
| 配种查询 | 完全离线（数据与帕鲁图标已打入安装包） |
| 帕鲁百科 | 完全离线 |
| 互动地图 | 标点与筛选离线；**瓦片需联网**（或见下文离线瓦片） |
| 收藏 / 已获取标记 | 保存在本机 `localStorage`，与浏览器版互不共享 |

---

## 环境要求

- **Node.js** 20+（推荐 LTS）
- **Windows 10/11 x64**（当前打包目标）
- 打包过程需访问 npm  registry；首次打包会下载 Electron 运行时（可通过镜像加速）

---

## 开发调试

在项目根目录：

```bash
npm install
npm run electron:dev
```

会先启动 Vite 开发服务器（`http://localhost:5173`），再打开 Electron 窗口。修改前端代码支持热更新。

仅 Web 开发（不启动 Electron）：

```bash
npm run dev
```

---

## 生产打包

### 一键打包

```bash
npm run electron:build
```

该命令依次执行：

1. `generate-data` — 拉取/合并配种数据 → `src/data/breeding-data.json`
2. `generate-map-pois` — 拉取地图标点 → `src/data/map-pois.json`
3. `mirror-icons` — 镜像帕鲁图标 → `public/icons/`
4. `tsc -b` + `vite build` — 编译前端 → `dist/`
5. `electron-builder` — 打包桌面应用

### 输出位置

| 产物 | 路径 | 说明 |
|------|------|------|
| 绿色版目录 | `release/win-unpacked/` | 含 `Palulu.exe`，可直接运行 |
| 便携单文件 | `release/Palulu x.x.x.exe` | portable 目标（版本号随 package.json） |

> Windows 下若 `release/` 被占用，构建脚本会先写入系统临时目录，再用 `robocopy` 同步到 `release/win-unpacked/`（见 `scripts/electron-build.mjs`）。

### 加速 Electron 下载（可选）

构建脚本已默认使用 npmmirror 镜像。也可手动设置：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run electron:build
```

### 跳过在线数据生成（离线构建）

若 JSON 与图标已就绪，仅重新编译与打包：

```bash
npm run mirror-icons
tsc -b
vite build
node scripts/electron-build.mjs
```

---

## 地图离线瓦片（可选）

默认情况下，地图瓦片从 `palworld.gg` 在线加载。若需**完全离线地图**，需先镜像瓦片（约 5461 张 PNG，体积较大）：

```bash
node scripts/mirror-map-tiles.mjs
```

瓦片会保存到 `public/map/`，随 Vite 构建复制到 `dist/map/` 并打入安装包。

在代码中可将 `PalworldMap` 的 `preferLocalTiles` 设为 `true`（当前 Web 版默认在线；打包时可按需开启）。

---

## 数据更新

游戏版本更新后，在项目根目录重新打包即可刷新内置数据：

```bash
npm run generate-data
npm run generate-map-pois
npm run electron:build
```

| 脚本 | 作用 |
|------|------|
| `npm run generate-data` | 配种表、帕鲁信息 |
| `npm run generate-map-pois` | 地图标点（雕像、手记、技能果树、敌人据点等） |
| `npm run mirror-icons` | 帕鲁头像本地镜像 |

---

## 目录说明

```
electron/
├── main.cjs      # 主进程：窗口、加载 dist/index.html、外链用系统浏览器打开
└── preload.cjs   # 预加载（预留桌面 API）

scripts/
└── electron-build.mjs   # Windows 打包与 release 目录同步

release/
├── win-unpacked/        # 解压版应用
└── Palulu *.exe         # portable 便携版（若生成）
```

---

## 常见问题

**Q: 双击 `Palulu.exe` 白屏？**  
检查 `release/win-unpacked/resources/app.asar` 内是否包含 `dist/index.html`。请完整执行 `npm run electron:build`，不要只复制 exe。

**Q: 地图只有底色没有瓦片？**  
需要网络访问 `palworld.gg`；或按上文镜像瓦片并启用本地瓦片。

**Q: 配种结果与游戏不一致？**  
运行 `npm run generate-data` 更新数据后重新打包；对照 [paldb.cc](https://paldb.cc/) 验证。

**Q: 杀毒软件误报？**  
Electron 未签名绿色版可能被启发式拦截，可添加信任或使用自建代码签名证书。

---

## 许可与声明

Palulu 为非官方 fan 工具，与 Pocketpair 无关联。数据来源见根目录 [README.md](../README.md)。
