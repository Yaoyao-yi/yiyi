# 2026-12-01 · 首个可玩原型
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-01 · 来源 = 用户口头确认「开工」；玩法与技术方向在对话中逐轮确定。
> 台账 = #1（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-01
批起 sha = 0fcc82b3401392dde93230c06edc83c85353c153
（本批在建版本库之前开始，批起状态是空目录、没有快照；上面这个 sha 是仓内最早的提交，作为收口比对的基准。）

### 本批做了什么

从空目录做到能跑的试验场：素材管线、宠物五姿态、占位街景、移动与换态。

### 过程中的判断

- **顺序调整**：原计划先写文档再动代码。实际先做了素材与引擎，因为设计文档要写真实的锚点数值和比例系数，先写等于写两遍。文档在实现验证完成后一次写成。
- **对照图出错一次**：第一版姿态对照图按「缩到同高」排版，把比例信息抹掉了，看不出谁画大了。改成统一比例后才发现 `base` 明显偏小。
- **sleep 判断反复**：先用项圈跨度测出 0.878，判断「蜷缩姿态量不准，暂按 1」；并排渲染后确认它确实被画小了，改回 1.14。

### 遗留

- 没有侧身姿态，左右移动靠镜像。
- 街景是程序画的占位图，真实城市美术未开始。
- 只有猫，狗和鸟未做。

### 收口前复核的处置

复核指出任务态写着「先做兴趣点互动 / completed」，而 `src/` 下没有兴趣点实现、设计档 §八 记的是「未设计」。本批只结需求「四」里的「点地面，宠物走过去」；兴趣点互动是下一批的事，不在本批交付里。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 目标

验证一件事：AI 生成的宠物贴图放进手绘城市后，踩地是否稳、换姿态是否不跳。这一步过了才值得做四座城。

### 交付物

| 文件 | 作用 |
|---|---|
| `tools/build-sprites.mjs` | 白底贴图 → 透明底 PNG + 锚点 + pet.json |
| `tools/build-scene.mjs` | 城市背景图 → 裁水印、裁成 9:16、导出 webp |
| `assets/pets/cat/pet.json` | 五姿态的尺寸、锚点、比例修正 |
| `src/game/pet.js` `src/game/game.js` | 主循环、换态、渲染顺序、命中判定 |
| `src/scene/street.js` | 可行走区几何（路缘夹取、纵深缩放）+ 背景图加载 |
| `index.html` `src/main.js` `tools/serve.mjs` | 入口与本地服务器 |

### 技术决定

- 静态网页 + Canvas 2D，无构建、无框架。
- 逻辑画布 1080×1920，等比缩放。
- 场景两层：底面（永远在宠物后）+ 物件（按脚底 y 排序决定前后）。
- 纵深缩放 `depthScale(y)`，宠物与物件共用。
- 比例修正在数据层（`pet.json` 的 `scale`），不在绘制时硬编码。

### 设计文档

`docs/design/pet-city.md`，含坐标系、素材规范、渲染顺序、验收标准。

### 最近先例

无先例可对齐。本批从空目录起步，仓内没有同类实现、没有前序批次、没有可引用的游戏类设计文档。

### 检索证据

未查阅外部公开来源。`PROJECT-MANIFEST.json` 的 `standards` 为 `null`、`publicRepos` 为空数组，这个项目没有可引用的标准档或外部仓；结论按本仓实测得出，不引外部口径。

### 既有部件三问

| 部件 | 结论 |
|---|---|
| `depthScale` `PROPS` `drawBackdrop` `WALK_AREA` | 不存在（批起目录为空），新建 |
| `pet.json` 与宠物目录约定 | 不存在，新建 |
| `tools/build-sprites.mjs` `tools/serve.mjs` | 不存在，新建 |

搜过：批开始时 `D:\项目\第二个项目` 下只有 `.thincoder/` 与 `assets/`（仅猫的原始出图），没有任何源码。

### 受影响文件（机读清单）

| 档 | 分拆方案 | 行数 |
|---|---|---|
| index.html | — | 23 |
| src/main.js | — | 41 |
| src/game/game.js | — | 169 |
| src/game/pet.js | — | 50 |
| src/scene/street.js | — | 新 |
| tools/build-sprites.mjs | — | 244 |
| tools/build-scene.mjs | — | 新 |
| tools/serve.mjs | — | 46 |
| assets/pets/cat/pet.json | — | 47 |
| test/integration/walk.test.mjs | — | 97 |

分档结论：无档越 500 行档位，无函数越 300 行（最长单函数为 `tools/build-sprites.mjs` 的 `main()`，约 120 行）。第三列取该档在批起快照（`0fcc82b`）上的内容行数；批起快照里没有的两档（`src/scene/street.js`、`tools/build-scene.mjs`）写 `新`。

### 测试增量

新增 `test/RTM.md`「一、v1 主故事：领养后带着宠物在城市里走动」，含 PET 1-1 至 PET 1-13 共 13 条用例，全部落在 `test/integration/walk.test.mjs`。

美术表现类验收（脚底踩线、物件遮挡、纵深缩放、抠图边缘）无法机器判定，不入用例表，判定方法写进设计档「七、验收标准」。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审类型：code · 对象：首个可玩原型（src/main.js、src/game/game.js、src/game/pet.js、src/scene/street.js、tools/build-sprites.mjs、tools/build-scene.mjs、tools/serve.mjs、test/integration/walk.test.mjs、index.html）
另读：docs/design/pet-city.md、docs/requirements/pet-city.md、test/RTM.md、assets/pets/cat/pet.json、批档 §1~§2。
无 AGENTS.md；需求取自 PROJECT-MANIFEST 指向的 docs/requirements 与 docs/design，加 test/RTM.md。
上一轮的「8 条修复」在 §5/§6 没有条目可核，本轮按当前代码状态整体重审。

| # | 严重度 | 状态 | 证据（指针） |
|---|---|---|---|
| 1 | 🟡 须批准前修 | New | game.js `PET_HIT_RADIUS` 注释「点中宠物的判定半径」＋`const dx = x - this.pet.x;`：命中圆以脚底锚点为心，头部在锚点上方，y≳1216 起点脸不触发 happy |
| 2 | 🟡 | New | game.js `const r = this.pet.refPose;`＋pet.json sleep `"w": 748`：余量只按基准姿态算，sleep 半宽超出约 60 像素，画面边角处被裁 |
| 3 | 🟡 | New | serve.mjs `if (!file.startsWith(ROOT)) {`：同前缀兄弟目录可越界，且 `listen(PORT,` 未指定 host |
| 4 | 🔵 | New | serve.mjs `decodeURIComponent(req.url.split('?')[0])`：畸形转义抛 URIError 未被捕获，服务器进程退出 |
| 5 | 🔵 | New | street.js `Math.min(1080, VANISH.x + kRight * (y - VANISH.y))`：画面宽与 main.js 的 `W` 各存一份 |
| 6 | 🟡 | New | 批档 §2 机读清单 `| src/scene/test-street.js | — | 138 |`（该档已不在盘上）＋「含 PET 1-1 至 PET 1-7 共 7 条用例」（实为 10 条） |
| 7 | 🟡 | New | 设计档 §八 `| 走到兴趣点触发互动 | 未设计 |` 与本轮任务态「先做兴趣点互动 / completed」对不上，src 下无对应实现 |

计数：🔴 0 · 🟡 5（其中 1 条须批准前修）· 🔵 2
VERDICT: changes-required

### 轮次 2（评审子代理）

评审类型：code · 轮次 2（复核第 1 轮 7 条 + 查修复引入的新问题）
对象：src/game/game.js、src/scene/street.js、src/main.js、tools/serve.mjs、test/integration/walk.test.mjs（另读 src/game/pet.js、assets/pets/cat/pet.json、index.html、docs/design/pet-city.md、test/RTM.md、批档 §1~§2）

| # | 严重度 | 状态 | 证据（指针） |
|---|---|---|---|
| 1 | 🟡 须批准前修 | Fixed | game.js `hitPet` 改为 `const ny = (y - (this.pet.y - ry)) / ry;`，按 `drawnBox()` 跟姿态与纵深；设计档 4.4 同步写成「以身体中心为心、半个显示尺寸为半轴的椭圆」；RTM/用例新增 PET 1-11（`headY = g.pet.y - g.drawnBox().h * 0.9`） |
| 2 | 🟡 | Fixed | game.js `this._widestHalf = Math.max(`：余量取所有姿态半宽最大值，构造上与 sleep 半宽相等；设计档 5.1「按**最宽姿态**取值」；RTM/用例新增 PET 1-12 |
| 3 | 🟡 | Fixed | serve.mjs `const fromRoot = path.relative(ROOT, file);` 判越界＋点开头段 403＋`.listen(PORT, '127.0.0.1',` |
| 4 | 🔵 | Fixed | serve.mjs decode 包进 try，catch 回 400（注释「别让一个坏请求把整个预览服务器带下去」） |
| 5 | 🔵 | Fixed | street.js `export const SCENE = { w: 1080, h: 1920 };`＋`rightAt` 用 `Math.min(SCENE.w,`＋main.js `const { w: W, h: H } = SCENE;` |
| 6 | 🟡 | Fixed | 批档 §2 机读清单已含 `src/scene/street.js`／`tools/build-scene.mjs`、去掉 test-street.js；「含 PET 1-1 至 PET 1-12 共 12 条用例」 |
| 7 | 🟡 | Accepted | 批档 §1「### 收口前复核的处置」：本批只结需求「四」里的「点地面，宠物走过去」；兴趣点互动是下一批的事，不在本批交付里 |
| 8 | 🔵 | New | game.js `const nx = (x - this.pet.x) / rx;`：椭圆圆心横向仍取脚底锚点，与设计档 4.4「以身体中心为心」差 `(anchorX − w/2) × s`，sleep 处约 31 px（不影响本轮通过） |
| 9 | 🔵 | New | 批档 §2 第 3 列写 `| src/main.js | — | 41 |` 等实测值，占位口径是「该档在批起快照上的内容行数」（本批起目录为空应写 `新`）；三行 `<§2 模板占位：…>` 未清 |
| 10 | 🔵 | New | serve.mjs `fs.readFile(file, (err, buf) => {`：护栏只包 decode，路径含 NUL 时 readFile 的同步抛错仍在 try 外（Node 行为，仓内无档可验，标 unverified） |

计数：🔴 0（未决 0）· 🟡 0 未决（原 5 条：4 Fixed / 1 Accepted）· 🔵 3 新增
VERDICT: pass

## §4 用户批准（主 agent）

- 2026-12-01：用户回「做」，同意先收口本批（补 §5 实施记录、跑第二轮独立评审、记批准、关档），再开兴趣点互动。
- 批准范围 = 本批交付：点地面宠物走过去、AI 街景接入、素材管线、命中判定与横向余量修正。
- 收口前两轮独立评审：轮次 1 `changes-required`（7 条，含 1 条须批准前修），轮次 2 `pass`（7 条全部处置，新增 3 条 🔵，均已在本笔落地）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 交付物

| 文件 | 作用 |
|---|---|
| `tools/build-sprites.mjs` | 白底贴图 → 透明底 PNG + 锚点 + pet.json（读回既有 `scale`，不覆盖手工校准） |
| `tools/build-scene.mjs` | 城市背景图 → 裁水印、裁成 9:16、导出 webp |
| `src/scene/street.js` | 可行走区几何（路缘夹取、纵深缩放、`walkPolygon`）+ 背景图加载 |
| `src/game/pet.js` | 按 `pet.json` 把姿态画在脚底锚点上，朝左镜像 |
| `src/game/game.js` | 主循环、换态、计时、命中判定、渲染顺序、调试叠层 |
| `src/main.js` | 入口：canvas 适配、加载素材、DOM 事件翻成逻辑坐标、加载失败停屏报错 |
| `index.html` `tools/serve.mjs` | 页面与本地静态服务器 |
| `test/integration/walk.test.mjs` `test/RTM.md` | PET 1-1 至 PET 1-13 |

### 关键实现决定

- 几何放纯函数模块（无顶层副作用），Node 用例直接 import；图片不进模块级变量，`loadStreetScene(url)` 只负责加载并返回。
- 可行走区跟着路缘走：消失点加两条路缘线夹出梯形，路缘出画面之后那一侧贴 0 和画面右缘变矩形。整体是凸多边形，区内两点直线不越界，所以走动过程不逐帧夹取——只在点击落点夹一次，再收一圈最宽姿态的半个身宽。
- 纵深缩放与路宽成正比：最近处 1.0、最远处 0.38，替代原先给占位图配的固定倍数。
- 素材管线读回既有 `pet.json` 的 `scale`/`id`/`name`/`reference`，重跑不会把手工校准的比例修正重置成 1。
- 命中判定是以身体中心为心的椭圆，跟随当前姿态、纵深缩放、朝左镜像与走路律动。

### 与设计的偏离

§2 计划里场景分「底面 + 物件（按脚底 y 排序）」两层。实际只做一层背景图：树、路灯画在图里，宠物永远绘制在其上层，走到树后不会被挡住。已写进设计档 §5.4 作为已知限制。

### 验证

- `node --check` 全部源文件通过；`node --test test/integration/walk.test.mjs` 13/13。
- 变异验证（改坏 → 用例转红 → 恢复 → 复绿）：可行走区改回矩形、命中圆心改回脚底锚点、横向余量改回基准姿态宽度，分别被 PET 1-8、PET 1-13、PET 1-12 抓住。
- 素材管线重跑后四个 `scale` 原样保留。
- 本地服务器：`/%00` 在修复前让整机停摆（`ECONNRESET` 之后全部 `ECONNREFUSED`），修复后回 400 且继续服务；路径穿越与点开头的文件均 403。
- 浏览器实测：猫站在街上有落地感、远近缩放与路宽一致、最左最右睡下不被画布裁掉；点头部与点身体左缘都命中。

## §6 验证与收口（父代理）

### 收口记录

本批交付一条可玩主线：猫走在 AI 生成的手绘街道上，远近缩放与路宽一致，停下坐睡、点中变开心。

- 代码落点：`src/game/game.js`（主循环、换态、命中判定、渲染顺序）、`src/scene/street.js`（可行走区几何 + 背景加载）、`src/main.js`（入口与加载失败停屏）、`tools/build-sprites.mjs` 与 `tools/build-scene.mjs`（两条素材管线）。
- 验证线：`node --check` 全部源文件通过；`node --test test/integration/walk.test.mjs` 13/13；变异验证三处（可行走区改回矩形、命中圆心改回脚底锚点、横向余量改回基准姿态宽度）各自被 PET 1-8、PET 1-13、PET 1-12 抓住。
- 素材：街景 `assets/scenes/street-01.webp`（1080×1920，两处水印已裁掉），猫五姿态与 `pet.json` 在 `assets/pets/cat/`。
- 已知限制：背景只有一层，宠物永远画在树、路灯之上（设计档 §5.4）。
- 本批新债：无。
- 未纳入本批：兴趣点互动（下一批，台账另记）；四座城、狗与鸟、领养、交通工具、心情、分享图仍只在需求「四」里占位，未设计。
