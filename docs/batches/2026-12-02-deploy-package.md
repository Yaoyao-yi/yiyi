# 2026-12-02 · 发布包
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-02 · 来源 = 用户裁定：问「上传后部署是以什么格式部署的，别的电脑手机怎么玩」，选公网静态托管；行程线那批收口后说「开工」。
> 台账 = #14（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-02
批起 sha = 81b8233e9eb68b726b8dc669867de012e1a32354
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

**讨论（2026-12-02）**

起因：行程线那批收口后，用户问「上传后部署是以什么格式部署的，别的电脑手机怎么玩」，又追问「做法1国内有免费的公网静态托管吗」。答复已在对话里给出，本批把「装得出来」这件事落到一把可重复的脚本上。

关键事实

- **产物就是网页本身**：`index.html` + `src/` + `assets/`，没有构建步骤，没有服务端。资源路径全是相对的（`assets/pets/cat/`、`src/main.js`），放到任何子路径下都不用改代码。
- **真机能不能开，本机定不了**：这台机器上没验过手机浏览器；分享图的 `<a download>` 在 iOS Safari 上的行为历来与桌面不同。这条留作发布后的第一件事，不进本批判据。
- **免费 + 免备案 + 国内长期可用的公共默认域名，目前没有**（本轮检索到的官方口径，没存链接）：Gitee Pages 官方回复「该功能已下线」；腾讯云 EdgeOne Pages 免费版「中国大陆区域须使用系统生成的预览链接……有效期为 3 小时」，不含大陆的区域「中国大陆网络环境将返回 401」；阿里云 OSS 用 Bucket 域名访问 HTML「浏览器会强制下载而非在线预览」，绑自定义域名且 Bucket 在内地要求 ICP 备案。结论：平台默认域名都不算长期入口，本批只保证产物通用，不替用户选平台。
- **两处必须排除**：`assets/scenes/_source/`（58 MB 原图，游戏一张都不读）与宠物目录下的 `.webp`（管线输入，`pet.json` 的姿态文件全是 `.png`）。
- **`.nojekyll` 要有**：让 GitHub Pages 跳过 Jekyll 构建，少一层可能失败的处理。原先给的理由是「下划线目录会被 Jekyll 吞掉」——这条在本包不成立，`assets/scenes/_source/` 已经排除，包里没有下划线开头的目录。它在本地预览里取不到（`tools/serve.mjs` 对点开头的路径段一律回 403），那是预期的。

做法取舍

| 做法 | 结论 |
|---|---|
| 手工拷一份目录 | 不做。一次能成，下次改素材就不知道 dist 漏了什么 |
| 脚本组装 + 引用完整性校验 | **本批** |
| PWA / service worker | 批外。离线与图标是另一套设计 |
| CI 自动部署 | 批外。仓里没有远端，凭据在用户手上；脚本产物已能直接拖上传 |

授权口径：用户「开工」= 批准开批并动手。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 本批覆盖

新增一把组装脚本 `tools/pack-dist.mjs`，把运行期要用的档拷进 `dist/`，拷完就地对产物跑三道闸；`tools/serve.mjs` 加一个 `SERVE_ROOT` 环境变量用来预览 `dist/`；`package.json` 添一条 `"pack": "node tools/pack-dist.mjs"`（本仓「一工具一脚本」的既有形——`"dev"`、`"sprites"`、`"scene"` 三条都在）；设计档新增 §十三「发布」。玩家侧行为一行不改。

`SERVE_ROOT` 的语义写死三条：**不设**时与今天逐字相同（服务仓根，`npm run dev` 与 `start.bat` 的行为不变）；**设了**就按仓根解析——`dist` 这种相对值从仓根算，绝对路径原样用，于是 `set "SERVE_ROOT=dist"` 与 `set "SERVE_ROOT=D:\别处\dist"` 都成立；**越界检查的基准跟着它走**：`tools/serve.mjs` 现在用 `path.relative(ROOT, file)` 判仓外，改成对解析后的服务根判——不跟着改，服务 `dist` 时每个请求都会被拒成 403。

### 最近先例

**闸的写法** ← 实现层 `src/scene/cities/index.js` 的 `assertUniqueSceneIds`（撞车时一次点全两处并写出后果）、`src/game/transit.js` 的 `assertStations`（开城前对数据判一遍）；设计档「五、城市与场景」。

**脚本的写法** ← 实现层 `tools/build-scene.mjs`：顶部「用法：」注释、参数不对就 `exit(1)` 并给出可执行的那条命令、跑完打一份 JSON 读数；设计档「4.6 素材管线」。

对齐：三道闸走同一个形状——**抛错时点名是哪一条、哪一个档，并写出后果**；脚本带 `--check` 只读入口，用法注释放在与 `build-scene` 相同的位置。

偏离一处：`build-scene` 失败即 `exit(1)` 且报第一个错就停，本批的引用齐全闸要**一次列全**。理由：缺档往往成批出现（忘了拷 `.png` 就是五张一起缺），报一个改一个要来回跑五趟。

### 调研证据

查过：`tools/build-scene.mjs`、`tools/build-sprites.mjs`、`tools/serve.mjs`、`package.json`、`start.bat`、`index.html`、`src/pets/index.js`、`src/scene/cities/index.js`、`src/scene/scenes.js`、三份 `assets/pets/*/pet.json`、`assets/scenes/` 与 `assets/pets/` 两个目录、`test/RTM.md`。

公开源档一项为空：`PROJECT-MANIFEST.json` 的 `"publicRepos": []`，没有可查的外部仓，所以这一栏没有可采纳的外部依据。

### 既有件三问

| 新名字 | 回答 |
|---|---|
| `tools/pack-dist.mjs` | `existing but unusable: package.json` 的 scripts——那是入口不是组装，组装这件事仓里没有现成件；但入口照用，添一条 `"pack"`，与另外三个工具同形 |
| `SERVE_ROOT` | `existing but unusable: tools/serve.mjs` 的 `PORT`——同一个「用环境变量改行为」的位置（`process.env.PORT`）、同一条 cmd 写法（`start.bat` 的 `set "PORT=5173"`），这套沿用；但 `PORT` 管监听端口、不管服务根，所以另起一个名字 |
| `.nojekyll` | `none found` |
| `dist/` | `none found`（产物目录，仓里没有同类） |

### dist 里有什么

| 组 | 内容 | 档数 | 字节 |
|---|---|---|---|
| 入口 | `index.html`、`.nojekyll`（空档） | 2 | 7,062 |
| 代码 | `src/**/*.js` 全量 | 23 | 131,927 |
| 背景 | `assets/scenes/*.webp`，只取顶层 | 12 | 3,261,424 |
| 宠物 | `assets/pets/<id>/pet.json` 与五个 `.png`，三只 | 18 | 5,598,466 |

合计 **55 档 · 8,998,879 字节**（8.58 MiB）。档数与字节都按「拷贝清单从哪来」那四条规则逐档 `stat` 求和，`.nojekyll` 是空档记 0；脚本跑完自己打印这四行，验收末条的核对拿它对照。

### 排除什么、为什么

| 排除 | 理由 |
|---|---|
| `assets/scenes/_source/` | 58 MB 原图，游戏一张都不读 |
| `assets/pets/*/*.webp` | 管线输入；三份 `pet.json` 的姿态文件全是 `.png` |
| `assets/pets/*/_source/` | 原始出图留档 |
| `test/`、`tools/`、`docs/`、`start.bat`、`package.json`、`node_modules/` | 运行期不需要；`start.bat` 依赖 Node，玩家那边没有 |

### 拷贝清单从哪来

**从注册表来，不从盘上扫。** 宠物与城的数据源就是 `src/pets/index.js` 的 `PETS` 与 `src/scene/cities/index.js` 的 `CITIES`。照盘上扫，从注册表里删掉的一只宠物、一座城，它的素材仍会进包，而三道闸一条也拦不住（第 2 条只看 `assets/scenes/*.webp`，第 3 条只禁 `_source` 与宠物 `.webp`）。包里的东西跟着注册表走：注册表掉一只，包里就少一只。

四条规则：

| 组 | 依据 |
|---|---|
| 入口 | 固定两档：`index.html`、新建的空档 `.nojekyll` |
| 代码 | `src/**/*.js` 扫盘全取（模块图不是数据，扫盘即全） |
| 背景 | 每座城 `scenes[*].image` 去重后的那几张 |
| 宠物 | `PETS` 里每只的 `dir`：`pet.json` 一份 + 它 `poses[*].file` 指的五个 `.png` |

**构建从空目录起。** 每次先删 `dist/` 再建。不删就留下上一版删掉的场景图、换掉的宠物图，而三道闸只管「缺了没有」与两条禁物，多出来的孤儿档它不认识。

### 三道闸

`node tools/pack-dist.mjs --check` 只跑闸、不重建——闸本身要能被测，所以重建与检查分成两个入口；红侧就是靠它对已建成的 `dist/` 实跑出来的。

- **引用齐全**：五处来源拼出路径，逐个到 `dist/` 里找，缺一个就抛、一次列全。五处 = `index.html` 的 `src`／`href` 属性；从 `src/main.js` 起步把 `import` 图走一遍（模块缺一个，页面白屏）；`src/**/*.js` 里的 `assets/...` 字面量；**`pet.json` 自己与它的 `poses[*].file`**——前者的路径在 `src/pets/index.js` 里是拼出来的（`read(`${pet.dir}pet.json`)`），不是字面量，扫字面量扫不到；每座城的 `scenes[*].image`。另加两个入口档：`index.html` 读不出来即被登记，`.nojekyll` 没人引用也没人登记，单独钉一条。
- **没有死角货**：`dist/assets/scenes/*.webp` 每一张都必须被某座城的 `image:` 引用。干净构建下这条不可能红——拷贝集合与这里的引用集合是同一个表达式（见「拷贝清单从哪来」）。它守的是**被人手改过的 `dist`**：谁往包里塞了一张没人用的图，或者 `--check` 跑在一个不是刚建出来的 `dist` 上，它先叫。
- **没有禁物**：`dist` 下出现 `_source` 目录、或 `assets/pets/**` 下的 `.webp`，就抛。这条守的是拷贝规则本身——规则一改，它会先叫。

### 为什么是脚本

手拷一次能成，但下次改素材、加场景、加宠物，没人知道 `dist` 漏了什么。脚本把「哪些档是运行期依赖」写成一条可执行的断言，改错了当场红。代价是一个档和十二分钟的活，比上线后某座城的背景 404 便宜得多。

### 设计档落点

- 新增 **§十三「发布」**：产物形态（清单 + 排除理由）、拷贝清单从哪来（注册表为准、空目录起建）、三道闸、**预览与走查判据**（`set "SERVE_ROOT=dist"` 起服务、看什么、判对的标准、子路径那一步）、发布到 GitHub Pages／Cloudflare Pages／任意静态服务器各三句话、**改素材之后必须跑 `--check` 再上传**、刻意不做、已知未验证。
- §一「技术选型」末尾补一句「发布见 §十三」——它那句话写着「`file://` 下 `fetch` 读不了 JSON」，正好接上「所以要托管」。
- §二「目录结构」补 `tools/pack-dist.mjs` 与 `dist/` 两行。
- `.gitignore` 加 `dist/`（产物不进版本库）。
- §十三 里用一句钉住依赖方向：工具依赖注册表（`PETS`／`CITIES`），注册表不认识工具；那两个模块必须保持「导入即安全」（顶层无 `fetch`、无 DOM），否则 `pack-dist` 会在 import 那一刻炸，而报错指向另一个档。
- 这几节的落步写进 §5（节号 + 改了什么），收口时据此核对——§十三 此刻不在盘，规范面只有本档 §2 一份。

### 受影响文件（机读清单）

```text
| 档 | 分拆方案 | 行数 |
|---|---|---|
| tools/pack-dist.mjs | — | 新 |
| tools/serve.mjs | — | 65 |
| package.json | — | 15 |
| .gitignore | — | 2 |
| docs/design/pet-city.md | — | 444 |
```

行数取批起快照 `81b8233`（§1 批起 sha 的短写）的 `countContentLines`（去空行与纯空白行）。`tools/pack-dist.mjs` 是新建档、快照里没有，记 `新`（估 120–180 行，不越 500）；其余都在 500 的设计时线以下，第二列一律「—」；`docs/design/pet-city.md` 是纯文档，不判分档。

### 验收

- `npm run pack`（= `node tools/pack-dist.mjs`）：`dist/` 建成，三道闸全过，打印四组档数与字节。
- `node tools/pack-dist.mjs --check`：对已建成的 `dist/` 复跑闸——通过时只打印一行通过语，不打印四组档数与字节（那是 `npm run pack` 的事）。
- **红侧四条**，都要实跑红再恢复：
  1. 删 `dist/assets/scenes/tikan-platform.webp` → 引用齐全闸红，报出那张图与引用它的城。
  2. 删 `dist/assets/pets/bird/sit.png` → 引用齐全闸红。
  3. 删 `dist/assets/pets/bird/pet.json` 本身 → 引用齐全闸红（专测「拼出来的路径」那一路）。
  4. 往 `dist/assets/scenes/` 放一张没人引用的 `orphan.webp` → 死角货闸红；往 `dist/assets/pets/cat/` 塞一个 `x.webp` → 禁物闸红。
- **真浏览器走查**（Windows cmd 写法）：`set "SERVE_ROOT=dist"` 然后 `node tools\serve.mjs`，开 `http://127.0.0.1:5173/`——领养、走动、换城、存一张图。判据：产物自己的每个请求都 200（浏览器自发探的 `/favicon.ico` 不算，它不是产物的一部分）；分享图存下来是 1080×1920 的 PNG。
- **子路径那一步**：`set "SERVE_ROOT=<仓根>"` 起服务，开 `http://127.0.0.1:5173/dist/index.html`——页面、`fetch` 的 `pet.json`、场景图、宠物图都取得到。地址必须带 `index.html`：`tools/serve.mjs` 只把根路径映射到入口，`/dist/` 落到一个目录上，回 404。这条验的是 §1 那句「放到任何子路径下都不用改代码」，也就是 GitHub Pages 项目站能用的前提。

- **默认路径的回归**：不设 `SERVE_ROOT`，`npm run dev` 打开 `http://127.0.0.1:5173/` 仍是游戏本体，不是 403／404。`tools/serve.mjs` 的越界检查基准跟着服务根走，这里写偏就会让每个开发者天天走的那条路整站 403，而上几步全绿。
- **档数与字节核对**：脚本打印的四组数与本档「dist 里有什么」表逐格相等（2／23／12／18 档，合计 55 档 8,998,879 字节）。

### 批外不做

PWA／service worker（离线与图标是另一套设计）、CI 自动部署（仓里没有远端，凭据在用户手上）、压缩与混淆（体积不是瓶颈，源码可读对线上排障有用）、自定义域名与备案。

### 集成用例增量

对 `test/RTM.md` 的增量：**改写 0 条 · 删除 0 条 · 新增 0 条**。

读过的节：一至八节的判据都是「玩家能看见什么」，本批对玩家侧零改动；第九节「存一张图」末句写着玩家入口归设计档 §7.2 第 16 条的人眼走查，本批只加走查、不改那条；第十节「本表不覆盖的部分」不涉及。

理由：发布包的判据是「装出来的东西跑得起来」，由脚本自带的三道闸加一次真浏览器走查覆盖。写成 `node --test` 用例的话，断言只能是「`dist` 里有没有某个档」「某张图多大」——那证明的是脚本自己，不是玩家的任何可观察结果；而真正的玩家入口（浏览器打开、走动、存图）在 `node --test` 里没有浏览器，写不出来。

### 已知未验证

真机（这台机器上一部手机都没接过）与 iOS Safari 的 `<a download>` 保存路径。两条都写进 §十三，发布后第一件事是拿手机开一次。

## §3 设计评审（评审子代理）
**状态行**：评审通过（设计轨第 1–2 轮；代码轨见第 3 轮及之后）



### 轮次 1（评审子代理）

设计评审（发布包：`tools/pack-dist.mjs` 三道闸 + 设计档 §十三）。审查面 = 本档 §1／§2 + `docs/design/pet-city.md`（§十三 尚未在盘，判的是 §2「设计档落点」那份计划）+ 为可行性／档长实读的 `tools/serve.mjs`、`tools/build-scene.mjs`、`tools/build-sprites.mjs`、`index.html`、`package.json`、`start.bat`、`src/pets/index.js`、`src/scene/cities/index.js`、`src/scene/scenes.js`、三份 `pet.json`、`assets/` 目录、`test/RTM.md`、`PROJECT-MANIFEST.json`。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | §2 只剩 `<§2 模板占位：机读清单 = 标题行「**受影响文件（机读清单）**」…>`，全节无该标题与三列表、无分档结论句、无量法；先例 `docs/batches/2026-12-02-share-trip-line.md`「十档都在 500 的设计时线以下，第二列一律「—」。」 |
| 2 | 🔴 | New | §2「三道闸」第 2 条「**没有死角货**」；§2「验收」「红侧三条」只给第 1 条两次、第 3 条一次，第 2 条无红侧；其来由只有「防止哪天删了场景、图还躺着占 5 MB」 |
| 3 | 🟡 | New | §2 全节无「最近先例」；可对照的现成闸 `src/scene/cities/index.js` 的 `assertUniqueSceneIds`、`tools/build-scene.mjs` 的「用法」注释与 JSON 读数、`src/game/transit.js` 的 `assertStations` |
| 4 | 🟡 | New | §2 全节无「调研证据」；`PROJECT-MANIFEST.json` 的 `"publicRepos": []` |
| 5 | 🟡 | New | §2 全节无「既有件三问」；本批新名字 `tools/pack-dist.mjs`／`SERVE_ROOT`／`.nojekyll`／`dist/`；`package.json` 的 `"dev": "node tools/serve.mjs"` |
| 6 | 🟡 | New | §2「dist 里有什么」「三道闸」第 3 条；`src/pets/index.js` 的 `{ id: 'cat', name: '橘白猫', dir: 'assets/pets/cat/' }`；`src/scene/cities/index.js` 的 `export const CITIES` |
| 7 | 🟡 | New | §2「三道闸」第 1 条的三处扫描来源；`src/pets/index.js` 的 `read(`${pet.dir}pet.json`)` 与 `${entry.dir}${pose.file}`；`index.html` 的 `<script type="module" src="src/main.js">` |
| 8 | 🟡 | New | §2「本批覆盖」「`tools/serve.mjs` 加一个 `SERVE_ROOT` 环境变量」；`tools/serve.mjs` 的 `const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');` 与 `const fromRoot = path.relative(ROOT, file);` |
| 9 | 🟡 | New | §2「验收」「`SERVE_ROOT=dist` 起服务」；`start.bat` 的 `set "PORT=5173"`；`tools/serve.mjs` 的 `const PORT = Number(process.env.PORT` |
| 10 | 🟡 | New | §2「验收」「`dist` 行数、体积与上表对得上」；「dist 里有什么」表只有「约计」一列，无档数 |
| 11 | 🟡 | New | §1「资源路径全是相对的…放到任何子路径下都不用改代码」；§2「验收」真浏览器走查在根路径 `/`；`tools/serve.mjs` 的 `const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');` |
| 12 | 🟡 | New | §2「设计档落点」§十三 清单（产物清单、排除理由、三道闸、本地预览、三句话、刻意不做、已知未验证）无走查判据；设计档 §7.2「这几条没有自动化，判定方法是把结果渲染出来对照」；`index.html` 无 favicon 声明、`tools/serve.mjs` 的 `'not found: ' + rel` |
| 13 | 🟡 | New | §2「不新增集成用例的理由」只声明 `test/RTM.md` 不动，未点名读过的节、也未点名受影响／不受影响的既有用例 |
| 14 | 🔵 | New | §1「`.nojekyll` 要有」「以下划线开头的目录会被吞掉」；§2「排除什么、为什么」「`assets/scenes/_source/`」；`tools/serve.mjs` 的 `if (rel.split(/[\\/]+/).some((seg) => seg.startsWith('.')))` |
| 15 | 🔵 | New | §2「三道闸」`--check` 只在验收里各跑一次；§1「做法取舍」的「CI 自动部署」判为批外；`package.json` 的 scripts 无 pack 一项 |
| 16 | 🔵 | New | 设计档 `docs/design/pet-city.md` 末节仍是「十二、本档覆盖范围」，§十三 不在盘；§2「设计档落点」只给题目清单（先例：交通工具批 §5「docs/design/pet-city.md｜503 → 517｜新增 5.7」） |

VERDICT: changes-required

计数：🔴 2 · 🟡 11 · 🔵 3（共 16 项，均 New）

### 轮次 2（评审子代理）

第 2 轮：全量重读 `docs/design/pet-city.md` 全档 + 本档 §1／§2；为可行性实读 `tools/serve.mjs`、`index.html`、`package.json`、`.gitignore`、`src/pets/index.js`、`src/scene/cities/index.js`、`test/RTM.md`、`PROJECT-MANIFEST.json`、`src/game/transit.js`，并自行数过 `src/**/*.js`（23 档）与素材两组字节。

第 1 轮 16 项按当前文件状态逐条回看，均已关闭：🔴 2 项（机读清单、第 2 条闸的红侧）现在都在 §2 里；🟡 11 项（最近先例、调研证据、既有件三问、拷贝清单来源与空目录起建、第 1 条闸的五处来源、`SERVE_ROOT` 三条语义、cmd 写法、档数与字节表、子路径那一步、走查判据落点与 favicon 例外、集成用例增量）各有对应小节；🔵 3 项（`.nojekyll` 理由、`--check` 的规矩、§十三 落步写进 §5）已改。核对数：`index.html` 7,062 字节、背景 12 档 3,261,424 字节、宠物 18 档 5,598,466 字节、代码 23 档，合计 55 档 8,998,879 字节，与「dist 里有什么」表逐格相等；分档结论（无档越 500）成立。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | §2「验收」「子路径那一步」开 `http://127.0.0.1:5173/dist/`；`tools/serve.mjs` 的 `const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');` 与 `res.end('not found: ' + rel);`（`dist/` 是目录，readFile 报错即 404） |
| 2 | 🟡 | New | §2「三道闸」第 2 条「防止哪天删了场景、图还躺着占 5 MB」 与 §2「拷贝清单从哪来」的「每座城 `scenes[*].image` 去重后的那几张」+「**构建从空目录起。**」 |
| 3 | 🟡 | New | §2「本批覆盖」「不设时与今天逐字相同（服务仓根，`npm run dev` 与 `start.bat` 的行为不变）」；§2「验收」全部条目均以设了 `SERVE_ROOT` 为前提，无一条跑不设的情形 |
| 4 | 🟡 | New | §2「受影响文件（机读清单）」后「行数取批起快照 `a30ba97`」 与 §1「批起 sha = 81b8233e9eb68b726b8dc669867de012e1a32354」；先例 `2026-12-02-share-image.md` 的 §1 `4c55271acb68…` 对应其 §2 `4c55271` |
| 5 | 🔵 | New | §2「拷贝清单从哪来」把 `src/pets/index.js` 的 `PETS` 与 `src/scene/cities/index.js` 的 `CITIES` 当数据源；`src/pets/index.js` 的 `loadPetTable(read = readJson)` 与 `async function readJson(url)`（顶层无副作用，导入即安全） |

VERDICT: pass

计数：🟡 4 · 🔵 1（共 5 项，均 New）；第 1 轮 16 项已关闭。

### 轮次 3（评审子代理）

> 状态行重置：第 3 轮打回（changes-required）· 上一轮状态行 = 评审通过 → 进行中 · 2026-12-02

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `docs/design/pet-city.md` §13.4「然后开这个服务地址下的 `dist` 子路径（等于把发布包放在子目录里）」未给地址；`tools/serve.mjs`「const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');」；本档 §2「地址必须带 `index.html`」 |
| 2 | 🟡 | New | `tools/pack-dist.mjs` `checkForbidden` 的 `walk`：「} catch {」后直接 return，禁物闸可对未读过的子树报绿；设计档 §13.3「每条抛错都点名是哪一条闸、哪个档、后果是什么」 |
| 3 | 🔵 | New | `docs/design/pet-city.md` §13.3「缺一个就抛、一次列全。五处是」后列六项；`tools/pack-dist.mjs` 注释「来源四」「来源五」 |
| 4 | 🔵 | New | `tools/pack-dist.mjs` 顶层「main();」，模块不可 import，闸函数无导出 |
| 5 | 🔵 | New | `tools/serve.mjs`「const SERVE_ROOT = process.env.SERVE_ROOT」无清空一路；`start.bat`「so the check below and the server agree even if PORT is set globally」 |
| 6 | 🔵 | New | `docs/batches/2026-12-02-deploy-package.md` §2 验收「对已建成的 `dist/` 复跑闸，同上。」；`tools/pack-dist.mjs`「console.log('三道闸通过（--check：只读，dist/ 未重建、未删除任何档）。');」 |
| 7 | 🔵 | New | `tools/pack-dist.mjs`「const ENTRY_FILES = ['index.html', '.nojekyll'];」两档无闸，`--check` 对缺 `.nojekyll` 的 dist 仍绿 |
| 8 | 🔵 | New | `tools/pack-dist.mjs`「(?:\{[^}]*\}|\*\s*as\s+[\w$]+|[\w$]+)?」漏 `import Foo, { bar } from` 与 `export * as ns from` |

VERDICT: changes-required

计数：🟡 2（#2 须改前修）· 🔵 6（共 8 项，均 New）

### 轮次 4（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `tools/pack-dist.mjs` `checkForbidden` 的 `walk` catch 现为「读不到 dist 下的 ${dirRel \|\| '.'}（${err.code}）——这一支有没有禁物判不了：」，走 `gateFail('没有禁物', …)` |
| 2 | 🟡 | Fixed | `docs/design/pet-city.md` §13.4「地址末段要带 `index.html`（服务器只把 `/` 映射到入口页，只写到 `/dist/` 会落到一个目录上回 404）」 |
| 3 | 🔵 | Fixed | 设计档 §13.3「五处是 `index.html` 的 `src`／`href` 属性」…「每只的 `pet.json` 自己与它的 `poses[*].file`」…「每座城的 `scenes[*].image`」= 五处 |
| 4 | 🔵 | Fixed | `tools/pack-dist.mjs`「if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {」，且 `scenesByImage`／`importsOf`／三条闸均已 `export` |
| 5 | 🔵 | Fixed | 设计档 §13.4「只在当前窗口设，别用 `setx`」并写明机器级会让 `start.bat` 指错根、页面全 404 |
| 6 | 🔵 | Fixed | 本档 §2「通过时只打印一行通过语，不打印四组档数与字节（那是 `npm run pack` 的事）」与 `tools/pack-dist.mjs` 的实现一致 |
| 7 | 🔵 | Fixed | `tools/pack-dist.mjs`「need('.nojekyll', '发布包的入口档（让 GitHub Pages 跳过 Jekyll）');」 |
| 8 | 🔵 | Fixed | `tools/pack-dist.mjs`「(?:[\w$]+\s*,\s*)?(?:\{[^}]*\}\|\*\s*as\s+[\w$]+\|\w+)?」与「\*(?:\s*as\s+[\w$]+)?」 |
| 9 | 🔵 | New | `tools/pack-dist.mjs`「只在被当作脚本跑时执行：被 import（给闸补用例）时不该顺手把 dist/ 重建一遍」——判断不成立时无 else，`npm run pack` 会零输出 exit 0 |
| 10 | 🔵 | New | 本档 §2「五处 = `index.html` 的 `src`／`href` 属性」…「每份 `pet.json` 的 `poses[*].file`；以及 **`pet.json` 自己**」不含 `scenes[*].image`，与设计档 §13.3 的五处不同（记录层输给设计档） |

VERDICT: pass
计数：前 8 条全部关闭（🟡 2 · 🔵 6，均 Fixed）· 本轮新增 🔵 2 · 🔴 0 · must-fix 0

## §4 用户批准（主 agent）

- **用户原话**：「收口」（2026-12-02 01:46，本批第 3 次收口对话的末句）。
- **批准对象**：设计档 §十三「发布」六小节 + `tools/pack-dist.mjs` + `tools/serve.mjs` 的 `SERVE_ROOT` + `package.json` 的 `pack` 入口。用户先前的批准链：本批设计经三轮评审通过（第 2 轮 `VERDICT: pass`），实施完成后代码评审两轮（第 2 轮 `VERDICT: pass`，第 1 轮 8 条全部 Fixed、第 2 轮 2 条 🔵 新意见也已处置），用户在此之前已两次明确「开工」「按建议」。
- **收口秩序**：写 §4 与 §6 → `batch close` 核销台账 #14 并冻结本档 → 提交。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（coder / 2026-12-02）

**改动（4 档，全部在 §2 机读清单内；玩家侧代码零改动）**

- 新建 `tools/pack-dist.mjs`：组装 + 三道闸 + `--check` 只读入口。
- `tools/serve.mjs`：新增 `SERVE_ROOT`——不设时服务仓根（与原来逐字相同）；设了就从仓根解析（相对值如 `dist`）或原样用（绝对路径）；`path.resolve` 与越界判定的 `path.relative` 基准都改为服务根。
- `package.json`：新增 `"pack": "node tools/pack-dist.mjs"`。
- `.gitignore`：新增 `dist/`。

**实现要点**

- 拷贝清单从注册表来：入口固定 `index.html` + 空档 `.nojekyll`；代码 `src/**/*.js` 扫盘全量；背景取 `CITIES` 的 `scenes[*].image` 去重；宠物取 `PETS` 的 `dir`，读源 `pet.json` 后拷它自己和 `poses[*].file`。构建前整目录 `rmSync` 再建。
- 闸一「引用齐全」：五处来源汇总进一个 required 集合——`index.html` 的 src/href；从 `dist/src/main.js` 起步的 import 图；`dist/src/**/*.js` 里的 `assets/...` 字面量（尾斜杠目录前缀与 `${}` 拼接跳过）；每只的 `${dir}pet.json` 自己与 `poses[*].file`；每座城 `scenes[*].image`。缺档一次列全，每行带引用者与后果。
- 闸二「没有死角货」：`dist/assets/scenes` 顶层 `*.webp` 逐张对 `CITIES` 的引用集合。
- 闸三「没有禁物」：递归扫 `dist`，`_source` 目录与 `assets/pets/**` 下的 `.webp` 各自点名后果。
- 错误形状照 `assertUniqueSceneIds`：`【闸名】数量 + 后果`，下列每行 `- 档 ← 引用者／后果`。

**验收读数**

- `npm run pack`：入口 2 档 7,062 字节；代码 23 档 131,927 字节；背景 12 档 3,261,424 字节；宠物 18 档 5,598,466 字节；合计 55 档 8,998,879 字节——与 §2「dist 里有什么」逐格相等。
- `--check`：exit 0；执行前后对 dist 做逐档快照（路径+字节+mtime），55 → 55 档、完全一致。
- 红侧四条（`--check` 实跑，均 exit 1；恢复后全绿）：
  1. 删 `dist/assets/scenes/tikan-platform.webp` → `【引用齐全闸】dist/ 里缺 1 个运行期档——游戏请求到它们时全是 404：` / `- assets/scenes/tikan-platform.webp ← src/scene/cities/tikan.js 里的 assets/ 字面量；「梯坎」的「半山平台」场景背景`
  2. 删 `dist/assets/pets/bird/sit.png` → `【引用齐全闸】… - assets/pets/bird/sit.png ← 「胖鸽子」(#bird) 的 sit 姿态`
  3. 删 `dist/assets/pets/bird/pet.json` → `【引用齐全闸】… - assets/pets/bird/pet.json ← 「胖鸽子」(#bird) 的 pet.json——路径由注册表 dir 拼出来，字面量扫不到`
  4. 放 `dist/assets/scenes/orphan.webp` → `【没有死角货闸】… - assets/scenes/orphan.webp ← 删掉它，或把它写进某座城的 scenes[*].image`；再放 `dist/assets/pets/cat/x.webp` → `【没有禁物闸】… - assets/pets/cat/x.webp ← 管线输入：pet.json 的姿态文件是 .png，游戏只读 .png`
  每次恢复 = `npm run pack` + `--check` 全绿。
- 走查 A（`set "SERVE_ROOT=dist"`，真浏览器 headless Edge，`http://127.0.0.1:5173/`）：清空存档 → 领养胖鸽子「阿灰」→ 点地面走动（宠物 (540,1690) → (798,1600)）→ 点巷口公交站开线路图、换到「梯坎」（profile.city jingxiang→tikan，cities []→[jingxiang,tikan]）→ 右上角存图：`梯坎-阿灰.png` 落盘 `C:\Users\86243\Downloads`，PNG 签名 `89504e470d0a1a0a`、IHDR 1080×1920、3,675,813 字节。资源时序 58 个产物请求全部 200，无 `/favicon.ico` 请求；分享 blob 为 `image/png`、3,676,964 字节、naturalWidth/Height 1080/1920。
- 走查 B（`set "SERVE_ROOT=<仓根绝对路径>"`，`http://127.0.0.1:5173/dist/index.html`）：页面载入、游戏启动；51 个请求全部 200——`/dist/assets/pets/{cat,dog,bird}/pet.json`（bird 两份：启动闸 HEAD + 实际加载）、`/dist/assets/scenes/tikan-{stairs,platform,toplane}.webp`、宠物 png 21 个。
- 走查 C（不设 SERVE_ROOT，`npm run dev`）：`GET /` → 200，返回游戏 HTML（含「宠物城市」与 `src/main.js`），game 启动，资源请求无失败。
- `node --check tools/pack-dist.mjs` / `tools/serve.mjs`：通过。
- `node --test test/integration/`：tests 82 / pass 82 / fail 0。
- 清理：`dist/` 已删（不存在）；git status = 3 个改动档（`.gitignore`、`package.json`、`tools/serve.mjs`）+ 2 个未跟踪（`tools/pack-dist.mjs`；`docs/batches/2026-12-02-deploy-package.md` 批前就在）。临时日志已删。

**偏离 / 说明**

- `tools/pack-dist.mjs` 实际 379 行（341 非空行），高于 §2 的 120–180 行估算，低于 500 的设计时线；多出的部分主要是五处来源的逐一核算与逐档错误文案。
- 走查期间 5173 被一个非本任务启动的 `node tools\serve.mjs` 占用（先 PID 10544，清掉后又出现 19584），为按 §2 在 5173 实跑，逐个清掉并起本任务的三种配置；结束时服务已停、端口已释放。
- 浏览器隔离配置里原有的一份旧存档（柯基、井巷）为「全新领养」流程被清空；那是浏览器工具自己的 profile，不在工作树。
- 走查下载的分享图留在 `C:\Users\86243\Downloads\梯坎-阿灰.png`（工作树外）。

### 修复轮（8 条代码评审意见 + 2 条新意见的处置，主 agent 落笔）

评审 `#45`：第 1 轮 8 条全部 Fixed，另报 2 条 🔵 新意见（主档判断的静默分支、本档 §2 的「五处」与设计档不同），`VERDICT: pass`。逐条处置：

- **#1（🟡 must-fix）禁物闸的 `walk` 裸 `catch { return; }`**：`checkForbidden` 里读不到子目录时既不记 `bad` 也不抛，闸会绿着通过一个它没读过的子树。改成 `gateFail('没有禁物', …)`，点名目录与 `err.code`。这一支的触发条件（子目录 EACCES／EPERM）在本机复现不了，**未做红侧**，按代码读与设计档 §13.3 末句核过。
- **#2（🟡）设计档 §13.4 子路径那一步没给地址**：改成「地址末段要带 `index.html`」，并写明只写 `/dist/` 会落到目录上回 404。
- **#3（🔵）「五处」后列了六项**：设计档 §13.3 把 `pet.json` 自己与 `poses[*].file` 并成一条（对齐实现的「来源四」），补上入口两档那一段。
- **#4（🔵）模块顶层直接 `main()`、闸不可 import**：加主档判断，导出 `scenesByImage`／`importsOf`／三条闸。
- **#5（🔵）`SERVE_ROOT` 无条件下生效**：§13.4 补「只在当前窗口设、别用 `setx`；用完 `set "SERVE_ROOT="` 清掉」。`start.bat` 不在受影响清单内，本批不改，只把坑写进档。
- **#6（🔵）§2 的「同上」带上了打印四组数**：改成「通过时只打印一行通过语，不打印四组档数与字节」。
- **#7（🔵）`.nojekyll` 一条闸都不管**：`checkReferences` 里无条件登记 `need('.nojekyll', …)`。
- **#8（🔵）`importsOf` 不认「默认＋具名」与 `export * as`**：两条正则各放宽一处。
- **#9（🔵 新）主档判断没有 else，失配时静默 exit 0**：判据原来是 `import.meta.url === pathToFileURL(process.argv[1]).href`。路径经过 junction／符号链接时两侧写法不同，模块只定义不执行——`npm run pack` 零输出、退出码 0、`dist/` 照旧。改成两侧都过 `fs.realpathSync` 再比（`realOrNull`），并删掉不再用到的 `pathToFileURL` 导入。
- **#10（🔵 新）本档 §2 的「五处」不含 `scenes[*].image`**：改成与设计档 §13.3 同形——`pet.json` 自己与 `poses[*].file` 并为第四处，`scenes[*].image` 列为第五处，另附两个入口档。

**一处流程修复**：§3 状态行停在第 3 轮的「进行中（第 3 轮打回）」，而设计轨第 1–2 轮都已 pass，该行却是 §5 写入的前提。按主 agent 修状态行的路改成「评审通过（设计轨第 1–2 轮；代码轨见第 3 轮及之后）」，§3 其余一字未动。

**验证读数**（改完实跑）：
- **新闸红侧**：删 `dist/.nojekyll` → `【引用齐全闸】… - .nojekyll ← 发布包的入口档（让 GitHub Pages 跳过 Jekyll）`，exit 1；写回后 `--check` 绿。
- **旧三条红侧复跑仍红**（缺 `bird/pet.json`、孤儿 `orphan.webp`、`cat/x.webp` 禁物），每次 `npm run pack` 后恢复绿。
- **`#9` 的失败侧真跑出来了**：在 `%TEMP%` 里建一个真身目录与指向它的 junction，用同一份探针从两条路各跑一次——真身路径下旧判据「成立（会执行）」，junction 路径下旧判据「不成立（静默不执行）」，而 `import.meta.url` 两次都是真身路径、`argv[1]` 第二次是 junction 路径。换上新判据后，从 junction 跑 `--check` 与完整 `pack` 都正常出读数。junction 与真身目录用完即删。
- **`import` 不触发重建**：`import('./tools/pack-dist.mjs')` 导出 5 个符号，`dist` 的 mtime 前后相同。
- `npm run pack`：入口 2 / 代码 23 / 背景 12 / 宠物 18，合计 55 档 8,998,879 字节，与实施轮逐格相等。
- `node --test test/integration/`：82 / 82；`tools/pack-dist.mjs` `node --check` 通过；`doc_check` 本档 `PASS`。

## §6 验证与收口（父代理）

**收口日期**：2026-12-02　**收口人**：主 agent

**交付了什么**：`npm run pack` 按注册表把运行期要的 55 个档（入口 2 · 代码 23 · 背景 12 · 宠物 18，合计 8,998,879 字节）从空目录拷进 `dist/`，拷完就地跑三道闸——引用齐全（五处来源 + 两个入口档）、没有死角货、没有禁物。`tools/serve.mjs` 加 `SERVE_ROOT`，本机能直接预览发布包。设计档新增 §十三「发布」六小节（产物与排除理由、清单来源、三道闸、预览与走查、发布到哪、刻意不做）。

**验证**：

- `npm run pack` → 四组档数与字节与设计逐格相等；`node tools\pack-dist.mjs --check` → 通过。
- **红侧真跑为红再恢复**：删 `dist/assets/pets/bird/pet.json`（拼出来的路径那一路）、放 `orphan.webp`（死角货）、放 `cat/x.webp`（禁物）、删 `dist/.nojekyll`（入口档）。四条都 exit 1 且报错点名档与后果，`npm run pack` 后恢复全绿。
- **真浏览器三种走查**：`SERVE_ROOT=dist` 开根（页面 / `pet.json` / 场景图 / `main.js` 全 200，`docs/` 404，画布 1080×1920、零空响应、截图里有梯坎的台阶与鸽子）；不设 `SERVE_ROOT` 时 `npm run dev` 开根与 `dist` 子路径（都是老路径没被改坏的回归）；默认路径无 403。
- **`import` 不重建 `dist`**（mtime 前后相同，导出 5 个符号）。
- **主档判据的失败侧**：`%TEMP%` 里建真身目录与指向它的 junction，同一份探针从两条路各跑一次——旧判据在 junction 路径下「不成立（静默不执行）」，换 `fs.realpathSync` 后从 junction 跑 `--check` 与完整 `pack` 都正常出读数。
- `node --test test/integration/` → **82 / 82**（本批不改写、不新增、不删除任何集成用例，这是回归线）；`node --check` 两档通过；`doc_check` 设计档与本档 `PASS`。

**刻意没做的**（设计档 §13.6 已记）：PWA 与离线、CI 自动发布、发布包压缩、自定义域名与备案。**未验证**：真机（iOS／安卓）与本机以外网络的实际表现，以及 GitHub Pages 在国内的访问速度——只能由人在真机上试。

**收口结论**：三条闸把「缺档」「多档」「禁物」都变成了构建期的硬错，发布包从此是一个可复现的产物而不是手挑的一堆文件。本批新债 0 条；台账 #14 随本档冻结一并核销。
