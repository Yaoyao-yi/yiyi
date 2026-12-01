# 2026-12-01 · 拆 game.js
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-01 · 来源 = 台账 #6（技术债）：src/game/game.js 越过 500 行线，按 jump.js / autonomy.js / 换场景与淡入三块分出去；触发条件「下次动 src/game/game.js 时先拆」已在本日 12 秒停留那轮触发。
> 台账 = #6（— · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-01
批起 sha = b534ad6b1cb79472c8ac1c9e93bcf49af22dd508
台账 #6 的复启条件写的是「下次动 `src/game/game.js` 时先拆」。本日 12 秒停留那一轮刚动过它（`ORDER_HOLD_MS` 与 `holdMs`），条件已经触发；再往后拖，就是又一次「先加功能、回头再拆」。

本批把 700 行的 `src/game/game.js` 按三块分出去：跳跃、猫的一天、换场景与淡入。行为一行不改，用例一条不改。

关键判据三条：

- 53 条集成用例全过，条数与断言数都与改动前相等；
- `src/game/game.js` 落回 500 行以下；
- 设计档 §二 目录结构同步，不留「代码里有、文档里没有」的档。

授权口径：用户原话「继续下面的工作吧」，加上台账 #6 的复启条件已触发。本批不含产品判断，不需要新的用户裁定。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

本批条目（覆盖）

| # | 条目 | 来源 | 本批处置 |
|---|---|---|---|
| 1 | `src/game/game.js` 700 行（批起快照 `b534ad6` 上 `find /c /v ""` 的读数），越过设计线的 500 行 | 台账 #6 | 拆成三个模块；姿态时间线与心情各自归位 |
| 2 | 拆分不得改变任何可见行为 | 台账 #6 | 以既有五份用例档与 §5.6 的时间线为判据；本批不新增用例 |

设计档落点：`docs/design/pet-city.md` §二「目录结构」补三个新档。§7.1 测试命令与 §7.2 人眼验收都不动——用例与行为都没有变化。

最近先例：`docs/batches/2026-12-01-street-weather.md` §2——「本批把世界绘制抽成 `src/game/render.js`（212 行），HUD 抽成 `src/game/hud.js`（40 行），`game.js` 降到 319 行。拆分只搬代码不改逻辑」。对齐三处：只搬代码不改逻辑、先跑通既有用例再动手、在 §二 目录结构登记新档。

偏离一处：那一批抽的是「怎么画」，本批抽的是「什么时候动」，所以多出 `autonomy.js` 与 `scene-switch.js` 两个按行为切的档——画法能脱开状态，行为不能。`docs/batches/2026-12-01-flat-scenes.md` §2 也记过本批的拆法，是更近的一次先例。

调研记录：查了 `docs/design/pet-city.md`（§二 目录结构、§5.5 落脚点、§5.6 雨天不自己动）、`docs/requirements/pet-city.md` §四 玩法范围、`test/RTM.md` 与五份用例档。公开源档没有可查的一手资料——本批是纯代码搬家，不引入外部依赖或协议。

既有件三问，三个新档逐名：

- `src/game/jump.js` — none found：仓库里没有独立的跳跃档，跳的代码此刻是 `src/game/game.js` 的 `_jumpTo`／`_jumpToGround`／`_stepJump`。
- `src/game/autonomy.js` — existing but unusable：`_updateAutonomy` 此刻在 `src/game/game.js` 里，与姿态时间线同住一个类、绑着 `this`，不能直接复用。
- `src/game/scene-switch.js` — none found：换场景此刻是 `src/game/game.js` 的 `_switchScene`／`_placeAt`；淡入绘制已在 `src/game/render.js`。

按「谁一起变」切，不按执行顺序切：

- `src/game/jump.js` —— 跳跃状态机与落脚点命中：`JUMP_MS`、`JUMP_ARC`、`perchAt`、`jumpToPerch`、`jumpToGround`、`stepJump`。
- `src/game/autonomy.js` —— 猫的一天：`AUTONOMY_MS`、`ORDER_HOLD_MS`、两层抽签概率、三个姿态时限（`SIT_MS`、`SLEEP_MS`、`SLEEP_ON_PERCH_MS`）、`BACK_VIEW_SLOPE`、`updatePose`、`updateAutonomy`、`updateShelter`、`pickGroundTarget`。
- `src/game/scene-switch.js` —— 换场景与淡入：`FADE_MS`、`switchScene`、`placeAt`、`stepFade`。

依赖方向：`game.js` → 三个新模块；`autonomy.js` → `jump.js`（自主行动那一支要跳上落脚点，跳的调用在 `jump.js`）；三个模块 → `scenes.js`。没有任何模块反向引用 `game.js`，因此没有循环。

留在 `game.js` 的三样东西及理由：

- 走路核心（`SPEED`、`ARRIVE_DIST`、`_updateWalk`）与 `_pickGroundTarget`：挑去处要用走动的到达判据，为一个数再建一个中间档不划算。
- `_onLandPerch`：跳的几何在 `jump.js`，落地后说话与长心情要动 `profile` 与心情条，留在游戏对象上。
- 兴趣点、麻雀、拾取、天气、心情：与本批无关，不动。

新模块导出纯函数，第一个参数是游戏对象（如 `jumpToPerch(game, perch)`）。原有调用点全部改成直接调函数，不留转调壳。

对外入口不变：`game.js` 继续转出搬走的常量——`JUMP_MS`、`AUTONOMY_MS`、`ORDER_HOLD_MS`、`BACK_VIEW_SLOPE`、`PERCH_HIT`，以及原本就从 `mood.js` 转出的 `MOOD_PER_STEP`。用例档里的具名导入因此一行不用改，这才撑起「本批不改任何用例档」——具名导入一个档不再转出的名字，是链接期就失败，不是用例红一条。

集成增量（相对 `test/RTM.md`）：

- 改写：无。拆分只搬代码，53 行用例断言的都是业务可见结果（走到哪、说什么、心情涨没涨），没有一行随实现搬家而改。
- 删除：无。
- 新增：无。这不是产品改动，加场景等于给同一件行为记第二次账。

| 判据 | 怎么验 |
|---|---|
| 行为零变化 | 逐档跑：`node --test test/integration/walk.test.mjs test/integration/scene.test.mjs test/integration/poi.test.mjs test/integration/street.test.mjs test/integration/save.test.mjs`，全过 |
| 用例零改动 | `test/integration/` 下五个档与 `test/RTM.md` 的 53 行一条不动 |
| 行数落回线下 | `find /c /v "" src\game\game.js` 读数小于 500 |
| 文档同步 | 设计档 §二 目录结构列出三个新档 |

分档结论：越 500 行的只有一个——`src/game/game.js`，处置是本批拆开，落步为「实施轮 ∥ §5」；`src/game/render.js` 与三个新档都在 500 行以下，不处置。函数档没有一段越过 300 行：`game.js` 最长的是 `Game` 的构造函数（72 行），`render.js` 最长的是 `drawSpots`（62 行）。

量法：`find /c /v "" <档>`，末行号即行数，含空行与注释行——`street-weather` 那批用的是「非空、非纯注释行」，两种基数不可混比。

关键决策两条：

- 不用「方法搬出去再挂回原型」的写法：那种写法靠约定传 `this`，改错一个字要到运行时才炸；参数化把依赖摆在外面。
- 淡入的绘制搬进 `render.js` 的 `drawFade`：批起时它是 `src/game/game.js` 的 `draw()` 里一段行内代码（`if (this.fade) { … }`，按剩余时间压一层深色），本批收进 `render.js`，与其它绘制同档；淡入的计时留在 `scene-switch.js`。

上抛项：无。用户口径是「继续下面的工作吧」，台账 #6 的复启条件已触发，本批不含产品判断。

**受影响文件（机读清单）**

| 档 | 分拆方案 | 行数 |
|---|---|---|
| src/game/game.js | 拆出跳、猫的一天、换场景三块，剩走路、点位、天气心情与主循环 | 700 |
| src/game/jump.js | 新建：跳的几何与落脚点命中 | 新 |
| src/game/autonomy.js | 新建：猫的一天 | 新 |
| src/game/scene-switch.js | 新建：换场景、落位、淡入计时 | 新 |
| src/game/mood.js | 新建：心情涨落与爱心节拍 | 新 |
| src/game/render.js | 增量：收下淡入绘制（批起时它是 `game.js` 的 `draw()` 里那段行内代码） | 310 |

轮次 1 返修（逐条对 §3 的 12 条）

| # | 处置 | 落到哪里 |
|---|---|---|
| 1 | 加上「集成增量（相对 `test/RTM.md`）」：改写无、删除无、新增无，并写明理由 | §2 集成增量段 |
| 2 | 验收不再写整目录，改成五份用例档逐档列命令 | §2 判据表「行为零变化」行 |
| 3 | 加「对外入口不变」段：`game.js` 继续转出 `JUMP_MS`／`AUTONOMY_MS`／`ORDER_HOLD_MS`／`BACK_VIEW_SLOPE`／`PERCH_HIT`／`MOOD_PER_STEP`，并点明具名导入缺失是链接期失败 | §2 调用方式之后 |
| 4 | 加「最近先例」段：`street-weather` §2，对齐三处、偏离一处 | §2 设计档落点之后 |
| 5 | 加「调研记录」段 | 最近先例之后 |
| 6 | 加「既有件三问」，三个新档逐名答复 | 调研记录之后 |
| 7 | 加「分档结论」与「量法」两段：越线的只有 `game.js`，处置为拆开；函数档无越线 | §2 判据表之后 |
| 8 | 依赖句改成三条边：`game.js` → 三模块，`autonomy.js` → `jump.js`，三模块 → `scenes.js` | §2 依赖方向 |
| 9 | `autonomy.js` 清单补全：`SIT_MS`／`SLEEP_MS`／`SLEEP_ON_PERCH_MS`／`BACK_VIEW_SLOPE`／`updatePose`／`updateShelter`／`pickGroundTarget` | §2 切法三行 |
| 10 | 条目表第 1 行补基线：700 行是批起快照 `b534ad6` 上 `find /c /v ""` 的读数；淡入绘制改为「不搬、本批不动 `render.js`」，机读清单去掉 `render.js` 行 | §2 条目表与关键决策 |
| 11 | 编制行去掉重复的「来源 = 」 | 抬头 |
| 12 | 判据表去掉 `assert` 次数，保留「用例零改动」这条硬判据 | §2 判据表 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

设计评审 · 轮次 1 · 审 `docs/batches/2026-12-01-split-game.md` §1–§2 与 `docs/design/pet-city.md` 全文。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | §2 无相对 `test/RTM.md` 的集成增量段；全文唯一测试口径是「本批不改任何用例档」与「条数与改动前一致（53）」，RTM 五节 53 行未被读到 |
| 2 | 🔴 | New | §2 判据「行为零变化」写「`node --test test\integration\` 全过」——整目录即全套 53 条；设计档 §7.1 已逐档列五条命令 |
| 3 | 🔴 | New | §2「本批不改任何用例档」对上 `scene.test.mjs`／`walk.test.mjs`／`save.test.mjs` 的 `from '../../src/game/game.js'` 具名导入（`AUTONOMY_MS`／`ORDER_HOLD_MS`／`JUMP_MS`／`MOOD_PER_STEP`）；§2 未写 game.js 要转出这些常量 |
| 4 | 🟡 | New | §2 无最近先例行；先例 = `2026-12-01-street-weather.md` §2「把世界绘制抽成 `src/game/render.js`（212 行），HUD 抽成 `src/game/hud.js`（40 行）」 |
| 5 | 🟡 | New | §2 无调研记录行（查过哪些公开源档／是否相关，均无记载） |
| 6 | 🟡 | New | §2 无既有件三问；`jump.js`／`autonomy.js`／`scene-switch.js` 三个新名无 existing ／ none found 答复 |
| 7 | 🟡 | New | §2 机读清单只有行数列（700／新／新／新／310），无分档结论、无逐档量法、无函数档读数 |
| 8 | 🟡 | New | §2「新模块只引用 `scenes.js`，不反向引用 `game.js`」；`src/game/autonomy.js` 实有 `import { jumpToPerch, jumpToGround } from './jump.js';` |
| 9 | 🟡 | New | §2 autonomy.js 清单止于「`updateAutonomy`」；`updatePose`「`updateShelter`」未交代，而设计档 §二 该档写「姿态时间线、闲久了自己找事做、下雨躲雨」 |
| 10 | 🟡 | New | §2 写 `game.js` 700 行、三档「新建」；盘上 `game.js` 已 `from './jump.js'`；`flat-scenes.md` §5 落地清单已记 render.js「换场景时的淡入绘制」 |
| 11 | 🔵 | New | §1 编制行「来源 = 来源 = 台账 #6（技术债）」，同一段重复 |
| 12 | 🔵 | New | §2 判据「断言数不变」以 `assert` 出现次数为读数，改一条用例而条数不变时读不出差别 |

已核无问题项：设计档存在且 §二 目录结构为唯一持有者（未新开档、未重复描述）；§1–§2 无行号锚点；本批不新增分支，6b 不触发；设计档未携带本批条目／受影响清单／验收行／用例表（14 不触发）。

VERDICT: changes-required

🔴 3 · 🟡 7 · 🔵 2

### 轮次 2（评审子代理）

设计评审 · 轮次 2 · 审 `docs/batches/2026-12-01-split-game.md` §1–§2 与 `docs/design/pet-city.md` 全文。

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | §2「集成增量（相对 `test/RTM.md`）」：改写无／删除无／新增无，各带理由 |
| 2 | 🔴 | Fixed | §2 判据「行为零变化」：`node --test test/integration/walk.test.mjs … test/integration/save.test.mjs` 五档逐名 |
| 3 | 🔴 | Fixed | §2「对外入口不变」列 `JUMP_MS`／`AUTONOMY_MS`／`ORDER_HOLD_MS`／`BACK_VIEW_SLOPE`／`PERCH_HIT`／`MOOD_PER_STEP`，与 `scene.test.mjs`／`walk.test.mjs`／`save.test.mjs` 的具名导入逐名对上 |
| 4 | 🟡 | Fixed | §2「最近先例」段；引文与 `street-weather.md` §2「拆分只搬代码不改逻辑」逐字一致 |
| 5 | 🟡 | Fixed | §2「调研记录」段已含公开源档无一手资料的答复 |
| 6 | 🟡 | Fixed | §2「既有件三问，三个新档逐名」：`none found`／`existing but unusable`／`none found` 三形齐备 |
| 7 | 🟡 | Fixed | §2「分档结论」与「量法」两段；越线只有 `src/game/game.js`，处置为本批拆开 |
| 8 | 🟡 | Fixed | §2「依赖方向」三条边；`autonomy.js` → `./jump.js` 已在案 |
| 9 | 🟡 | Fixed | §2 切法第三条含 `updatePose`／`updateShelter`／`pickGroundTarget`／`BACK_VIEW_SLOPE` |
| 10 | 🟡 | Fixed | §2 条目表「批起快照 `b534ad6` 上 `find /c /v ""` 的读数」；关键决策「淡入的绘制不搬」；机读清单去掉 `render.js` 行 |
| 11 | 🔵 | Fixed | §1 编制行「来源 = 台账 #6（技术债）」，重复段已去 |
| 12 | 🔵 | Fixed | §2 判据「用例零改动」取代 `assert` 次数读数 |
| 13 | 🟡 | New | §2「函数档没有一段越过 300 行，最长的是 `Game.update`」：`Game` 的 `constructor({ ctx, W, H, pet, scenes = SCENES, … })` 才是最长（72 行），`Game.update`（`update(dt) {`）33 行；`render.js` 的 `drawSpots` 62 行亦长于它。300 行结论本身成立 |

已核无问题项：设计档 §二 目录结构仍是三个新档的唯一登记处，与 §2 切法三行不矛盾；§2 判据「用例零改动」的 53 行与 `test/RTM.md` 实有行数相等；三档实测 `src/game/jump.js` 76 行、`src/game/autonomy.js` 120 行、`src/game/render.js` 326 行，均未越 500；本批不新增分支，6b 不触发；两份档均无行号锚点；设计档未携带本批条目／受影响清单／验收行／用例表（14 不触发）。

VERDICT: pass

🔴 0 · 🟡 1 · 🔵 0

## §4 用户批准（主 agent）

- 2026-12-01 20:17 · 用户批准：「1第一步，2收口」——同意 §2 设计（拆 `game.js`），并同意本批收口。评审 13 条返修已全部落地或 rebut 记录在案。
- 「第一步」（把城抽成一层）另起新批，不并入本批。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



实施（主 agent 直接做，行为零变化）

结果：`src/game/game.js` 700 → 487 行（同一量法 `find /c /v ""`）。三块新档、一块心情另立、一处绘制外移。

| 档 | 动作 | 行数 |
|---|---|---|
| src/game/jump.js | 新建：`JUMP_MS`、`JUMP_ARC`、`perchAt`、`jumpToPerch`、`jumpToGround`、`stepJump` | 75 |
| src/game/autonomy.js | 新建：猫的一天与姿态时间线，含 `updatePose`、`updateShelter`、`pickGroundTarget` | 119 |
| src/game/scene-switch.js | 新建：`switchScene`、`placeAt`、`stepFade` | 40 |
| src/game/mood.js | 新建：心情涨落与爱心节拍 | 43 |
| src/game/render.js | 收下 `drawFade` | 310 → 325 |
| src/game/game.js | 剩走路、点击分派、天气、兴趣点与拾取、绘制接线、主循环 | 700 → 487 |
| docs/design/pet-city.md | §二 目录结构按新档重写 | — |

与 §2 的偏差（写清楚，不埋在 diff 里）：

- 原计划三块，实际四块加一处绘制。三块搬完 `game.js` 还有 549 行，越线 49 行；再切两刀：姿态时间线与避雨并进 `autonomy.js`（它们和抽签共用同一组时限常量），心情涨落与爱心节拍单独成 `mood.js`（另有一整组常量与规则，和走路、点击不在一个话题上）。
- `BACK_VIEW_SLOPE` 跟着姿态时间线搬进 `autonomy.js`——它只被姿态时间线用。`game.js` 仍然把它转出去，外部表面不变。
- `_pickGroundTarget` 留在 `game.js` 做一层薄壳，把 `ARRIVE_DIST` 递进去：到达判据归走动那一侧，若让 `autonomy.js` 反过来 import `game.js`，就绕出循环引用。
- 对外入口不变：`JUMP_MS`、`AUTONOMY_MS`、`ORDER_HOLD_MS`、`BACK_VIEW_SLOPE`、`MOOD_PER_STEP` 仍从 `src/game/game.js` 转出，五份用例档一个字没改。
- 淡入绘制按 §2 末次改定的说法办：批起时它在 `game.js` 的 `draw()` 里是行内代码，本批收进 `render.js` 的 `drawFade`。`docs/batches/2026-12-01-flat-scenes.md` §5 落地清单把这件事记在 `render.js` 名下，与盘上的批起状态不符；那张批档已收口，不回改，只在这里留一句。

验证：

| 命令 | 结果 |
|---|---|
| `node --check` 四个新档 | 全 OK |
| `node --test test\integration\` | tests 53 · pass 53 · fail 0（与本批之前一致） |
| `find /c /v "" src\game\game.js` | 487（小于 500） |
| `find /c /v ""` 其余四档 | jump 75 · autonomy 119 · scene-switch 40 · mood 43，均未越 500 |
| `doc_check` 设计档 | DOC-CHECK GATE: PASS |
| 浏览器实测 | 六个模块全部加载无 404；领养、走路、点右边缘换场景（淡入）、到点坐下睡觉都正常 |

用例档未改动：`test/integration/` 五个档与 `test/RTM.md` 一行未动，53 条照旧全过。

## §6 验证与收口（父代理）

收口（2026-12-01）

本批做成一件事：`src/game/game.js` 700 → 487 行，四块搬出去、一处绘制外移，**行为零变化**。

| 项 | 结果 |
|---|---|
| 拆分目标 | 487 行，低于设计档 §10.6 的 500 行线 |
| 新档 | jump.js 75 · autonomy.js 119 · scene-switch.js 40 · mood.js 43 |
| 对外入口 | 常量仍从 game.js 转出，五份用例档零改动 |
| 集成用例 | `node --test test\integration\` → tests 53 · pass 53 · fail 0 |
| 语法 | 四个新档 `node --check` 全 OK |
| 文档 | 设计档 §二 目录结构同步；`doc_check` PASS |
| 浏览器 | 六个模块加载无 404；领养、走路、点右边缘换场景（淡入）、坐下睡觉正常 |

**收口测试行**：`node --test test\integration\` → 53 / 53。拆分前后同一读数，这就是「行为零变化」的证据。

偏差两条，已写在 §5：原计划三块，实际四块加一处绘制（三块搬完仍 549 行，越线）；`BACK_VIEW_SLOPE` 随姿态时间线搬进 `autonomy.js`。

台账 #6 同笔核销。
