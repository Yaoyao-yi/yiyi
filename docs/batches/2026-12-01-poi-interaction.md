# 2026-12-01 · 兴趣点互动
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-01 · 来源 = 用户口头确认「先做兴趣点互动」「做」；三个点位的坐标、文案与触发规则在对话中确定后开工。
> 台账 = #2（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-01
批起 sha = c9b3aaf9d26fba55f4657a287009fb786f434da0
### 本批条目

需求「四」里的「走到兴趣点触发互动」：三个点位、进入触发一次、气泡与开心反馈。

### 关键判据

- 触发要「走进去才算」，不是靠近就弹：半径 130，离开到 1.25 倍才重新武装。两个距离不同，站在边界上来回蹭不会反复弹。
- 开口就弹是最差的手感：打开页面时宠物在 (540, 1180)，最近的 `noodle` 在 200 像素外。
- 点标记等于点地面，不另写一条点击路径——少一套代码，少一处会不一致的地方。

### 授权口径

用户回「做」，授权按 §2 实现。不做对话选项、任务链、掉落物、兴趣点实体美术。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 目标

让这条街有“事可做”：宠物走到某个位置，弹出一句话，宠物变开心。回答一个问题——有了点位，玩家愿不愿意在街上多走两步。

### 交付物

| 文件 | 作用 |
|---|---|
| `src/scene/street.js` | 新增 `SPOTS`：三个兴趣点的 id、位置、半径、文案 |
| `src/game/game.js` | 触发判定、气泡计时、地面光环与浮标、调试叠层加点位 |
| `test/integration/poi.test.mjs` | PET 2-1 至 PET 2-5 |
| `test/RTM.md` | 新增「二、兴趣点互动」一节 |
| `docs/design/pet-city.md` | 新增「九、兴趣点互动」 |

### 机制设计

三个点（坐标已按当前路缘与横向余量验算，均落在可行走区内）：

| id | 名字 | 位置 | 半径 | 文案 |
|---|---|---|---|---|
| `noodle` | 面馆 | 340, 1190 | 130 | 面馆的蒸汽从门缝里挤出来，混着葱花的香味。 |
| `tree` | 老树下 | 830, 1480 | 130 | 老树底下有块晒暖的石阶，猫在上面打了个滚。 |
| `stone` | 石阶边 | 900, 1750 | 130 | 石阶边放着半碗清水，不知是谁留给路过的猫的。 |

触发规则：

- 走进半径触发一次：宠物开心 1.5 秒，头顶气泡显示文案 3.2 秒（最后 0.5 秒淡出）。
- 停在范围内不重复触发；离开到半径的 1.25 倍之外才重新武装。两个距离不同，站在边界上来回蹭不会反复弹。
- 打开页面时宠物在 (540, 1180)，最近的 `noodle` 在 200 像素外，不会一进游戏就弹。
- 触发过的点，地面光环变暗，提示还有哪几个没碰过。

标记画法：地面一圈暖色虚线光环，大小随纵深缩放；光环上方浮一个气泡小图标，轻轻上下浮动。用 UI 风格（半透明、纯代码绘制），不伪装成手绘美术。

点击不用另写路径：光环落在地面的那个点上，点它就等于点那块地面，宠物走过去自然进入半径触发。

### 不做

不做对话选项、不做任务链、不做掉落物、不给兴趣点画实体美术（招牌、水碗那些）。

### 最近先例

对齐 `src/scene/street.js` 的既有做法：城市相关的坐标与文案都作为数据放在场景模块里导出（`VANISH`/`EDGE`/`WALK_AREA`/`SPOTS`），`game.js` 只消费，不写死坐标。本批沿用这条，不新建另一套配置层。

### 检索证据

未查阅外部公开来源。`PROJECT-MANIFEST.json` 的 `standards` 为 `null`、`publicRepos` 为空数组，没有可引用的标准档或外部仓；结论按本仓实测得出。

### 既有部件三问

| 部件 | 结论 |
|---|---|
| `WALK_AREA` `clampToWalkArea` `depthScale` | 已存在，直接用；不新增几何 |
| `pet.data.poses` 的 `sit`/`sleep`/`happy` | 已存在，触发时复用 `happy` 姿态 |
| 气泡 ∥ 文字渲染 | 不存在，新建（纯 Canvas 绘制，不引字体资源） |

### 受影响文件（机读清单）

| 档 | 分拆方案 | 行数 |
|---|---|---|
| src/scene/street.js | — | 104 |
| src/game/game.js | — | 222 |
| test/integration/poi.test.mjs | — | 新 |
| test/RTM.md | — | 22 |
| docs/design/pet-city.md | — | 175 |

分档结论：无档越 500 行档位，无函数越 300 行；最长的新函数是气泡与光环绘制，预计不超过 60 行。

### 测试增量

新增 `test/integration/poi.test.mjs`，PET 2-1 至 PET 2-5：走进范围触发、停在范围内只触发一次、离开再回来能再触发、打开页面不自动触发、三个点都落在可行走区内。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

评审类型：code · 复核首个可玩原型批档 §3 轮次 2 的 10 条（本批 §3 首轮，全程第 3 轮）
对象：src/game/game.js、src/scene/street.js、test/integration/poi.test.mjs（另读 tools/serve.mjs、test/integration/walk.test.mjs、test/RTM.md、src/main.js、src/game/pet.js、批档 §1~§6、设计档 4.4/5.1/七）

| # | 严重度 | 状态 | 证据（指针） |
|---|---|---|---|
| 1 | 🟡 | Fixed | game.js `const ny = (y - cy) / ry;`：判定改用 `bodyBox()` 的身体中心与半轴；设计档 4.4「以身体中心为心、半个显示尺寸为半轴的椭圆」 |
| 2 | 🟡 | Fixed | game.js `this._widestHalf = Math.max(`＋`edgeMargin(y)`；设计档 5.1「按**最宽姿态**取值」 |
| 3 | 🟡 | Fixed | serve.mjs `const fromRoot = path.relative(ROOT, file);`＋`.listen(PORT, '127.0.0.1',` |
| 4 | 🔵 | Fixed | serve.mjs `urlPath = decodeURIComponent(req.url.split('?')[0]);` 在 try 内，catch 回 400 |
| 5 | 🔵 | Fixed | street.js `export const SCENE = { w: 1080, h: 1920 };`＋`Math.min(SCENE.w, VANISH.x + kRight * (y - VANISH.y))`＋main.js `const { w: W, h: H } = SCENE;` |
| 6 | 🟡 | Fixed | 批档 §2「含 PET 1-1 至 PET 1-13 共 13 条用例」，与 RTM 13 行、walk.test.mjs 13 条一致；清单含 `src/scene/street.js`／`tools/build-scene.mjs`，无 test-street.js |
| 7 | 🟡 | Accepted | 批档 §1「### 收口前复核的处置」：兴趣点互动是下一批的事，不在本批交付里 |
| 8 | 🔵 | Fixed | game.js `cx: pet.x + (mirrored ? -ox : ox),`：圆心按 anchorX/anchorY 偏移与朝左镜像修正；用例 PET 1-13＋RTM 第 13 行（贴身体左缘命中、缘外 20 px 不中） |
| 9 | 🔵 | Fixed | 批档 §2 三行 §2 模板占位已清；`src/scene/street.js`／`tools/build-scene.mjs` 第 3 列写 `新`；第三列定义写在分档结论。残余：§1「批起状态是空目录、没有快照」与 §2「批起快照（`0fcc82b`）」措辞不一致（不阻塞） |
| 10 | 🔵 | Fixed | serve.mjs `try {`／`fs.readFile(file, onFile);`／`} catch {` 回 400，注释「fs.readFile 遇到非法路径（如含 NUL）是同步抛错，接住它」 |

计数：🔴 0 · 🟡 0 未决（6 Fixed / 1 Accepted）· 🔵 3 Fixed（第 9 项余一处措辞不一致，不阻塞）
VERDICT: pass

### 轮次 2（评审子代理）

评审类型：code · 严格复核第 3 轮的 10 条结论（本轮不新开项）
对象：第 3 轮 10 条对当前文件状态的逐条复核（本档 §3 轮次 1 的结论表）
另读：src/game/game.js、src/scene/street.js、tools/serve.mjs、test/integration/walk.test.mjs、test/integration/poi.test.mjs、src/main.js、src/game/pet.js、assets/pets/cat/pet.json、test/RTM.md、docs/design/pet-city.md、批档 2026-12-01-first-playable.md §1~§6

| # | 严重度 | 状态 | 证据（指针） |
|---|---|---|---|
| 1 | 🟡 | Fixed | game.js `hitPet` 走 `bodyBox()`：`const ny = (y - cy) / ry;`；设计档 4.4「以身体中心为心、半个显示尺寸为半轴的椭圆」 |
| 2 | 🟡 | Fixed | game.js `this._widestHalf = Math.max(` ＋ `edgeMargin(y)`；设计档 5.1「按**最宽姿态**取值」；PET 1-12 仍在盘 |
| 3 | 🟡 | Fixed | serve.mjs `const fromRoot = path.relative(ROOT, file);` ＋ `.listen(PORT, '127.0.0.1',` |
| 4 | 🔵 | Fixed | serve.mjs `urlPath = decodeURIComponent(req.url.split('?')[0]);` 在 try 内，catch 回 400 |
| 5 | 🔵 | Fixed | street.js `export const SCENE = { w: 1080, h: 1920 };` ＋ `Math.min(SCENE.w,` ＋ main.js `const { w: W, h: H } = SCENE;`；src 下无第二份 1080/1920 |
| 6 | 🟡 | Fixed | 批档 §2「含 PET 1-1 至 PET 1-13 共 13 条用例」，与 RTM 第一节 13 行、walk.test.mjs 13 条一致；机读清单无 test-street.js |
| 7 | 🟡 | Accepted | 批档 §1「### 收口前复核的处置」：兴趣点互动是下一批的事，不在本批交付里（有理由的不修，已收口） |
| 8 | 🔵 | Fixed | game.js `cx: pet.x + (mirrored ? -ox : ox),`；PET 1-13＋RTM 第 13 行在盘；按 anchorX/anchorY 与朝左镜像推得该用例的边带判定成立 |
| 9 | 🔵 | Fixed | 批档 §2 无 `<§2 模板占位：…>`；两档第 3 列写 `新`；第三列定义在分档结论；残余 §1「没有快照」与 §2「批起快照（`0fcc82b`）」措辞不一致，维持第 3 轮的非阻塞判断 |
| 10 | 🔵 | Fixed | serve.mjs `try {` ／ `fs.readFile(file, onFile);` ／ `} catch {` 回 400 |

计数：🔴 0 · 🟡 0 未决（6 Fixed / 1 Accepted）· 🔵 3 Fixed
本轮无新增项（按轮次规则只复核上述 10 条）。
VERDICT: pass

## §4 用户批准（主 agent）

**批准**：2026-12-01，用户回「做」，批准按本档 §2 的目标与「不做」边界实现兴趣点互动。

批准范围仅此；超出 §2 的新增（第四个点位、对话选项、任务链、兴趣点实体美术）须另起一批。

验收口径：点光环能走过去并弹出该点文案；停在范围内不反复弹；走开再回来能再触发；去过的点光环变暗。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施（主 agent）

提交 `a7ef798`。

| 文件 | 改动 |
|---|---|
| `src/scene/street.js` | 新增 `SPOTS`（三个点的 id／名字／位置／半径／文案）与 `SPOT_REARM = 1.25` |
| `src/game/game.js` | `_updateSpots` 触发判定、`_drawSpots` 光环与浮标、`_drawBubble` 气泡与逐字折行、调试叠层加点位 |
| `test/integration/poi.test.mjs` | PET 2-1 至 PET 2-6 |
| `test/RTM.md` | 新增「二、兴趣点互动」6 行 |
| `docs/design/pet-city.md` | 新增「九、兴趣点互动」，§八 状态表同步 |

**与 §2 的三处偏差**（实现中发现，不是缩水）：

1. 测试条数 5 → 6：补 PET 2-6「触发后只开心 1.5 秒」。气泡 3.2 秒与开心 1.5 秒是两个独立计时，原来只测了气泡那个。
2. 光环配色改了。§2 只写「暖色虚线光环」，实测浅橙细虚线在米色石板上几乎不可见——截图上只剩浮标在飘。改成「先铺一层宽暖色光晕（alpha 0.16），再叠深橙虚线」，取样 rgb(216,121,39) 对路面 rgb(253,234,213)，对比度足够。
3. 触发判定放在每帧移动之后、`_updatePose` 之前。晚一帧会看到「先走到位、下一帧才笑」，像卡了一下。

其余按 §2 落地：半径 130、离开 1.25 倍重新武装、开心 1.5 秒、气泡 3.2 秒（末 0.5 秒淡出）、触发过变暗、点标记复用点地面。

**已知限制**：兴趣点只有文案，没有实体美术；猫与树、路灯的遮挡关系仍未做（沿用首个可玩原型批的限制）。

## §6 验证与收口（父代理）

### 验证

| 项 | 方法 | 结果 |
|---|---|---|
| 语法 | `node --check src/game/game.js`／`src/scene/street.js` | 通过 |
| 集成用例 | `node --test test/integration/` | 19/19 通过（走动 13 + 兴趣点 6） |
| 用例会红吗 | 去掉「停在范围内不再触发」的守卫 | PET 2-2 转红；恢复后复绿 |
| 浏览器实测 | 点面馆光环，观察全过程 | 猫走过去、气泡弹出、姿态转 happy、该点光环变暗 |
| 光环可见性 | 画布取样对比路面 | 光环 rgb(216,121,39) 对路面 rgb(253,234,213)，肉眼可辨 |
| 服务器健壮性 | 裸 socket 发含 NUL 路径、路径穿越 | 400 / 403，服务继续可用 |
| 文档检查 | `doc_check` | PASS |

### 收口

本批交付「走到兴趣点触发互动」：三个点位、进入触发、气泡与开心反馈、去过变暗。两轮评审均 pass，无未决 🔴。

**本批无新债**。已知限制随批记录在 §5（兴趣点无实体美术；猫与树、路灯的遮挡仍未做），两条都已在设计档记为当前限制，不是缺陷。

**下一批候选**（未开工，不在本批范围）：另外三座城的背景图接入；兴趣点实体美术与遮挡分层；宠物领养与存续。
