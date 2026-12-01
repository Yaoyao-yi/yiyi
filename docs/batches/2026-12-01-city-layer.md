# 2026-12-01 · 城这一层
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-01 · 来源 = 来源 = 用户 2026-12-01「1第一步，2收口」——先给「城」这一层结构，另起新批。
> 台账 = #9（— · 归批）。前情 = docs/batches/2026-12-01-split-game.md（拆 game.js，已收口）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-01
批起 sha = 02a5687d9154a458351231d29f9168621219ecb2
<§1 模板占位：本批条目 / 关键判据 / 授权口径>

批起：2026-12-01 · 基线 sha `a610cda`（工作树干净）

讨论：

- 用户 2026-12-01 20:17：「1第一步，2收口」。「第二步」= 收口上一批（拆 `game.js`），同轮做完并冻结，台账 #6 已核销。本批做「第一步」。
- 「第一步」出自用户更早一轮的追问：「你是不是忘了后面还要做几个城市，再做其他宠物」。盘上的实况：城只有井巷一座（3 张图），宠物只有猫一只。
- 需求档 §三 第 4 条要四座城（胡同、山城、水乡、都市），第 2 条要猫狗鸟三只。卡点有两个：素材（每城 3 张写实照片、每宠一套姿态图，得靠出图），以及代码侧少一层「城」。
- 用户选了「第一步」= 先补这层结构。它不依赖任何素材，也是后面三座城与交通工具的共同地基。

范围：

- 做：城的数据容器与读取路径；场景 id 跨城唯一性这道闸；存档记住身在哪座城。
- 不做：三座新城的数据与照片（素材未到）、交通工具（需求九条里未做的那条，另批）、狗与鸟（素材未到）、第二座城的画面。
- 不碰：画面与手感。这一步玩家看不出区别，换来的是「加一座城 = 一个新数据档 + 一行注册」。

## §2 批次任务与设计（主 agent）
**状态行**：设计完成

## 设计

一句话：把「一座城」从「整个 `SCENES` 数组」变成数据里的一层。加一座城 = 新增一个数据档 + index 里一行注册；玩家这一批看不出任何区别。

### 2.1 城的形状

`src/scene/cities/index.js`：

```js
import { jingxiang } from './jingxiang.js';

export const CITIES = [jingxiang];
export const DEFAULT_CITY = jingxiang;

export function cityOf(id) {
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

export function assertUniqueSceneIds(cities) { … }
```

`src/scene/cities/jingxiang.js`：`export const jingxiang = { id: 'jingxiang', name: '井巷', scenes: [ 原有的三个场景对象 ] }`，场景对象逐字搬来。

一城一档的理由：一座城约 165 行（3 张图 + 3 份场景数据）。四座城塞一个档就是 600 多行，改一座城要在别人的段落里穿行。一城一档，加城 = 新档 + 一行注册，互不打扰。

### 2.2 场景 id 的唯一性闸（业务闸，不是防御代码）

盘上的读数：`src/scene/scenes.js` 里巷口那个场景是 `id: 'mouth',`，而 `flatten` 把每个点位记成 `id: \`${sc.id}:${item.id}\``。也就是说，存档里到访次数的键由「场景 id + 点位 id」组成，**场景 id 是唯一隔得开两座城的东西**。

今天只有一座城，`mouth` 只出现一次。第二座城落地时若也写 `mouth`，两城的 `visits` 立刻串成一份——这就是闸要拦的事。

做法：`assertUniqueSceneIds(cities)` 是 `cities/index.js` 导出的纯函数，遍历全部场景的 `id`，重复就抛，消息点名两处与后果。**调用点放在 `src/main.js` 的 `try` 里**，与素材加载走同一条失败路径：数据写错时玩家看到的是页面上那块失败面板，而不是黑屏——设计档 §7.2 第 5 条要的正是这个。

为什么不静默合并：合并等于把数据事故变成一次成功启动，等玩家走到第二座城才发现进度串了。业务错误必须显式失败。

复现办法：把 `jingxiang.js` 复制一份改成第二座城、保留 `mouth`，刷新页面，应看到失败面板点名两处；改回即恢复。

### 2.3 存档记住城

新增 `profile.city`，缺了当 `null`。老档没有这个字段，`null` 落到默认城，不判坏档——写法照抄 `picked` 的先例：后加字段缺了不算坏。

`main.js` 在领养完成时写入 `profile.city = city.id`；启动时用 `cityOf(profile.city)` 取城。

### 2.4 游戏层只换默认值的来源

`Game` 收到的仍然是一个 scenes 数组，只是现在来自 `city.scenes`。`neighborOf` 只在数组内左右走，跨城切换不在本步范围——那是交通工具那条线的事。

`src/game/game.js` 要改一处：构造函数签名里写着 `scenes = SCENES`，而 `SCENES` 这份数据本批搬走了。默认值改由默认城提供——`import { DEFAULT_CITY } from '../scene/cities/index.js'`，签名写成 `scenes = DEFAULT_CITY.scenes`，其余一律不动。

这个默认值删不得：`poi.test.mjs`、`save.test.mjs`、`scene.test.mjs`、`street.test.mjs` 四份用例都是 `new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet })`，不传 `scenes`，靠的正是它。所以本批的解法是「默认值的来源搬家」，不是「把参数改成必填」。

### 2.5 集成用例（CITY 1-1 ~ 1-2）

两条都按 `test/RTM.md` 自己的列写：评估对象、业务可观察结果、服务需求、用例档。本批不动换场景行为（见 2.4），所以没有一条用例落在边缘切换上——那条路已经由 SCENE 4 看着。

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| CITY 1-1 | `cities/index.js` 的 `assertUniqueSceneIds` 与注册表 | 数据里两个场景重名时，加载抛错、消息点名两处；改回不重名则正常进井巷巷口 | 需求「三」第 4 条（四座城，场景 id 不许撞） | `test/integration/city.test.mjs` |
| CITY 1-2 | `normalizeProfile` 与 `cityOf` | 用上一版存档打开，不判坏档、落在井巷、猫在原位；存档已带 `city` 时原样读回；`city` 写成不存在的值时落默认城，不抛 | 需求「四」第 1 条（领养存档不丢） | 同档 |

### 2.6 相对 `test/RTM.md` 的集成增量

- 改写：无。现有断言一条不改；五份用例档只换导入行与 `SCENES` 的来源，断言与期望值一律不动。
- 删除：无。
- 新增：CITY 1-1 ~ 1-2 两行，进新的一节「六、城与存档（`test/integration/city.test.mjs`）」；该节以「运行：`node --test test/integration/city.test.mjs`」收尾，原「六、本表不覆盖的部分」顺延为第七节。

### 2.7 对外入口

`scenes.js` 不再导出 `SCENES`（数据搬走），机制函数 `groundOf`／`toPx`／`clampToGround`／`neighborOf`／`loadSceneImage` 与常量 `SCENE`／`SCENE_EDGE`／`SPOT_RADIUS`／`SPOT_REARM`／`PERCH_HIT` 位置不变。

五份用例档里的 `import { SCENES } from '../../src/scene/scenes.js'` 改成 `import { CITIES } from '../../src/scene/cities/index.js'`，并在文件头补一行 `const SCENES = CITIES[0].scenes;`。

### 2.8 受影响文件（机读清单）

**受影响文件（机读清单）**

| 档 | 分拆方案 | 行数 |
|---|---|---|
| src/scene/cities/jingxiang.js | 新建：井巷三个场景的数据，从 `scenes.js` 逐字搬来 | 新 |
| src/scene/cities/index.js | 新建：注册表、默认城、取城、唯一性闸 | 新 |
| src/scene/scenes.js | 搬出场景数据，只留机制 | 246 |
| src/game/game.js | 只改 import 与构造函数默认值的来源（`scenes = DEFAULT_CITY.scenes`） | 487 |
| src/main.js | 按存档取城加载该城的场景；在 `try` 里调用唯一性闸 | 126 |
| src/game/save.js | 新增 `city` 字段，缺省 null，不判坏档 | 138 |
| test/integration/city.test.mjs | 新建：CITY 1-1 ~ 1-2 | 新 |
| test/integration/walk.test.mjs | 只改导入行与 `SCENES` 来源 | 270 |
| test/integration/scene.test.mjs | 只改导入行与 `SCENES` 来源 | 133 |
| test/integration/poi.test.mjs | 只改导入行与 `SCENES` 来源 | 120 |
| test/integration/save.test.mjs | 只改导入行与 `SCENES` 来源 | 209 |
| test/integration/street.test.mjs | 只改导入行与 `SCENES` 来源 | 272 |
| test/RTM.md | 新增「六、城与存档」一节与 CITY 两行，原第六节顺延为第七 | 93 |
| docs/design/pet-city.md | 落地七处：§二 目录结构；§五 城的形状，含 §5.1 开头「场景数据写在 `src/scene/scenes.js`」改指新位置；§5.5 落脚点时间线补「自己跳上去 5 秒、玩家点上去 12 秒」；§5.5／§5.6 的测试行只留用例编号、删掉括号里的预期；§7.1 补第六个用例档；§8.1 的「（`src/scene/scenes.js`）」改指新位置；§9.2 存档表补 `city` 与 `picked` 两行、`visits` 行补键形「场景id:点位id → 次数」、读取规矩补第四条，§10.4 改成交叉引用 | 488 |

行数取数：`find /c /v ""`（含空行与注释，末行计入），量自批起快照 `a610cda` 的工作树（该快照后源码与用例零改动，只有批档在变）。`find` 与 `read` 的计数差一行（末行换行），全表统一用 `find`。本仓没有 `docs/core/design/DOC-CHECK.md`，`countContentLines` 无从查定义，故用上面这个量法并在此写明。

### 2.9 依赖方向

箭头读法 = 「左边被右边导入」。`cities/jingxiang.js`（纯数据，零 import）被 `cities/index.js` 导入；`cities/index.js` 被 `scenes.js`、`main.js`、`game.js` 导入；`main.js` → `game.js` 这条既有边不变。无环：`cities/index.js` 只导入 `jingxiang.js`，不回头。

### 2.10 最近先例

`docs/batches/2026-12-01-split-game.md` §2：把「什么时候动」「怎么跳」「怎么换场景」从 `game.js` 切成独立档，数据与机制分离。

对齐：同一手法——机制留原处，数据搬走进自己的档。偏离：那次是纯搬迁、行为零变化；本批多一道运行期闸（场景 id 唯一性），数据写错时会拒绝启动。这是业务约束，不是行为漂移。

### 2.11 既有件三问

- 已有「城」这一层吗：none found。全仓搜 `city`，只有存档键名 `petcity.save.v1` 里的字符。
- 场景数据现在在哪：`src/scene/scenes.js` 的 `SCENES` 常量，唯一一份。本批搬走，不重写。
- `neighborOf` 能复用吗：existing and reusable。它只在传入的数组内左右走，正是本步要的语义。

### 2.12 调研记录

仓库外没有可引的一手资料：这是本仓自己的数据分层，没有外部标准能对。仓库内依据是设计档 §五「一城由几张图组成」与 §9.2 的存档契约。

### 2.13 分档结论

逐档结论（行数见 2.8）：`scenes.js` 246 行，搬出场景数据后约 90 行；`jingxiang.js` 约 165 行；`index.js` 约 50 行；`game.js` 487 行只动 import 与一处默认值；`main.js` 126、`save.js` 138；五份用例档 120～272 行；`RTM.md` 93、设计档 488。**没有任何一档越过 500 行线**。函数档同样无跨线：新增四个函数都短于 30 行，被改的两处都在函数签名与模块头部。

### 2.14 验收

| 判据 | 怎么验 |
|---|---|
| 场景 id 唯一性闸真会拦 | `node --test test\integration\city.test.mjs` 的 CITY 1-1 绿；把假城的 id 改成不重复，该断言必须转红 |
| 老存档不被判坏 | CITY 1-2 绿；去掉 `normalizeProfile` 里对 `city` 的宽容处理，该断言转红 |
| 玩家看得见的行为不变 | 改写面逐档跑：`walk`／`scene`／`poi`／`save`／`street` 五档各跑一次 `node --test`，全绿且断言一条未改；新增的 `city.test.mjs` 单独跑。整目录那一次留给收口（53 条基线不变） |
| 场景数据一处不多一处不少 | 搬前读数：spots 6、perches 6、sparrows 4（巷口 2／1／1，巷中 2／2／2，巷尾 2／3／1）；搬后在 `jingxiang.js` 上同数 |

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | §2.4「`src/game/game.js` 一行不动」对 §2.7「`scenes.js` 不再导出 `SCENES`（数据搬走）」；`src/game/game.js` 的 import 表 `SCENE, SCENES, SCENE_EDGE, …` 与构造签名 `scenes = SCENES`；poi／save／scene／street 四个用例档的 `new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet … })` 全靠这个缺省值；§2.8 受影响表无 `src/game/game.js` |
| 2 | 🟡 | New | §2.2「两座城各有一个叫 `mouth` 的场景，键就撞」；盘上只有一座城，`src/scene/scenes.js` 的场景 `id: 'mouth'`，键格式见 `flatten` 的 `id: `${sc.id}:${item.id}`` |
| 3 | 🟡 | New | §2.5 表头「用例 ｜ 断言」；`test/RTM.md` §一 表头「用例编号 ｜ 评估对象 ｜ 业务可观察结果 ｜ 服务需求 ｜ 用例档」 |
| 4 | 🟡 | New | §2.14「`node --test test\integration\` 全绿，且现有断言一条未改」 |
| 5 | 🟡 | New | §2.8 行数列五处「—」；§2.13「都远低于 500 行线」只点名三档（spot-check：`scene.test.mjs` 现盘 134 行，表记 128；批起快照 `a610cda` 本轮无从核对） |
| 6 | 🟡 | New | 设计档 §9.2 存档字段表六行（`v`／`name`／`adoptedAt`／`visits`／`mood`／`walked`），无 `picked`；§10.4「`picked` 是存档新增字段。读取规矩补一条」 |
| 7 | 🟡 | New | 设计档 §5.5「3 秒才睡，5 秒跳下来」对 §5.6「玩家点上去的按上面那条待 12 秒」；`walk.test.mjs` 的 PET 1-18 用 `ORDER_HOLD_MS` |
| 8 | 🟡 | New | 设计档 §7.1「用例编号与逐条的预期结果由 `test/RTM.md` 拥有」对 §5.5「测试：PET 1-14 到 1-18（跳上去…）」「测试：SCENE 7（…）」 |
| 9 | 🟡 | New | §2.8「docs/design/pet-city.md ｜ §二 目录结构、§五 城的形状、§9.2 存档字段」未含设计档 §7.1「五条命令」 |
| 10 | 🔵 | New | §2.2「在模块加载时跑一次 `assertUniqueSceneIds(CITIES)`」对 `src/main.js` 的 `try { … await main(); … } catch (err) { fail(err); }`；设计档 §7.2 第 5 条「而不是黑屏」 |
| 11 | 🔵 | New | 本轮无 `## Project Standards` 段、无 AGENTS.md、无文档地图；`PROJECT-MANIFEST.json` 的 `docRoot` 只给目录（`docs/design`／`docs/requirements`／`docs/batches`） |

VERDICT: changes-required
计数：🔴 1 · 🟡 7 · 🔵 2（共 10 项，均 New）

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | §2.4「`src/game/game.js` 要改一处」+ §2.8 表行「只改 import 与构造函数默认值的来源（`scenes = DEFAULT_CITY.scenes`）」；代码侧 `src/game/game.js` 的 `scenes = SCENES` 与四个用例档的 `new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet … })` 与 §2.4 所述一致 |
| 2 | 🟡 | Fixed | §2.2「盘上的读数：`src/scene/scenes.js` 里巷口那个场景是 `id: 'mouth',`」+「复现办法：把 `jingxiang.js` 复制一份改成第二座城、保留 `mouth`，刷新页面」 |
| 3 | 🟡 | Fixed | §2.5 表头「用例编号 ｜ 评估对象 ｜ 业务可观察结果 ｜ 服务需求 ｜ 用例档」 |
| 4 | 🟡 | Fixed | §2.14「改写面逐档跑：`walk`／`scene`／`poi`／`save`／`street` 五档各跑一次 `node --test`」+「整目录那一次留给收口」 |
| 5 | 🟡 | Fixed | §2.8 每行有形数（246／487／126／138／270／133／120／209／272／93／488），§2.13「**没有任何一档越过 500 行线**」；抽查最大 488 行，结论成立 |
| 6 | 🟡 | Fixed | §2.8 设计档落地「§9.2 存档表补 `city` 与 `picked` 两行、读取规矩补第四条，§10.4 改成交叉引用」 |
| 7 | 🟡 | Fixed | §2.8 设计档落地「§5.5 落脚点时间线补「自己跳上去 5 秒、玩家点上去 12 秒」」 |
| 8 | 🟡 | Fixed | §2.8 设计档落地「§5.5／§5.6 的测试行只留用例编号、删掉括号里的预期」 |
| 9 | 🟡 | Fixed | §2.8 设计档落地「§7.1 补第六个用例档」 |
| 10 | 🔵 | Fixed | §2.2「**调用点放在 `src/main.js` 的 `try` 里**，与素材加载走同一条失败路径」 |
| 11 | 🔵 | Accepted | 本轮仍无 `## Project Standards` 段、无 AGENTS.md、无文档地图 |
| 12 | 🟡 | New | §2.5 CITY 1-2「需求「四」第 5 条（点左右边缘换场景）」；需求档 §四 第 5 条是「宠物自己会动：没人管的时候跳上高处、四处走走」，换场景归 §三 第 7 条；其业务可观察结果与 RTM「SCENE 4 ｜ 已经是最后一站，再点右边缘 ｜ 不切换，留在当前这张」同一条 |
| 13 | 🟡 | New | §2.6「新增：CITY 1-1 ~ 1-3 三行」、§2.8「test/RTM.md ｜ 新增 CITY 三行」；RTM 每节以「运行：`node --test test/integration/scene.test.mjs`」收尾，三行无归属小节 |
| 14 | 🟡 | New | 设计档 §8.1「兴趣点写在场景数据里（`src/scene/scenes.js`）」；§2.8 设计档落地六处未含 §八，§5.1「场景数据写在 `src/scene/scenes.js`：」只在「§五 城的形状」改写该句时才被覆盖 |
| 15 | 🟡 | New | 设计档 §9.2「`visits` ｜ 每个兴趣点的到达次数，`id → 次数`」对 §5.5「次数按「场景:点位」记进存档」；代码 `game.js` 的 `flatten` 用 `id: \`${sc.id}:${item.id}\`` |
| 16 | 🔵 | New | §2.9「`main.js` → `game.js`（不变）。无环。」对 §2.4「`import { DEFAULT_CITY } from '../scene/cities/index.js'`」 |
| 17 | 🔵 | New | §2.1「export const DEFAULT_CITY_ID = jingxiang.id;」，§2 其余部分无消费者 |
| 18 | 🔵 | New | §2.5 CITY 1-1「打开页面停在失败面板并点名两处，不静默启动」对用例档 `test/integration/city.test.mjs`（node 下无 DOM 面板） |

VERDICT: pass
计数：新增 🔴 0 · 🟡 4 · 🔵 3（共 7 项）；上轮 10 项 Fixed 9（含唯一 🔴）· Accepted 1

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | pet-city.md §10.3 避雨点表「`post`（屋檐下）」对 §5.1「shelter: { x, y },」；代码侧 autonomy.js `toPx(game.scene.shelter)`，数据侧 jingxiang.js 只有 `id: 'postbox'` |
| 2 | 🟡 | New | cities/index.js `cityOf` 的 `?? DEFAULT_CITY`；save.js `city: typeof raw.city === 'string' ? raw.city : null`；D 档 §9.2 `city` 行只写 null 一支 |
| 3 | 🔵 | New | main.js「素材加载失败，游戏没有启动。」对同文件注释「数据写错时玩家停在那块失败面板上」 |
| 4 | 🔵 | New | game.js `flatten` 注释「把三个场景里同名的列表摊平」 |
| 5 | 🔵 | New | save.js 文件头「三条规矩（设计档 9.2）」对 D 档 §9.2「读取四条规矩」 |

VERDICT: pass
计数：🔴 0 · 🟡 2（均非 must-fix，可选） · 🔵 3

## §4 用户批准（主 agent）

**用户批准**：2026-12-01 20:37，原话「收口和提交」——批准本批收口，并要求同时提交到版本库。

批准对象：§2 的城这一层设计（城的注册表、场景 id 跨城唯一性闸、存档加 `city` 字段），§5 的实施结果，以及 §3 代码评审的结论。批准同时覆盖 §2.8 落地清单里设计档的七处改指，落地时按实际需要扩到十三处（§10.4 与 §9.2 是同一套存档规矩的两份副本，一并收口到 §9.2 处指向）。

用户批准前已看过并确认的两件事：`src/game/pickups.js` 与 `src/game/sparrows.js` 只改了注释文字（原注释写「位置写在 scene/scenes.js」，搬完失真）；全量用例 55 条通过、基线 53 条一条不少。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施记录（coder · 2026-12-01）

**一句话**：一座城成了一个数据档（`cities/jingxiang.js`）+ 一行注册（`cities/index.js` 的 `CITIES`）；场景数据从 `src/scene/scenes.js` 逐字搬走、机制留在原处；场景 id 跨城唯一性这道业务闸在 `src/main.js` 的启动流程里跑。

**改了哪些档**（行数 = `find /c /v ""`，与本批 §2.8 同一量法）

| 档 | 前 → 后 | 改了什么 |
|---|---|---|
| `src/scene/cities/jingxiang.js` | 新 → 188 | 井巷一座城：`{ id, name, scenes }`，三个场景对象从 `scenes.js` 逐字搬来 |
| `src/scene/cities/index.js` | 新 → 43 | 注册表 `CITIES`、`DEFAULT_CITY`、`cityOf(id)`、业务闸 `assertUniqueSceneIds(cities)` |
| `src/scene/scenes.js` | 246 → 69 | 搬出 `SCENES`，只留常量与机制函数；不再导出 `SCENES` |
| `src/game/game.js` | 487 → 488 | 只两处：import 表去掉 `SCENES`、加 `DEFAULT_CITY`；签名 `scenes = SCENES` → `scenes = DEFAULT_CITY.scenes` |
| `src/game/save.js` | 138 → 141 | `emptyProfile()` 加 `city: null`；`normalizeProfile` 宽容读取并原样返回 `city` |
| `src/main.js` | 126 → 133 | 跑唯一性闸、`cityOf(profile.city)` 取城加载、领养完成时写入 `city` |
| `test/integration/city.test.mjs` | 新 → 73 | CITY 1-1、CITY 1-2 |
| `test/integration/walk.test.mjs` | 270 → 273 | 只改导入行 + `const SCENES = CITIES[0].scenes;` |
| `test/integration/poi.test.mjs` | 120 → 123 | 同上 |
| `test/integration/save.test.mjs` | 209 → 212 | 同上 |
| `test/integration/scene.test.mjs` | 133 → 136 | 同上 |
| `test/integration/street.test.mjs` | 272 → 275 | 同上 |
| `test/RTM.md` | 93 → 102 | 新增「六、城与存档」（CITY 1-1／1-2 两行 + 运行行），原「六、本表不覆盖的部分」顺延为七 |

**既有断言一条未改的证据**：`git --no-pager diff -U1 test/integration/` 的五个 hunk 全部落在文件头的导入区——只有 `SCENES` 从 `scenes.js` 的导入里拿掉、加一行 `import { CITIES } from '../../src/scene/cities/index.js';` 与一行 `const SCENES = CITIES[0].scenes;`，断言与期望值零改动。逐档用例数与基线相同：walk 18／poi 6／save 9／scene 9／street 11 = 53。

**业务闸**

- 调用点：`src/main.js` 的 `main()` 里 `assertUniqueSceneIds(CITIES);`。该函数由文件末尾的 `try { await main(); } catch (err) { fail(err); }` 包住，所以撞名与素材加载失败走同一条路：停在失败面板，不静默启动、不带着串掉的进度继续玩。
- 实现：`assertUniqueSceneIds(cities)` 遍历每座城的每个场景 id，重复即抛，消息点名两处（城名 + 场景名）与后果；不合并、不改名。
- 错误消息样例（两座城各有一个 `mouth`，实跑）：

```text
场景 id 重复：「mouth」在「井巷」的「巷口」和「水乡」的「桥头」里各有一份。存档按「场景id:点位id」记到访次数，重名会把两座城的进度串成一份。
```

**搬前搬后点数对照**

搬法校验：把 `git show HEAD:src/scene/scenes.js` 的 `SCENES` 与 `jingxiang.scenes` 做 `assert.deepStrictEqual` → 相等（逐字搬移，不是重写）。

| 项 | 搬前 | 搬后 |
|---|---|---|
| 场景 id | mouth／mid／end | mouth／mid／end |
| spots | 6（2／2／2） | 6（2／2／2） |
| perches | 6（1／2／3） | 6（1／2／3） |
| sparrows | 4（1／2／1） | 4（1／2／1） |
| pickups | 8（3／3／2） | 8（3／3／2） |
| 数据内容 | — | `deepStrictEqual` 与搬前快照相等 |

**验收六条实测**

① `node --test test\integration\` → `ℹ tests 55`／`ℹ pass 55`／`ℹ fail 0`（基线 53 条一条不少，新增 city 两条另计）。

② `node --test test\integration\city.test.mjs` → `ℹ tests 2`／`ℹ pass 2`／`ℹ fail 0`。

③ 红侧（把 CITY 1-1 里假城的场景 id 由 `'mouth'` 改成 `'fake-mouth'`，即不重名）：

```text
✖ CITY 1-1 两个场景重名时必须抛，消息点名两处；不重名则正常进井巷巷口 (1.5642ms)
  AssertionError [ERR_ASSERTION]: Missing expected exception.
ℹ tests 2 / ℹ pass 1 / ℹ fail 1
```

改回后复跑：`✔ CITY 1-1 …`／`ℹ tests 2`／`ℹ pass 2`／`ℹ fail 0`。

④ `node --check` 十二个改动过的档全部 `CHECK-OK`：`src/scene/cities/jingxiang.js`、`src/scene/cities/index.js`、`src/scene/scenes.js`、`src/game/game.js`、`src/game/save.js`、`src/main.js`、`test/integration/city.test.mjs` 与五份既有用例档。

⑤ 全仓 grep `SCENES`：`src/` 里 0 处（`src/scene/scenes.js` 不再导出 `SCENES`，`src/game/game.js` 的默认值来源是 `DEFAULT_CITY.scenes`）；`tools/` 0 处；`test/integration/` 只有五档各自的 `const SCENES = CITIES[0].scenes;` 与既有断言里对它的读取。

⑥ 搬后同数（表见上）：spots 6、perches 6、sparrows 4，场景 id 仍为 mouth／mid／end。

**备注**：工作树里 `docs/batches/2026-12-01-split-game.md` 在我开工前已处于修改状态，本笔未碰它；本笔未做 git 提交，提交由主 agent 做。

**清单外顺带修的两处（原因）**：`src/game/pickups.js` 与 `src/game/sparrows.js` 的注释「位置是地图数据，写在 scene/scenes.js 里」被本笔搬移弄失真（数据已不在那儿），改成指向 `scene/cities/jingxiang.js`。只动注释、行为零变化；改后两档 `node --check` OK，整目录 55 条仍全绿。

## §6 验证与收口（父代理）

**收口结论**：城这一层落地。一座城 = 一个数据档（`src/scene/cities/jingxiang.js`）+ 一行注册（`cities/index.js` 的 `CITIES`）；场景数据从 `src/scene/scenes.js` 逐字搬走，机制留在原处；场景 id 跨城唯一性这道闸在 `src/main.js` 的启动流程里跑——写重了就停在失败面板、点名那两处，不带着串掉的进度继续玩。存档加 `city` 一个字段，老档缺了按「没记过」落默认城，不判坏档。

**收口测试行**：`node --test test\integration\` → 55/55 通过（基线 53 条一条不少，新增 CITY 1-1／CITY 1-2 两条）；`doc_check` 设计档 + RTM → PASS。

**评审**：设计评审 3 轮（第 1 轮 1 🔴 + 7 🟡 + 2 🔵，唯一 🔴 是「`game.js` 一行不动」与「`scenes.js` 不再导出 `SCENES`」自相矛盾；第 2 轮 pass，新增 4 🟡 + 3 🔵 全部返修）。代码评审 1 轮 pass：0 🔴 · 2 🟡 · 3 🔵，5 条全部处置——

- §10.3 的避雨点表改成字段指向（原表列的 `post`／`eave`／`stone` 在数据里根本不存在，写的还是「点位」形状，而 `shelter` 是归一化坐标）
- §9.2 的 `city` 行补「不认识的城 id 同样落默认城」
- 失败面板首句改成中性的「游戏没有启动。」，原来把数据自检的报错说成素材事故；连带 §7.2 第 5 条改成「报错面板 + 错误那句点名改名后的那张图」
- `game.js` 的 `flatten` 注释去掉写死的「三个场景」
- `save.js` 文件头补第四条规矩

**设计档改动**：§2.8 列的七处改指，落地时扩到十三处（§10.4 与 §9.2 本是同一套存档规矩的两份副本，收口到 §9.2 一处指向）；本轮评审再动三处（§7.2 第 5 条、§9.2 `city` 行、§10.3 避雨段）。

**本批新债 1 条**：台账 #10 —— 不认识的城 id 静默落默认城，且这份 id 被原样写回存档、永不自愈，原城的到访与小物件不显示也无提示。城只一座时无影响，第二座城或城被改名时才咬人；做 #7 时一并定回写策略。

**清单外动过的地方**：`src/game/pickups.js` 与 `src/game/sparrows.js` 的注释原写「位置写在 scene/scenes.js」，数据搬走后失真，只改了指路文字，零行为变化。

**没做**：城与城之间的移动（交通工具）与另外三座城都不在本批，本批只把「城」这一层抽出来并加闸。
