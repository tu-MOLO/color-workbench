# 配色工作台

Color Workbench — Local-first Color Extraction, Harmony, Accessibility Audit and Delivery

一个完全在浏览器本地运行的配色工作台：从图片或色值提取颜色、生成和谐方案、按 WCAG 2.1 审查对比度与色盲风险并修复，最后导出可直接使用的色板与代码。

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) ![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-6.3-646CFF?logo=vite&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)

---

## 项目简介

- **目标用户**：界面与品牌设计师、前端开发者、插画 / 绘画创作者，以及需要做无障碍配色检查的产品团队。
- **核心场景**：从参考图或单个色值生成语义色板；审查正文与背景的对比度、模拟色盲视角并修复；为图表、渐变与绘画生成可用配色；从内置颜色库取色或做图片换色；导出色卡、代码与设计软件色板。
- **设计原则**：本地优先、零上传、无后端。图片、色板与记录只保存在浏览器内；色彩计算由纯 TypeScript 实现，不依赖外部 API。
- **项目状态**：可运行的本地单页应用，设计、绘画与色彩素材三条工作流均已实现；未提供公开仓库地址与在线演示地址。

应用没有后端服务，也没有 URL 路由：侧栏通过 `activeTab` 在单页内切换工作台、工具与素材库。数据默认写入浏览器 IndexedDB（数据库版本 2）；浏览器不支持或配额不足时降级为内存模式，界面会明确提示数据不会持久保存。

---

## 功能特性

### 设计模式

面向界面、海报与品牌设计，围绕五个语义角色（背景、表面、文字、主色、强调色）组织配色。

| 页面 | 能力 |
|------|------|
| 工作台 | 上传图片提取主色（中位切分 + K-means 聚类，并用 CIEDE2000 合并近似色），或在图面上用吸管取色；基于主色生成多套候选，支持锁定角色、调整色数；实时展示对比度审查、色盲风险与修复建议 |
| 图表试色 | 以当前方案的颜色渲染折线、柱状、饼图；支持 CSV / TSV / JSON 数据源；检测系列色在色盲视角下的可区分性；导出 SVG / PNG / CSV |
| 渐变工坊 | 线性、径向、圆锥渐变，OKLCH 插值；默认映射主色 → 强调色，也可自定义两端颜色；导出 CSS / SVG / PNG |
| 规则配色器 | 在色盘上拖动调整色相与饱和度，按单色、类似、互补、分裂互补、三角、矩形关系实时派生预览，确认后写入当前方案 |
| 收藏夹 | 按名称或 HEX 搜索，按最近、名称、置顶排序；重命名、置顶、批量导出、批量置顶、批量删除；按色值指纹拦截重复收藏 |
| 色彩日历 | 把每天的照片、色组与心情绑定到日期；按月浏览、按标题 / 备注 / HEX / 日期检索，支持删除记录 |
| 设置与数据 | 浅色 / 深色 / 跟随系统主题；查看存储用量；导出与导入本地备份；清空本地数据 |

**审查与修复**：

- 对比度按 WCAG 2.1 计算，正文 AA ≥ 4.5:1、AAA ≥ 7:1，大文本 AA ≥ 3:1；APCA 作为参考值展示，不作为合规结论。
- 提供红色盲、绿色盲、蓝色盲、全色盲及红色弱 / 绿色弱模拟与色盲风险分组提示。
- 修复在 OKLCH 空间搜索明度，以最小化 CIEDE2000 色差为目标，并约束色相漂移；可逐条应用或全部应用，保留修复记录。
- 审查报告可导出为独立 HTML 文件。

**交付与导出**：

- PNG 配色卡片：经典横向、竖向色卡、极简网格、图片拼贴四种排版，可带标题与色值。
- CSS 变量、Tailwind 配置、JSON 三种代码格式。
- 配色收藏与色板可导出为 JSON 备份，并支持合并导入。

### 绘画模式

面向插画与绘画创作，以「颜色清单」为原料，先取色整理，再生成配色。

| 页面 | 能力 |
|------|------|
| 配色 | 从参考图、单个颜色或现有颜色清单生成 3 套候选；可设基准色、配色关系、3–6 色、明度基调（亮调 / 中间调 / 暗调）与风格（柔和 / 均衡 / 鲜明）；支持锁定颜色后换一批；微调提供明度变体与晨 / 昼 / 暮 / 夜时间变体 |
| 取色 | 载入 PNG / JPEG / WebP 参考图（≤ 20MB），支持像素吸管与矩形框选取色；矩形框选会统计主色与占比；也可使用方形色盘取色；取到的颜色先进入「已取颜色」 |
| 颜色清单 | 多份色板切换与新建；颜色支持命名、用途标签、备注、锁定、拖拽排序；可建色组、按色组筛选、批量加入色组；单份色板有建议数量与软上限提示 |
| 添加颜色 | 手动输入、混色台（2–4 色、权重可调，支持 OKLab / sRGB / 颜料近似三种混合模式）、色阶（明度 / 饱和度 / 色相阶梯，端点可锁定） |
| 我的 | 汇总保存的配色与按日期记录的色组、参考图与心情；可将收藏配色带回色板继续细化 |
| 设置与数据 | 与设计模式共用，主题、存储用量、备份导入导出与清空 |

**配色导出**：PNG 卡片、JSON、CSV、ASE（Adobe Swatch Exchange）、ACO（Photoshop 传统色板）、Procreate `.swatches`；ASE / ACO / Procreate 会保留颜色名称。

**布局**：绘画模式提供经典布局与极简布局，极简布局精简侧栏并提供一屏完成看色、换一套与导出的配色页。

### 色彩素材

| 页面 | 能力 |
|------|------|
| 颜色库 | 内置中国色、马卡龙、马克笔、艺术、莫兰迪、复古、霓虹、大地、波普、奶油十类颜色；可搜索颜色名或 HEX，多选后复制 HEX 或加入颜色清单，选中单色可设为主色 |
| 配色库 | 同样覆盖十类风格的整套配色方案；可搜索方案名、色名或 HEX，整套加入颜色清单或复制 HEX |
| 色彩转换 | 用另一张图的配色重绘当前图片，或指定配色库方案与手输 HEX 换色；按明度匹配迁移色度并保留原图层次，全部在本地完成，结果可下载 PNG |

### 数据与隐私

- 图片在取色、换色与导出阶段只使用内存与本地 Blob，不上传服务器；色彩日历中的图片可保存到本地 IndexedDB。应用无埋点、无第三方脚本。
- 持久化使用 IndexedDB（`color-workbench` v2，包含 palettes、favorites、calendar、images、boards、kv 六个对象仓）；界面偏好等少量键使用 localStorage。
- 浏览器拒绝 IndexedDB 或配额不足时自动降级为内存模式，界面显示「内存模式：数据不会持久保存」。
- 清空本地数据不可撤销，操作前会要求确认；建议先导出备份。

---

## 技术栈

| 层 | 选型 |
|------|------|
| 前端框架 | React 18.3 + TypeScript 5.6 |
| 构建工具 | Vite 6.3 + `@vitejs/plugin-react` |
| 状态管理 | React Context 自建 store（`src/store.tsx`），无额外状态库 |
| 页面切换 | `activeTab` 驱动的单页视图，无路由库 |
| 本地存储 | IndexedDB v2 + localStorage；失败时降级内存模式 |
| 色彩计算 | 纯 TypeScript：sRGB / HSL / Lab / OKLab / OKLCH、CIEDE2000、WCAG 2.1 对比度、APCA 参考值、色盲模拟 |
| 导出 | Canvas 2D（PNG）、CSS / Tailwind / JSON、ASE / ACO / Procreate、HTML 审查报告、SVG |
| 样式 | 原生 CSS（按页面拆分的样式文件），无 UI 组件库 |
| 自检 | `esbuild` 打包 `src/lib/selftest.ts` 后在 Node 运行 |

---

## 目录结构

```
配色工作台/
├─ index.html                 # 应用入口，内联 SVG favicon
├─ package.json               # 依赖与脚本
├─ tsconfig.json              # TypeScript 配置（strict）
├─ vite.config.ts             # Vite 配置（base: './'，输出 dist/）
├─ src/
│  ├─ main.tsx                # React 挂载入口
│  ├─ App.tsx                 # 应用外壳与页面切换
│  ├─ store.tsx               # 全局状态、持久化与业务动作
│  ├─ styles.css              # 全局样式
│  ├─ pages/                  # 工作台、配色、取色、颜色清单、方案、素材、设置等页面
│  ├─ components/             # 面板、抽屉、色卡、审查、导出与实验室页面组件
│  └─ lib/                    # 色彩算法、色板模型、存储、导出与自检
│     ├─ color.ts             # 颜色空间转换与色差
│     ├─ harmony.ts           # 和谐配色与语义角色
│     ├─ scheme.ts            # 绘画配色生成与变体
│     ├─ contrast.ts / cvd.ts # 对比度与色盲模拟
│     ├─ fix.ts               # 对比度与色盲修复
│     ├─ extract.ts           # 图片主色提取
│     ├─ storage.ts           # IndexedDB、备份与导入
│     ├─ board-export.ts      # ASE / ACO / Procreate 与色板卡
│     └─ selftest.ts          # Node 端自检用例
└─ dist/                      # 构建产物（npm run build 生成）
```

---

## 快速开始

### 环境要求

- Node.js 18+ 与 npm。
- 支持 IndexedDB、Canvas、`createImageBitmap` 的现代浏览器（Chrome、Edge、Firefox、Safari）。
- 无需后端服务，无需数据库。

### 安装与运行

```bash
# 安装依赖
npm install

# 启动开发服务器（终端会输出本地访问地址，默认 http://localhost:5173）
npm run dev

# 类型检查并构建到 dist/
npm run build

# 本地预览构建产物
npm run preview
```

可选自检（会写入 `tmp/selftest.cjs` 后由 Node 执行，不参与构建）：

```bash
npm run test:core
```

---

## 构建与部署

`npm run build` 会先执行 `tsc --noEmit` 做类型检查，再由 Vite 输出静态文件到 `dist/`。Vite 配置了 `base: './'`，构建产物使用相对路径，可部署在域名根目录或任意子路径。

- 产物为纯静态文件，可放到 Nginx、Apache、对象存储或任意静态托管服务，不需要 Node 运行时。
- 应用不使用 URL 路由，只需托管 `index.html` 与 `assets/`，无需配置 SPA history fallback。
- 所有功能在浏览器本地运行；部署后不产生服务端数据存储。
- 未提供在线演示地址，请以本地 `npm run dev` 或 `npm run preview` 验证。

---

## 许可证

本项目以 [MIT License](LICENSE) 发布，Copyright (c) 2026 Molo。

---

Made with ❤️ by Molo
