# 2026-12-02 · 分享图
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-02 · 来源 = 用户裁定：需求九条里最后一条「生成一张可分享的图」，三选一选中「晒宠物」——宠物 + 城市名 + 名字，画布合成的图，可保存。
> 台账 = #12（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-02
批起 sha = 4c55271acb68c93be3327eacd866808bb0623b73
<§1 模板占位：本批条目 / 关键判据 / 授权口径>
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

机读清单第三列 = 该档在批起快照上的内容行数（去空行与纯空白行）；越设计时线的档在第二列写处置，越收口线的写正向形方案，都不越写 —。

### 本批覆盖

需求「四、玩法范围（第一版）」第 9 条：生成一张可分享的图。用户裁定用途为「晒宠物」——宠物 + 城市名 + 名字，画布合成的图，可保存。

批外不做：分享到社交平台（没有后端也没有 SDK）、动图、自定义版式。

### 设计档落点

- 新增 §十一「存一张图」，原「十一、本档覆盖范围」顺延为「十二」。
- 需求档「四、玩法范围（第一版）」末段「生成分享图尚未设计」那句改成「九条都已设计」；同句里的「十一、本档覆盖范围」跟着改成「十二」。
- 设计档 §二 目录表加 `src/share/index.js`；§7.1 命令表加 `share.test.mjs`；§7.2 人眼验收加一条。
- 设计档覆盖范围表第 9 条改成「已设计，见第十一节」。

### 机制设计

**入口与生成方式**：游戏里右上角「重新领养」下方加一个「存一张图」按钮，进游戏才显示。点了用一块 1080×1920 的离屏 canvas 在客户端合成，不进服务端。场景图与精灵都同源，画布不会被污染，`toBlob` 拿得到 PNG。

**画幅**：与场景图同尺寸（1080×1920，`SCENE` 那一份），背景 `drawImage` 原样铺满——不缩放不裁切，场景照片本身就是这个尺寸。

**图层顺序**：场景图 → 底部渐变遮罩 → 影子 → 宠物 → 文字。遮罩从 y=1150 透明渐变到 1920 的 `rgba(8,12,16,0.86)`，照片再亮文字也读得出来。

**宠物**：脚底锚点固定 (540, 1520)，画幅是地面 `baseScale`（`sizeMul` 归 1）的 1.6 倍（`SHARE_PET_SCALE`）——猫约 624 像素高，占屏高约三分之一。姿态用**此刻的姿态**（睡着就是睡着），朝向照旧；`back` 也不改，那是它正在走路的样子。

**分享图的入参**：`composeShare(ctx, { sceneImage, petImage, pose, poseKey, refH, facing, baseScale, name, cityName, mood })`，`ctx` 可以是替身。`poseKey` 是姿态名（`pet.pose`）——`pose` 那份数据里不带自己的键，而「背视图不翻」要看它。`pose` 是 `pet.data.poses[姿态]` 那份（带 `anchorX`／`anchorY`／`w`／`h`／`scale`），`baseScale` 是 `drawBaseScaleOf(pet, 1)`——`sizeMul` 归 1，按地面尺寸画，不随它此刻站在哪（见设计档 11.1）；`refH` 是基准姿态的高度（`pet.refPose.h`），只给影子用——影子乘在地面高度上，不跟姿态走（与游戏同一条）。不传 `Pet`：它照 `this.x`/`this.y` 画，为导出改坐标等于让存图挪动游戏状态。落点 (540, 1520)，按 `pet.js` 同一式子 `s = baseScale * SHARE_PET_SCALE * pose.scale`、`drawImage(petImage, -pose.anchorX * s, -pose.anchorY * s, pose.w * s, pose.h * s)`，`facing < 0` 且姿态不是 `back` 时先 `scale(-1, 1)`。

**唯一画幅公式**：`(BASE_HEIGHT / pet.refPose.h) * sizeMul * pet.data.size` 现在写在两处——`Game.draw` 里那次 `pet.draw` 与 `drawnBox()`。本批从 `game.js` 导出 `drawBaseScaleOf(pet, sizeMul)` 与影子系数 `SHADOW_RX`／`SHADOW_RY`；改用它的是三处：`Game.draw` 里的 `pet.draw`、`drawnBox()`、影子椭圆（影子用 `SHADOW_RX`／`RY`）。分享图用同一份。

**文字**（左起 96，右界 984）：

| 行 | 内容 | 字号 | 色 |
|---|---|---|---|
| 名字 | 存档里的名字（最多 8 字） | `600 84px` | `#f4f8fc` |
| 城市与心情 | `井巷 · 心情 82` | `400 40px` | `#b9c7d6` |
| 一句话 | 按心情三档选一句 | `400 40px` | `#e8eef6` |

**一句话的口吻**：沿用 §9.3——第一人称、8–20 字：

| 心情 | 句子 |
|---|---|
| ≥ 80 | `{城}的风刚好，我哪儿都不想去。` |
| 50–79 | `在{城}慢慢走，走累了就坐一会儿。` |
| < 50 | `这会儿有点闷，陪我走两步吧。` |

**不写「今天」**：存档没有按天分桶的数据，`walked` 与 `visits` 都是累计值。写「今天走了多少」等于编一个不存在的读数；句子只说此刻（心情）与所在地。

**保存**：合成后 `toBlob('image/png')` → 面板给出预览与「保存图片」（`<a download="井巷-团子.png">`）。文件名 `<城名>-<名字>.png`，名字里能当路径的字符（`/ \ : * ? " < > |`）换成 `-`，否则浏览器会截断或忽略下载名。

**失败要看得见**：缺场景图或缺宠物直接抛，不画半张。这两条在产品里到不了（启动期 `loadCityScenes` 已把场景图加载完，失败就进报错面板；分享入口又只在进城后出现），留的是模块边界断言——`composeShare` 是纯函数，任何调用方都可能传进来缺一块的东西。`toBlob` 编码失败给 null 时用 `window.alert('这张图没生成出来，再点一次试试；还不行就换个浏览器。')`，与「重新领养」清档失败同一种做法。

**存不住进度那句不进本批**：`#store-note` 确实在领养卡里，但画布左上角 HUD 已经在画同一句——`_persist()` 写失败置 `storeOk` 假，`drawHud` 就多画一行。本批不加悬浮提示。

### 最近先例与调研证据

最近先例 = `src/game/render.js` 里 `drawHearts`／`drawBubble` 这类函数（设计档「六、渲染顺序」记的就是这套层序；该档由 `a610cda`「拆 game.js 700 → 487 行」引入）：吃一个 ctx 与世界状态，画完就走，不碰 DOM、不读全局。分享图照这个形状写（`composeShare(ctx, 数据)`），才能用替身 ctx 断言。偏离：它们画的是游戏的每帧，分享图画的是离屏静态帧，所以入口不放 draw 循环里，由玩家的点击触发一次。

调研证据：查了 `src/game/*.js`、`src/scene/scenes.js`、`src/pets/index.js` 与 `index.html`——仓内没有 canvas 导出的先例（本批第一次），也没有服务端可用；同源资源不污染画布是浏览器规则，不是本仓的约定。`index.publicRepos` 为空，没有可查的公开源档。

### 现成件三问

| 名字 | 在哪 · 原名照抄 · 谁 |
|---|---|
| `#share` 按钮 | `existing: index.html` 的 `#readopt`——同一套固定右上角胶囊（`right: 12px; top: 12px`），照抄它的样式与 `hidden` 切换，只是往下挪一行 |
| 预览面板 `#share-panel` | `existing but unusable: index.html` 的 `#route`——同一类底部面板（`position: fixed; bottom: 0` 加一句 lead 加关闭键），但它的壳只装按钮；本批复用同一套外观与「点画面收起」的做法，另起一个 id，不改造 `#route` |
| `<a download>` 保存链接 | `none found`——仓内没有导出/下载的先例 |
| `composeShare` | `existing: src/game/render.js` 的 `drawHearts`／`drawBubble` 形状（吃一个世界状态、从里面取 ctx，画完就走） |
| `SHARE_PET_SCALE` | `none found`——常量命名照 `BASE_HEIGHT`／`STATION_HIT` 的样式写 |
| `drawBaseScaleOf` · `SHADOW_RX` · `SHADOW_RY` | `existing: src/game/game.js` 里内联的两处画幅串与影子椭圆的 `0.24`／`0.07`，本批提出来共用 |
| `src/share/index.js` | `none found`——新目录，照 `src/pets/index.js` 的单一职责写 |

### 集成用例增量

从 `test/RTM.md` 在「本表不覆盖的部分」之前插入「九、存一张图」，原第九节顺延为第十节，行按现表五列写：

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| SHARE 1 | 分享模块 × 心情值（三档文案） | 同一只宠物、不同心情，图下那句跟着换；心情正好 80 与正好 79 落在不同档；越界值（负数、超过 100）被夹到某一档，不是空白 | 需求「四」第 9 条（生成一张可分享的图） | test/integration/share.test.mjs |
| SHARE 2 | 分享模块 × 名字与城名（安全文件名） | 名字写成 `a/b`、城名是「井巷」时，文件名是 `井巷-a-b.png`，不是带路径的一段 | 需求「四」第 9 条 | test/integration/share.test.mjs |
| SHARE 3 | 分享模块 × 游戏状态（场景图、宠物姿态与朝向、体型系数） | 画序是背景、遮罩、影子、宠物、文字；宠物脚底落在 (540, 1520)，影子在同一处；`baseScale` 按地面尺寸给，鸽子的落地高度因此是猫的 0.55 倍而不是齐头 | 需求「四」第 9 条 | test/integration/share.test.mjs |
| SHARE 4 | 分享模块的入参校验 | 传空场景图或缺宠物时抛错并点名，拿不到半张图 | 需求「四」第 9 条 | test/integration/share.test.mjs |
| SHARE 5 | 分享模块 × 存档（名字、城、心情） | 图上画出的文字里能找到这只宠物的名字、这座城的名字与心情读数 | 需求「四」第 9 条 | test/integration/share.test.mjs |

玩家入口只有一个：进游戏 → 点右上角「存一张图」→ 面板预览 → 点「保存图片」，这层由 §7.2 的人眼走查覆盖。五条用例的执行入口都是直接调 `composeShare` 喂替身 `ctx`——游戏逻辑不认识 DOM，`node --test` 里没有页面可点（见设计档第三节）；SHARE 4 只是喂的入参缺一块，执行入口与其余四条相同。

本批不改写、不删除任何既有用例：`TRANSIT`、`PET` 与其余各节原样留着。

### 受影响文件（机读清单）

```text
| 档 | 分拆方案 | 行数 |
|---|---|---|
| src/share/index.js | — | 新 |
| src/game/game.js | — | 424 |
| src/main.js | — | 247 |
| index.html | — | 120 |
| test/integration/share.test.mjs | — | 新 |
| test/RTM.md | — | 109 |
```

行数取批起快照 `4c55271` 的 `countContentLines`（去空行与纯空白行）。六档都在 500 的设计时线以下，第二列一律「—」。

### 验收对照

| 需求 | 玩家能看到什么 | 用例 |
|---|---|---|
| 生成一张可分享的图 | 点「存一张图」，面板里出现一张竖图：背景是此刻的街，中间是它，下面写着名字、城市、心情和一句话 | SHARE 3、SHARE 5 |
| 图能带走 | 点「保存图片」，得到一张 PNG，双击能打开 | SHARE 2（文件名）＋人眼 |
| 图里是这只宠物 | 换了宠物或换了城，图里的名字与城名跟着换 | SHARE 1、SHARE 5 |
| 名字里有斜杠也存得下 | 名字写成 `a/b`，存下来是 `井巷-a-b.png`，在下载目录里找得到 | SHARE 2 |
| 心情卡在分档线上 | 心情 80 与 79 说的是两句不同的话，不会一样也不会都不出来 | SHARE 1 |
| 缺图时给的是报错，不是半张图 | 构造上到不了，只有用例造得出；跑 SHARE 4 时它必须抛 | SHARE 4 |

实施轮跑 `node --test test/integration/share.test.mjs`；全量与 RTM 第九节的核对留给收口行，不在实施轮重跑。

### 关键决策

- **客户端合成，不做服务端**：没有后端，也不该为一张图加一个；同源资源让 `toBlob` 可行。
- **1.6 倍**：游戏里宠物占屏高约两成，那是为了在街上不喧宾夺主；分享图的读者只看它，所以放大到三分之一。
- **此刻的姿态**：分享图是「它现在这样」，不是摆拍。代价是可能拍到背影，接受。
- **不写「今天」**：见上，没有按天的数据就不声称按天的事。
- **画幅公式只留一份**：分享图与游戏若各算一套，`size` 这类系数一改就会有张图悄悄错。
- **不加悬浮提示**：`#store-note` 虽然在领养卡里，但 HUD 已经挂着同一句（`_persist()` → `storeOk` → `drawHud`）。再做一个只是同一件事说两遍，还白拖两个档进本批。

### 上抛项

无。姿态拍成背影、品牌水印都不加，这两条写进设计档，评审若要改，都是一行的事。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

### 评审轮次（设计评审 · 设计档 §十一 + 批档 §2）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | 设计档 §11.5「卡一藏…就再也看不到」vs §9.2「HUD 下方应出现这一行」；`drawHud` 的 `if (!storeOk)`、`_persist`、`startGame` 注释「画布左上角会一直挂着提示」 |
| 2 | 🔴 | New | §2「验收对照」点名的 SHARE 1 / 2 / 3 / 5 在 `test/RTM.md` 无对应行（RTM 末节 = 「本表不覆盖的部分」） |
| 3 | 🔴 | New | 设计档 §11.4「缺场景图或缺宠物直接抛」；`loadCityScenes` 启动期即加载、失败走 `fail()` |
| 4 | 🟡 | New | §2「验收对照」三行（正例 ×3，无错误/边界，无实施轮命令） |
| 5 | 🟡 | New | §2 无现成件三问小节；`#route` 注释「线路图：从底部弹出一排城。不做全屏遮罩」 |
| 6 | 🟡 | New | §2「最近先例 = `src/game/render.js` 里 `drawHearts`／`drawBubble` 这类函数」（缺设计档小节与先例批次） |
| 7 | 🟡 | New | 设计档 §11.1／§11.2 未定 `composeShare` 入参与宠物落点方式；`Pet.draw` 走 `ctx.translate(this.x, this.y + this.bobY)` |
| 8 | 🟡 | New | §2「需求档第 35 行…」（行号做锚） |
| 9 | 🟡 | New | §2 首三段「§2 模板占位：…」与状态行「设计完成」并存 |
| 10 | 🔵 | New | 设计档 §11.2「原来写在两处」/「游戏内三处调用改用它」 |
| 11 | 🔵 | New | 设计档 §11.1 层表无天气层 |

计数：🔴 3 · 🟡 6 · 🔵 2（共 11）

VERDICT: changes-required

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | 设计档 §11.5「运行期的「存不住」不走这条路…本批不加悬浮提示」；`drawHud` 的 `if (!storeOk)` 与 `_persist`；§2「存不住进度那句不进本批」 |
| 2 | 🔴 | Fixed | §2「### 集成用例增量」从「现有九节（末节是「本表不覆盖的部分」）」起算，SHARE 1–5 逐条有评估对象／可观察结果／服务需求／用例档；「本批不改写、不删除任何既有用例」 |
| 3 | 🔴 | Accepted | 设计档 §11.4「这两条在产品里到不了…留的是模块边界的断言」＋`window.alert('这张图没生成出来…')` 文案；用例 SHARE 4 承接 |
| 4 | 🟡 | Fixed | §2「验收对照」六行（含斜杠文件名、心情 80 与 79、缺图抛错）＋「实施轮跑 `node --test test/integration/share.test.mjs`」 |
| 5 | 🟡 | Fixed | §2「### 现成件三问」七行；`index.html` 的 `#readopt` 为 `right: 12px; top: 12px`、`#route` 为 `bottom: 0` 均已核对 |
| 6 | 🟡 | Fixed | §2「最近先例 = …（设计档「六、渲染顺序」…该档由 `a610cda`「拆 game.js 700 → 487 行」引入）」；`a610cda` 本轮无法核（无 git 访问），标记 unverified |
| 7 | 🟡 | Fixed | 设计档 §11.1「**`composeShare` 吃什么**」与「不传 `Pet` 实例」两段已定契约与落点方式 |
| 8 | 🟡 | Fixed | §2「需求档「四、玩法范围（第一版）」末段「生成分享图尚未设计」那句改成「九条都已设计」」——改按小节与原句定位 |
| 9 | 🟡 | Fixed | §2 三段「§2 模板占位：…」已删，只留一行「机读清单第三列 = …」 |
| 10 | 🔵 | Fixed | 设计档 §11.2 已换成三行表，逐行点名 `Game.draw` 的 `pet.draw`、`drawnBox()`、影子椭圆 |
| 11 | 🔵 | Fixed | 设计档 §11.1「**不带天气叠加**：…本版不做。」 |
| 12 | 🔴 | New | 设计档 §11.1「`composeShare(ctx, { sceneImage, petImage, poseScale, facing, baseScale, name, cityName, mood })`」与其下「`drawImage(petImage, -anchorX*s, -anchorY*s, w*s, h*s)`」；`assets/pets/cat/pet.json` base 的 `anchorX` 325 / `anchorY` 758 无法由图推出；用例 SHARE 3「宠物脚底落在 (540, 1520)」 |
| 13 | 🟡 | New | 设计档 §11.1「画幅是游戏 `baseScale` 的 1.6 倍…放大到约三分之一」；§5.5「每个落脚点自带一个 `scale`（0.55–0.75）」；`jump.js` 的 `game.sizeMul = j.from.s + (j.to.s - j.from.s) * e;` |
| 14 | 🟡 | New | §2「上抛项」的「品牌水印都不加，这两条写进设计档」对比设计档 §11.6「不做分享到社交平台…不做动图、不做自定义版式。」——水印一条在 §11 无对应句 |
| 15 | 🔵 | New | §2「五条都从同一个入口进…SHARE 4 例外」对比设计档 §3「这样写测试不需要浏览器。」 |

本轮新增 4 条（🔴 1 · 🟡 2 · 🔵 1）；上一轮 11 条中 10 条已修、1 条按理由接受。计数：🔴 1 · 🟡 2 · 🔵 1 未决。

VERDICT: changes-required

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 12 | 🔴 | Fixed | 设计档 §11.1「`pose` 是 `pet.data.poses[姿态]` 那份，带 `anchorX`／`anchorY`／`w`／`h`／`scale`」＋「锚点必须由调用方传」；`assets/pets/cat/pet.json` 的 `"anchorX": 325,`／`"anchorY": 758,`；§2「**分享图的入参**」已同步同一份名单；画法与 `pet.js` 的 `ctx.drawImage(img, -pose.anchorX * s, -pose.anchorY * s, pose.w * s, pose.h * s);` 逐字一致 |
| 13 | 🟡 | Fixed | 设计档 §11.1「画幅是地面 `baseScale`（`sizeMul` 归 1）的 1.6 倍」＋「一律按地面尺寸画——同一个傍晚分享两次，不会一大一小」；§2 SHARE 3「`baseScale` 按地面尺寸给，鸽子的落地高度因此是猫的 0.55 倍而不是齐头」 |
| 14 | 🟡 | Fixed | 设计档 §11.6「也不在图角加自己的水印——图是玩家自己的，不是宣传物料」；§2「上抛项」那句现在与设计档对得上 |
| 15 | 🔵 | Fixed | §2「玩家入口只有一个…五条用例的执行入口都是直接调 `composeShare` 喂替身 `ctx`——游戏逻辑不认识 DOM，`node --test` 里没有页面可点」 |
| 16 | 🟡 | New | 设计档 §11.3「左起 96，右界 984。字体用 `system-ui, "Microsoft YaHei", sans-serif`，与界面同一条栈。」——三行文字的纵向基线与行距全节无一处；对照 §11.1 层表「| 遮罩 | 从 y=1150 透明渐变到底部 `rgba(8,12,16,0.86)` | 底部 |」已把纵向钉死 |
| 17 | 🔵 | New | 设计档 §11.5「游戏里右上角，「重新领养」下方一个「存一张图」按钮，进游戏才显示。」对照 §2「`existing but unusable: index.html` 的 `#route`——同一类底部面板（`position: fixed; bottom: 0` 加一句 lead 加关闭键）」与 `index.html` 的 `position: fixed; left: 0; right: 0; bottom: 0; z-index: 3;`；`main.js` 的 `Boolean(game.stationOpen) && !game.travel` 只由 `stationOpen` 驱动 |
| 18 | 🔵 | New | §2 现成件「`composeShare` | `existing: src/game/render.js` 的 `drawHearts`／`drawBubble` 形状（吃 ctx，画完就走）」；`render.js` 实际是 `export function drawBubble(g) {` 与 `export function drawHearts(g) {` |

计数：本轮新增 3 条（🟡 1 · 🔵 2）；上一轮 4 条全部 Fixed。未决：🔴 0 · 🟡 1 · 🔵 2。

VERDICT: pass

### 轮次 4（评审子代理）

### 代码评审（第 4 轮 · 实现 §十一）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `src/share/index.js` 的 `drawnH * SHADOW_RX, drawnH * SHADOW_RY,` 与 `game.js` 的 `BASE_HEIGHT * SHADOW_RX * this.sizeMul * size,` 基准不同（姿态高度 vs 基准高度），注释「游戏里影子也是「宠物地面高度 × 0.24」，所以同一只宠物在两张图上的影子同比例」只对 base 姿态成立；橘白猫 sit 影子 ≈159.3 vs base 149.76，游戏恒为 93.6 |
| 2 | 🟡 | New | `test/integration/share.test.mjs` 的 `inputFor(data, poseKey = 'base')` 只取 base 姿态（scale=1），删掉 `composeShare` 里的 `* pose.scale` 后 SHARE 1–5 仍全绿，未钉住设计档 11.1 的 `s = baseScale * SHARE_PET_SCALE * pose.scale` |
| 3 | 🟡 | New | `test/RTM.md` §九 结尾「五条的执行入口都是直接调」`composeShare` 并喂替身 ctx 与用例档不符：SHARE 1 只调 `shareLine`、SHARE 2 只调 `shareFileName` |
| 4 | 🔵 | New | `src/share/index.js` 的 `const safePart = (s) => String(s ?? '').replace(PATH_CHARS, '-');` 对空名字无兜底，会产出 `井巷-.png`；今天只靠 `main.js` 的 `|| DEFAULT_NAME` 挡住 |
| 5 | 🔵 | New | `src/main.js` 的 `if (sharePreview.src) URL.revokeObjectURL(sharePreview.src);` 只在下次点击时释放，关面板后不再打开则一张 ~3.6 MB 的 blob 挂到页面结束 |

计数：🔴 0 · 🟡 3 · 🔵 2（无 must-fix 项）

VERDICT: pass

### 轮次 5（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `src/share/index.js` `const groundH = baseScale * SHARE_PET_SCALE * refH;` · `src/main.js` `refH: pet.refPose.h,` · 设计档 11.1「半径乘在地面高度上」 |
| 2 | 🟡 | Fixed | `test/integration/share.test.mjs` SHARE 3 ⑩ `Math.abs(sitH - 663.8) < 0.5` 与 `sitShadow[2] - shadow[2]` |
| 3 | 🟡 | Fixed | `test/RTM.md` §九「SHARE 3–5 的执行入口是直接调」 |
| 4 | 🔵 | Unfixed | `src/share/index.js` `const safePart = (s) => String(s ?? '').replace(PATH_CHARS, '-');`（空名字仍出 `井巷-.png`，无修复也无理由） |
| 5 | 🔵 | Fixed | `src/main.js` `function closeShare()` 内 `URL.revokeObjectURL(sharePreview.src);` |

VERDICT: pass

计数：🔴 0 · 🟡 3（全部已修）· 🔵 2（1 已修、1 未修）

### 轮次 6（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `src/share/index.js` `const groundH = baseScale * SHARE_PET_SCALE * refH;`（椭圆改用 groundH×SHADOW_RX／RY，注释「影子：与游戏同一条——半径乘在「地面高度」上，不跟姿态走」）；调用侧 `src/main.js` `refH: pet.refPose.h,`；数值与 `src/game/game.js` 的同一条式子对齐：`BASE_HEIGHT * SHADOW_RX * this.sizeMul * size` |
| 2 | 🟡 | Fixed | `test/integration/share.test.mjs` SHARE 3 ⑩ `Math.abs(sitH - 663.8) < 0.5,` 与 `'猫坐下影子就变大了：影子不该跟姿态走'`；字面量自算对得上（cat sit h=900／scale=0.916，baseScale=390/775 → 663.775），丢掉 `pose.scale` 得 724.6 必红 |
| 3 | 🟡 | Fixed | `test/RTM.md` §九「SHARE 3–5 的执行入口是直接调 `composeShare` 并喂替身 ctx」——与用例档逐条相符 |
| 4 | 🔵 | Fixed | `src/share/index.js` `shareFileName` 注释：「名字非空由调用方保证：这里不兜底。」并注明空名字会拼出 `井巷-.png` |
| 5 | 🔵 | Fixed | `src/main.js` `function closeShare()` 内 `URL.revokeObjectURL(sharePreview.src);` + `sharePreview.removeAttribute('src');`，`canvas` 的 `pointerdown` 与 `shareClose` 都接它 |

VERDICT: pass
计数：🔴 0 · 🟡 3（Fixed 3）· 🔵 2（Fixed 2）· 新增 0

## §4 用户批准（主 agent）

**用户批准**：2026-12-02 · 原话「收口」 · 批准对象 = 本批交付（`src/share/index.js`、`src/main.js` 的入口与面板、`index.html`、`src/game/game.js` 抽出的画幅与影子系数、`test/integration/share.test.mjs`、`test/RTM.md` 第九节、设计档第十一节与本档 §十二 九行状态）。

批准时已经成立的链：设计评审三轮（末轮 `VERDICT: pass`）· 代码评审三轮（末轮 `VERDICT: pass`，五条意见全 Fixed）· `node --test test/integration/` 78 / 78。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施（coder · 2026-12-02）

**落了什么**

| 档 | 改了什么 |
|---|---|
| `src/share/index.js`（新） | `composeShare(ctx, { sceneImage, petImage, pose, poseKey, facing, baseScale, name, cityName, mood })`：背景原样铺满 1080×1920 → 遮罩 `createLinearGradient(0, 1150, 0, 1920)` 到 `rgba(8,12,16,0.86)` → 影子椭圆（脚底 540,1520）→ 宠物（`s = baseScale * SHARE_PET_SCALE * pose.scale`，背视图不翻）→ 三行文字（左起 96，基线 1610/1672/1730）。同档导出 `shareLine(cityName, mood)`（≥80 / 50–79 / <50）、`shareFileName({ cityName, name })`（`/ \ : * ? " < > |` 换成 `-`）、`SHARE_PET_SCALE = 1.6`、`SHARE_FOOT` |
| `src/game/game.js` | 导出 `drawBaseScaleOf(pet, sizeMul)` 与 `SHADOW_RX`(0.24)／`SHADOW_RY`(0.07)；`Game.draw` 里的 `pet.draw`、`drawnBox()`、影子椭圆三处改用它，`(BASE_HEIGHT / pet.refPose.h) * sizeMul * size` 不再有第二份 |
| `src/main.js` | `#share` 点击 → `game.stationOpen = false` → 1080×1920 离屏 canvas 调 `composeShare` → `toBlob('image/png')` → 预览 `<img>` 与 `<a download>`（文件名走 `shareFileName`）；`toBlob` 给 null 时 `window.alert('这张图没生成出来，再点一次试试；还不行就换个浏览器。')`。点画布收起面板（与线路图同一做法）；`startGame` 里显按钮 |
| `index.html` | `#share` 胶囊（`right: 12px; top: 50px`，与 `#readopt` 共用一套样式）；`#share-panel` 底部面板（与 `#route` 共用外观），内含 `#share-preview`／`#share-save`／`#share-close` |
| `test/integration/share.test.mjs`（新） | SHARE 1–5，全部喂替身 ctx；图片在用例里只是两枚标签，素材只按路径只读 `pet.json`，不碰数据目录 |
| `test/RTM.md` | 新增「九、存一张图」五行（五列照现表，原「本表不覆盖的部分」顺延为第十节），外加一段说明：五条直调 `composeShare`，玩家入口与 PNG 可打开性归设计档 7.2 第 16 条人眼走查 |

**顺序**：先写用例（模块还不存在 → 5 条全红：`ERR_MODULE_NOT_FOUND`），再写实现转绿；没有改用例去迎合实现。

**红侧四条**（逐条改实现 → 实跑 → 改回）：

- ① `SHARE_PET_SCALE` 改 1 → SHARE 3 红：`AssertionError: 猫的落地高度 390.0，应是 624`。
- ② 分档 `>= SHARE_MOOD_HIGH` 改 `>` → SHARE 1 红：`AssertionError: 心情 80 与 79 落在同一句，分档线没钉住`（actual = expected = `在井巷慢慢走，走累了就坐一会儿。`）。
- ③ `shareFileName` 去掉 `safePart` → SHARE 2 红：`+ '井巷-a/b.png' / - '井巷-a-b.png'`。
- ④ 删掉两条入参守卫 → SHARE 4 红：`AssertionError: Missing expected exception: 缺场景图该抛，且消息点名缺的是场景图`。

恢复后：`node --test test/integration/share.test.mjs` 5/5 绿、全量 78/78 绿；工作树只剩本批该有的改动——实施者这侧是 `index.html`、`src/game/game.js`、`src/main.js`、`test/RTM.md` 四个已跟踪档，加新增的 `src/share/index.js` 与 `test/integration/share.test.mjs`（设计档、需求档与本批档的改动归主 agent 那几笔）。

**与设计档的偏离（一条，需设计档补字）**

设计档 §11.1 的契约是 8 个键，但它自己那条「`facing < 0` 且姿态不是 `back` 时先 `scale(-1, 1)`」判不出「是不是 back」——`pose` 是 `poses[姿态]` 那份，只有 `anchorX`／`anchorY`／`w`／`h`／`scale`／`file`，不带自己的键。实现里加了第 9 个入参 `poseKey`（main.js 传 `pet.pose`），前 8 个一个没改，规则仍留在 `composeShare` 里。另一条路是嗅 `pose.file === 'back.png'`，那会把镜像规则绑到文件名约定上，改素材名就静默失效。SHARE 3 用「`back` + `facing -1` 不翻转」钉住这条。

另一处设计没定、实现里取了读法的细节：分享图影子的半径按「图上宠物画出来的高度 × SHADOW_RX／RY」算（`drawnH = pose.h * s`）。游戏里影子同样是「宠物地面高度 × 0.24」，所以 base 姿态下两图影子的比例完全一致（624 × 0.24 = 149.76 = 390 × 0.24 × 1.6）；睡姿这类更高更宽的姿态，图上影子也跟着宽一点——静态图里没有「同一只宠物形体忽大忽小」的对照，这样读更顺。SHARE 3 只钉位置与系数比（0.24／0.07），不钉绝对值。

**验证**

- `node --test test/integration/share.test.mjs` → tests 5 / pass 5 / fail 0。
- `node --test test/integration/` → tests 78 / pass 78 / fail 0（批起基线 73）。
- `node --check` 四个档通过；`curl -s -o NUL -w "%{http_code}" http://127.0.0.1:5173/` → 200。
- 既有用例档一个字未动（`git status` 里只有上面四个已跟踪档 + 三个新增）。

**留给人眼**：设计档 7.2 第 16 条（面板里那张图是不是愿意存下来、PNG 双击能不能打开、文件名是不是「城名-名字.png」）。

### 评审后修改（主 agent，评审 #33 之后）

评审结论 pass，五条非阻断意见按条处置如下。

| # | 类型 | 处置 | 落点 |
|---|---|---|---|
| 1 | 影子基准与游戏不一致 | Fixed | `composeShare` 加 `refH` 入参；影子改乘地面高度 `baseScale × SHARE_PET_SCALE × refH`，不再跟姿态走 |
| 2 | 没有用例钉住 `pose.scale` | Fixed | SHARE 3 ⑤ 改成对地面高度 624 立字面量；新增 ⑩：猫坐姿画幅 663.8、影子不变 |
| 3 | RTM 说五条都调 `composeShare` | Fixed | §九 那句改成 SHARE 3–5 调 `composeShare`、SHARE 1／2 调纯字符串函数 |
| 4 | `shareFileName` 空名字出 `井巷-.png` | 不成立 | 名字在产品里到不了空：`save.js` 的 `normalizeProfile` 把空白名字判成坏档（返回 null），`adoptProfile` 走 `normalizeName`（去空白、留空落 `DEFAULT_NAME`）；模块里再加一个默认名会变成默认名的第三处来源 |
| 5 | blob 只在下次点开时释放 | Fixed | `main.js` 加 `closeShare()`：关面板那两处（「先不存」与点画面）一并 revoke 并清 `href` |

**红侧实跑**（改完先跑红，再恢复）：

- 去掉 `* pose.scale` → `猫坐下的画幅 724.6，应是 663.8（姿态比例 0.916 进了画幅）`，5 条 1 红。
- 影子改回 `pose.h * s` → `猫坐下影子就变大了：影子不该跟姿态走`，5 条 1 红。
- 两处恢复后 `node --test test/integration/` → `tests 78 / pass 78 / fail 0`。

**文档同步**：设计档 11.1 的影子行加「半径乘在地面高度上」，`composeShare` 入参加 `refH`，新增「影子跟地面高度走，不跟姿态走」一段；`test/RTM.md` §九 的入口句改口。`doc_check` 两档 PASS（第一次因段落 315 字被拦，已把 `refH` 的来历挪进影子那段）。

**人眼走查**：改完在浏览器存了一张——面板开、图 1080×1920、文件名 `井巷-团子.png`、PNG 头 `89 50 4e 47`；当时柯基正好在睡姿，躺着照画，影子没有跟着姿态变大。

**评审 #34 之后（一条）**：第 4 条（空名字拼出 `井巷-.png`）评审记 Unfixed，因为这轮我没把理由递进去。处置是给 `shareFileName` 的函数注释补上约束——「名字非空由调用方保证：这里不兜底。默认名只在存档那边定义一次（`save.js` 的 `DEFAULT_NAME`），模块里再写一个就成了第二处来源，以后改名必漏一处」。评审给的另一个选项（模块内兜底）仍不采纳：`save.js` 的 `normalizeProfile` 已经 `if (typeof raw.name !== 'string' || !raw.name.trim()) return null;`，`normalizeName` 再兜一次，模块第三次兜就是同一件事写三遍。

只动注释，`node --test test/integration/` 仍是 78 / 78。

## §6 验证与收口（父代理）

**收口**：2026-12-02 · 需求档「四、玩法范围（第一版）」最后一条「生成一张可分享的图」落地，九条至此全部设计并实现。

**交付**：
- 新模块 `src/share/index.js`：`composeShare`（1080×1920 离屏合成）、`shareLine`（心情三档）、`shareFileName`（安全文件名）。
- `src/game/game.js` 导出 `drawBaseScaleOf`／`SHADOW_RX`／`SHADOW_RY`，`Game.draw`、`drawnBox`、影子椭圆三处改用它——画幅公式从两处内联收成一处。
- `src/main.js` 入口与面板：右上角「存一张图」、预览、`<a download>`、「先不存」；`closeShare()` 关面板即释放 blob。
- `test/integration/share.test.mjs` 五条（SHARE 1–5），`test/RTM.md` 新增「九、存一张图」。
- 设计档新增第十一节（六小节），§十二 九行状态改为「已实现」；需求档九条口径改为「都已设计并实现」。

**验证**：
- `node --test test/integration/` → `tests 78 / pass 78 / fail 0`（基线 73 + 新增 5）。
- `node --check` 过 `src/share/index.js`、`src/main.js`、`src/game/game.js`、`test/integration/share.test.mjs`。
- 红侧四条实跑为红再恢复：`SHARE_PET_SCALE` 改成 1 → 猫落地高度 390（应 624）；去掉 `* pose.scale` → 坐姿画幅 724.6（应 663.8）；影子改回姿态高 → 「猫坐下影子就变大了」；去掉缺图守卫 → 抛错文案对不上。
- 人眼走查：浏览器点「存一张图」，预览 1080×1920，文件名 `井巷-团子.png`，取回 blob 验 PNG 头 `89 50 4e 47`；当时柯基正在睡，睡姿照画、影子不随姿态变化。
- `doc_check` 对设计档与需求档：`PASS`。

**新债**：本批无新债。

**台账**：#12「分享图」核销。
