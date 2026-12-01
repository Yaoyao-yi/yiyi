# 2026-12-02 · 分享图行程线
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-02 · 来源 = 用户裁定：上传前问「多城合成怎样表现、效果会更好吗、工作量大不大」，拆成两条读法（A 无缝连城 / B 分享图行程线）后选 B；没去过的城「按建议」画成暗的。。
> 台账 = #13（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-02
批起 sha = 55c6a28e510c65bf8e1bafce4418f37ccb586e50
**讨论（2026-12-02）**

起因：部署到公网之前，用户问了两个问题——「多城合成怎样表现，效果会更好吗？工作量大不大」与「上传后部署是以什么格式部署的，别的电脑手机怎么玩」。

部署那个问题已在对话里答完，不产生本批条目：部署形态是原样的静态目录树（`index.html` 加 `src/` 加 `assets/`，约 8.7 MB），没有构建、没有服务端。不传场景原图（`assets/scenes/_source`，58 MB，游戏一张都不读）与宠物素材里的 `.webp` 源图——三份 `pet.json` 逐条查过，姿态全部指向 `.png`。

第一个问题拆成两条读法，用户选 B：

| 读法 | 做法 | 代价 | 结论 |
|---|---|---|---|
| A 无缝连城 | 走到城边缘直接进下一座城，取消「站点 → 选城 → 黑屏 1.2 秒」 | 四座城的照片边缘接不上（胡同口／地下站台／河埠头／立交桥），要好看得配过渡美术；跨城仍要异步加载；`TRANSIT` 六条用例全部改写；拆掉刚验过的交通工具系统 | 不做 |
| B 分享图行程线 | 分享图底部加一条四站线，去过亮、没去过暗、当前加重 | 存档加一个 `cities` 字段；半天 | **本批** |

关键判据

- **数据不从 `visits` 反推**：`visits` 只记玩家真走到过的点，进了一座城却没碰过任何点，那座城在那里没有痕迹；反推还得把 `场景id:点位id` 拆开对回城，多一道容易错的映射。（这条第一版写错了前提——说「键是点位 id、没有跨城唯一性校验」，实际键带场景前缀、场景 id 有闸；设计评审第 1 轮第 3 条指出后改掉，结论不变、理由换过）
- **老存档不回填**：缺 `cities` 当空数组，图上只有当前城亮；换一次城补一条，往后自然补齐。理由同 `city` 与 `pet`：不编数据、不猜。
- **没去过的站也要画**（用户「按建议」）：四站都在，未去的压暗。只画去过的，读者看不出还剩几座没走。
- **站序按 `CITIES` 注册顺序**：按首次到访顺序就得再记一份顺序，多一处状态多一处漂。

授权口径：用户「按建议」= 批准开批。§4 的批准在实施前单独落。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 本批覆盖

分享图（设计档 §十一）在三行文字下面加一条四站行程线：四座城按注册顺序横排，去过的实心亮色、没去过的空心压暗、当前所在城加重。为此存档新增 `cities` 字段：领养时写第一座，换城到站时追加。

批外不做：无缝连城（读法 A，理由见 §1）、到访次数与日期、超过四座城（`CITIES` 就四座，全画）。

### 设计档落点

- 新增 §11.7「行程线」：数据来源、版式与颜色、没去过的压暗。
- §11.1 入参表加 `stops` 一项，写明它由调用方算好——分享模块不认识城市注册表。
- §9.2 存档表加 `cities` 一行，宽容口径同 `city` 与 `pet`。
- §7.2 人眼验收那条「存一张图」补一句：换过城之后再存，行程线上多亮一站。
- §7.1 三条命令的覆盖面各补一类：`city.test.mjs` 添 `stopsOf` 四站与当前站，`share.test.mjs` 添行程线三态与底边留白，`save.test.mjs` 添 `cities` 字段的写入与类型判定。
- 覆盖范围表第 9 条那句补「含一条行程线」。

### 机制设计

**存档字段 `cities: string[]`**

- `emptyProfile()` 返回 `cities: []`。
- `adoptProfile()` 写 `cities: [cityId]`；领养必然写下第一座。
- 换城到站追加：`transit.js` 里 `game.profile.city = dest.id` 旁边调 `pushCity(game.profile, dest.id)`；`pushCity` 放 `src/game/save.js`，与 `adoptProfile` 同一处（改 profile 的写入口都在这里，导出），已在数组里就不加，来回换城不重复。
- `normalizeProfile` 口径：缺失 → `[]`；不是数组、或元素不是字符串 → 判坏档；不认识的城 id 原样留着（与 `city` 同一条：删掉就毁掉唯一的还原线索），绘制时按 `CITIES` 匹配，不认识的自然不出现。

**纯函数 `stopsOf(cities, currentCityId)`**（放 `src/scene/cities/index.js`）

返回 `[{ id, name, visited, current }]`，顺序 = `CITIES` 注册顺序，长度恒等于 `CITIES.length`。

- 先把入参过一遍 `cityOf`：`const currentId = cityOf(currentCityId).id`——`null`（老存档）与不认识的 id 都落默认城，口径同 §9.2。不这么做，老存档会画出四个黑点、一个当前站都没有，而同一张图的上方文字却是「井巷」。
- `visited = cities.includes(id) || id === currentId`——当前城永远算去过。
- `current = id === currentId`。
- `cities` 里不认识的 id 忽略；重复项不影响结果。

**绘制**

`composeShare` 的入参加 `stops`（算好的数组），签名变成十一个成员。

| 项 | 值 |
|---|---|
| 点与连线的 y | 1786 |
| 城名基线 | 1826，`400 34px` |
| 点的横坐标 | 156 / 412 / 668 / 924 |
| 连线 | `rgba(185,199,214,0.35)`，2 像素，画在点之前 |
| 去过 | 实心 `#e8eef6`，半径 7 |
| 没去过 | 空心描边 2 像素 `#7c8b9c`，半径 7 |
| 当前 | 半径 9，`#f4f8fc` |
| 标签 | 画在点上、居中；色同该点 |

底边余量：基线 1826 加上下伸约 9 像素，距 1920 还有 85 像素，不少于 70。

端点留白：四座城的名字都是两字，34 像素字号下半宽 34 像素；最左标签中心 156 左沿 122，最右中心 924 右沿 958，两端都在 96–984 之内。

**为什么是 156–924 而不是 96–984**：两端各让出半个标签宽，否则首个标签压到左界、末个越出右界。

**`stops` 必须是四站数组**：少给或长度不对都直接抛，与缺场景图同一条规矩——`composeShare` 是纯函数，任何调用方都可能少传，而版式把四个点的横坐标钉死了。文案 `'分享图缺行程线：stops 应为四站数组'`，与另两条一样在画第一笔之前抛。

**调用侧**：`main.js` 生成分享图时算 `stopsOf(profile.cities, profile.city)` 传给 `composeShare`；`profile` 就是 `game.profile`。`profile.city` 原样传——解析在 `stopsOf` 里面（见上），调用侧不再包一层 `cityOf`。

### 既有用例的改法

行程线多画四个城名，等于改变了图上的文字集合；`stops` 又是一个新的必填入参。两条旧断言按字面会红，**判据收窄、不删除**，另有一条要补进第三种情况：

- SHARE 3 ⑧「图上该有三行字」改成「前三笔是那三行字」：仍然钉住三条基线 1610 / 1672 / 1730 与左起 96，另加「行程线标签的基线是 1826」。原来的「恰好三条」不再成立，也不该再成立。
- SHARE 5 末句「换了城，图上还留着井巷」改成钉住那句该变的：「城与心情」那行与心情话里不能再出现井巷。行程线上井巷本来就是一站，写死「整张图不许出现井巷」会把这个功能判成 bug。
- SHARE 4「分享模块的入参校验」原来只钉「空场景图或缺宠物」，补第三种：少给 `stops` 也抛、点名缺行程线。它本来就是管入参校验的那条，新增的必填项不归它管就没有别的用例管了。

### 最近先例与调研证据

最近先例 = `src/game/transit.js` 的 `destinationsOf`（设计档「十、交通工具」记的就是这套）：同样从 `CITIES` 算一份列表交给界面，界面只负责画。对齐：都按注册顺序出列表、都不在界面里判断城。偏离：`destinationsOf` 给的是「可去哪儿」，四座城一视同仁；`stopsOf` 要三态（去过／没去过／当前），所以多一个 `cities` 入参。理由：同一份注册表，两种问题。

调研证据：查了 `src/game/save.js`、`src/game/transit.js`、`src/game/world.js`、`src/game/game.js`、`src/scene/cities/index.js`、`src/share/index.js`、`test/RTM.md`，以及集成用例目录下的八个档。`index.publicRepos` 为空，没有可查的公开源档。

### 现成件三问

| 名字 | 在哪 · 原名照抄 · 谁 |
|---|---|
| `stopsOf` | `existing: src/game/transit.js` 的 `destinationsOf`——同样从 `CITIES` 算一份交界面 |
| `cities` 字段 | `existing: src/game/save.js` 的 `picked`——同样是数组、同样「缺了当没记过，类型不对判坏档」 |
| `pushCity` | `none found`——仓内没有「追加且去重」的先例，照 `visits` 的写法定名 |
| 圆点 | `existing: src/share/index.js` 里影子那段 `ctx.ellipse` 的 fill 与 stroke 用法 |
| 连线段 | `none found`——没有画线先例，用 `moveTo` / `lineTo` / `stroke` |

### 集成用例增量

`test/RTM.md` 的「三、领养、存档与心情」末尾加一行、「六、城与存档」末尾加一行、「九、存一张图」末尾加两行；五列与现表一致。`stopsOf` 是 `cities/index.js` 的纯函数，按 RTM 既有分工归 `city.test.mjs`（CITY 1-x 那一族都验这个模块），画笔留给 `share.test.mjs`。

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| SAVE 1-10 | 存档 × 行程线记录（`cities`） | 老存档没有这个字段时能正常打开，当没记过；字段类型不对判坏档；领养写入第一座城；重复追加不产生重复项；老存档 `city` 为 `null` 时 `cities` 仍是空数组 | 需求「四」第 9 条 | test/integration/save.test.mjs |
| CITY 1-8 | `stopsOf` × 城的注册表与存档的 `cities` | 四站顺序固定（注册顺序，不是到访顺序）；`cities` 里有的算去过、其余不算；当前城永远算去过——`city` 为 `null` 的老存档与不认识的城 id 都落到井巷，不出现「四站全暗、没有当前站」；`cities` 里不认识的 id 不影响结果 | 需求「四」第 9 条 | test/integration/city.test.mjs |
| SHARE 6 | 分享模块 × 算好的 `stops` | 换过城之后再去存图，行程线上多亮一站；去过的画成实心、没去过的空心压暗、当前那座最亮（三态各自落成什么画法） | 需求「四」第 9 条 | test/integration/share.test.mjs |
| SHARE 7 | 分享模块 × 行程线版式 | 四个点与城名画在三行文字下面，横坐标等距、城名居中对齐；底边留白不少于 70 像素，最后一个城名不被画幅裁掉 | 需求「四」第 9 条 | test/integration/share.test.mjs |

本批不删除任何既有用例；SHARE 3 与 SHARE 5 各收窄一条断言，SHARE 4 补进第三种入参缺失，理由见上一节。

玩家入口仍然是「进游戏 → 存一张图」那一个，由设计档 §7.2 的人眼走查覆盖；四条用例的执行入口都是直接调纯函数与 `composeShare`，不经过界面。

### 受影响文件（机读清单）

```text
| 档 | 分拆方案 | 行数 |
|---|---|---|
| src/share/index.js | — | 134 |
| src/scene/cities/index.js | — | 58 |
| src/game/save.js | — | 137 |
| src/game/transit.js | — | 198 |
| src/main.js | — | 310 |
| test/integration/share.test.mjs | — | 233 |
| test/integration/save.test.mjs | — | 188 |
| test/integration/city.test.mjs | — | 373 |
| test/RTM.md | — | 119 |
| docs/design/pet-city.md | — | 422 |
```

行数取批起快照 `55c6a28` 的 `countContentLines`（去空行与纯空白行）。十档都在 500 的设计时线以下，第二列一律「—」。

### 验收对照

| 需求 | 玩家能看到什么 | 用例 |
|---|---|---|
| 图能看出走过几座城 | 换过城之后存图，行程线上多亮一站，没去过的灰着 | SHARE 6 |
| 四座城都在图上 | 图底一行四个城名，横坐标等距、居中对齐，不被画幅裁掉 | SHARE 7 |
| 老存档照样能出图 | 用旧存档打开，图照出，只有当前城亮 | CITY 1-8 |
| 行程线不压别的 | 在三行字下面，底边留白不少于 70 像素 | SHARE 7 |

实施轮跑 `node --test test/integration/share.test.mjs test/integration/save.test.mjs test/integration/city.test.mjs`；全量与 RTM 的核对留给收口行，不在实施轮重跑。

### 关键决策

- **不从 `visits` 反推**：它只记真走到过的点，进了城没碰点就查不到；而且键是 `场景id:点位id`，反推要把键拆开对回城，多一道易错的映射。
- **老存档不回填**：缺字段当空，只亮当前城；换一次城补一条。不编数据。
- **没去过的站画出来**（用户裁定）：只画去过的，读者看不出还剩几座没走。
- **站序按注册顺序**：按到访顺序要再记一份顺序，多一处状态多一处漂。
- **`stops` 必填、缺了抛**：与缺场景图同一条，纯函数的边界要自己守住。
- **分享模块不认识城市注册表**：`stopsOf` 放 `cities/index.js`，`composeShare` 只吃算好的数组，用例能分别断言纯函数与画笔。
- **两条旧断言收窄而不删**：功能改变了图上该有什么，判据要跟着改，但不能一删了之。

### 上抛项

无。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | New | §2「调用侧」 `stopsOf(profile.cities, profile.city)` × §9.2 `city` 行「也不回写」× §11.7「老存档只有当前城亮」——老档 `city: null` 时四站全暗、当前城不亮，与图上那行文字（`cityOf` 落默认城）自相矛盾；SAVE 1-10 的结果格不覆盖行程线 |
| 2 | 🟡 | New | §11.7「井巷、体坎、河埠头、环线」vs `src/scene/cities/tikan.js`「name: '梯坎'」与 `hebu.js`「name: '河埠'」；「河埠头」是 `hebu.js` 的场景名 |
| 3 | 🟡 | New | §11.7「`visits` 的键是点位 id」vs §9.2「`场景id:点位id → 次数`」与 `transit.js` 的 `flatten`「id: `${sc.id}:${item.id}`」——不采纳该结论的理由写错，结论本身可用别的理由成立 |
| 4 | 🟡 | New | §2「机制设计」只写「`transit.js` 里 … 旁边调 `pushCity(game.profile, dest.id)`」，未给 `pushCity` 的归属模块；对照 §11.7 对 `stopsOf` 明写「在 `src/scene/cities/index.js`」 |
| 5 | 🟡 | New | §7.1 `share.test.mjs` 与 `save.test.mjs` 两行的覆盖面未随 SHARE 6/7 与 SAVE 1-10 更新，与其自身「此处只写每条命令覆盖哪一类判定」不符 |
| 6 | 🔵 | New | §2「集成用例增量」SHARE 6 用例档 = `test/integration/share.test.mjs`，而 RTM「CITY 1-1」把 `cities/index.js` 的用例放在 `city.test.mjs` |
| 7 | 🔵 | New | §11.7「只画去过的，读者看不出还剩几座没走。」——作为理由写作，读起来像指令 |

已核对通过：设计落在既有的归属文档（§11.7 在十一、`cities` 行在 9.2，并同步 §11.1/§7.2/§12），未新建档；批档集成增量从 `test/RTM.md` 起算，三例编号固定（SAVE 1-10 / SHARE 6 / SHARE 7），两条旧断言按编号与原文点名收窄，玩家入口写明；最近先例与调研证据两行齐备；现成件三问五行齐备；实施轮跑的是改动面两档而非全量；受影响档九行均未过 500 线（实测 `src/share/index.js` 134、`src/scene/cities/index.js` 58 内容行，与表一致；设计档为纯 .md 豁免）。

VERDICT: changes-required
计数：🔴 1 · 🟡 4 · 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🔴 | Fixed | §11.7「`currentCityId` 不要求已解析」+ §2「先把入参过一遍 `cityOf`」+ §2 调用侧「解析在 `stopsOf` 里面」+ CITY 1-8 |
| 2 | 🟡 | Fixed | §11.7「井巷、梯坎、河埠、环线，都是两个字」与同节「城名都是两字」 |
| 3 | 🟡 | Fixed | §11.7「`visits` 只记玩家真走到过的点（键是 `场景id:点位id`）」与 §2 关键决策同改 |
| 4 | 🟡 | Fixed | §2「`pushCity` 放 `src/game/save.js`，与 `adoptProfile` 同一处」 |
| 5 | 🟡 | Fixed | §7.1 三行已补：`save.test.mjs` 的 `cities` 字段、`city.test.mjs` 的 `stopsOf` 四站、`share.test.mjs` 的行程线三态 |
| 6 | 🔵 | Fixed | §2「按 RTM 既有分工归 `city.test.mjs`（CITY 1-x 那一族都验这个模块）」+ 新增 CITY 1-8 |
| 7 | 🔵 | Fixed | §11.7「四站都画——只画去过的那几站，读者看不出还剩几座没走」 |
| 8 | 🟡 | New | §11.7「缺 `stops` 直接抛」× RTM SHARE 4「传空场景图或缺宠物时抛错并点名，拿不到半张图」——新错误分支无用例；守卫口径「非空数组」弱于同节固定四点位的几何（`156 / 412 / 668 / 924`） |
| 9 | 🔵 | New | §2 设计档落点「§7.1 两条命令的覆盖面各补一类」之后列了三档（`city.test.mjs` / `share.test.mjs` / `save.test.mjs`） |
| 10 | 🔵 | New | §2 集成用例增量 SHARE 6 与 SHARE 7 两行的结果格重叠：「四站都画在三行文字下面」「去过的实心、没去过的空心」各出现两次 |

VERDICT: pass
计数：本轮新增 🔴 0 · 🟡 1 · 🔵 2；轮 1 的 7 条全部核销（🔴 1 · 🟡 4 · 🔵 2 均 Fixed）

### 轮次 3（评审子代理）

实施后代码评审（2026-12-02，对象 = 本批五个源档 + 三个用例档；§5 已实施完成后的交付前评审）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `src/share/index.js` composeShare 守卫注释「两站时只画出两个点、连线也短一截」——同函数连线端点取 `STOP_XS[STOP_XS.length - 1]`，恒画 156→924，不随 `stops.length` 变短；实际可观察只有「两个点压在一条整宽的线上」 |
| 2 | 🟡 | New | `test/integration/share.test.mjs` SHARE 4 注释「两站时会走到 undefined 的坐标上，画到一半才炸」——点与城名两个循环都走 `for (const [i, stop] of stops.entries())`，两站只索引到 `STOP_XS[0..1]`，取不到 undefined；§5 偏差段自己也写着「红的是根本没抛」 |
| 3 | 🔵 | New | `composeShare` 守卫 `stops.length !== STOP_XS.length`（四站常量）与 `stopsOf` 的「长度恒等于 `CITIES.length`」互为硬耦合：注册表加到第五座城时，存一张图每次点击都抛 `分享图缺行程线` |
| 4 | 🔵 | New | `src/game/save.js` 的 `pushCity` 直接取 `profile.cities.includes(cityId)`，没有入参形状守卫；不变量靠 `game.js` 的 `this.profile = profile ?? emptyProfile();` 与 `normalizeProfile` 兜着，外部构造的 profile 缺这个字段时会在 `arriveAt` 里抛在过场中途 |

VERDICT: pass
计数：本轮新增 🔴 0 · 🟡 2 · 🔵 2

## §4 用户批准（主 agent）

用户原话：「收口」（2026-12-02 01:17）

批准对象：批准本批（分享图行程线）的交付，按 §6 的收口秩序落档、核销台账 #13、冻结批档。

批准时盘面：设计评审三轮（§3 已记、`VERDICT: pass`）；交付前代码评审一轮 `VERDICT: pass`（🔴 0 ／ 🟡 2 ／ 🔵 2，四条建议全部 Fixed——两处注释写错了机制、两处补了不变量与耦合说明，均未改行为）；`node --test test/integration/` → `tests 82 · pass 82 · fail 0`；真画布像素读数与设计档 §11.7 的三态一致。

更早的授权：用户原话「按建议」——批准开批，并选定「没去过的站也画、压暗」这一读法（§1「授权口径」已记）。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施（coder，2026-12-02）

按 §2 与设计档 §11.7／§9.2 实现，改动面九个档：

- `src/game/save.js`：`emptyProfile()` 加 `cities: []`；`adoptProfile()` 写 `cities: [cityId]`；新增导出 `pushCity(profile, cityId)`，就地追加、已在数组里不加；`normalizeProfile()` 对 `cities` 缺失→`[]`、不是数组或元素不是字符串→坏档、不认识的 id 原样留。
- `src/scene/cities/index.js`：新增 `stopsOf(cities, currentCityId)`，入参先过 `cityOf`，按注册顺序返回四站 `{ id, name, visited, current }`；`visited = cities.includes(id) || id === currentId`。
- `src/game/transit.js`：`arriveAt` 里 `game.profile.city = dest.id` 旁边调 `pushCity(game.profile, dest.id)`，落在同一处 `_persist()` 之前。
- `src/share/index.js`：`composeShare` 加第十一个入参 `stops`；守卫收紧为「必须是四站数组」，文案 `分享图缺行程线：stops 应为四站数组`，在画第一笔之前抛；画序：连线（y 1786、2px `rgba(185,199,214,0.35)`）→ 四点（x 156/412/668/924；去过实心 `#e8eef6` r7、没去过空心描边 2px `#7c8b9c` r7、当前 `#f4f8fc` r9）→ 城名（`400 34px`、`textAlign = 'center'`、基线 1826、色同该点）。
- `src/main.js`：`openShare` 里传 `stops: stopsOf(game.profile.cities, game.profile.city)`；`city` 原样传，解析在 `stopsOf` 内部。
- `test/integration/save.test.mjs`：新增 SAVE 1-10。
- `test/integration/city.test.mjs`：新增 CITY 1-8（import 行加 `stopsOf`）。
- `test/integration/share.test.mjs`：新增 SHARE 6、SHARE 7；SHARE 3 ⑧ 从「恰好三条字」收窄为「前三笔是三行字 + 行程线标签基线 1826」；SHARE 5 末句从「整张图不许出现井巷」改为钉「城与心情」行（1672）与心情话（1730）；SHARE 4 补「缺 stops」与「只给两站」两种入参缺失；画布替身新增 `styles`（设样式不是一笔画，不进 `log`，按位置查）。
- `test/RTM.md`：「三」加 SAVE 1-10、「六」加 CITY 1-8、「九」加 SHARE 6／7；同节「SHARE 3–5 的执行入口」改成「SHARE 3–7」。

读数：`node --test test/integration/` → tests 82 / pass 82 / fail 0；`node --check` 对八个改动档全 OK；`curl -s -o NUL -w "%{http_code}" http://127.0.0.1:5173/` → 200。

红侧五条逐条跑红后还原（每条还原后全量 82/82）：
1. `visited` 去掉 `|| c.id === currentId` → CITY 1-8「老存档四站全暗：当前城没算进去」。
2. `pushCity` 无脑 push → SAVE 1-10「重复追加把行程线记脏了」。
3. 未去过的站也画实心 → SHARE 6「还没换城时只该亮一站」（实际 4，期望 1）。
4. `stops` 守卫只判「有没有传」 → SHARE 4「Missing expected exception: 只给两站该抛」。
5. `STOP_Y` 改 1700 → SHARE 7「行程线的点画到了 y=1700，压在文字上」。

人眼：浏览器实跑「进游戏 → 存一张图」。老存档（`cities` 空）只有井巷亮；把存档改成 `cities: ['jingxiang','huanxian']`、`city: 'huanxian'` 后，井巷实心、环线更大更亮、梯坎／河埠空心压暗，四站横排在三行文字下面，底边留白够。

偏差：无。一处与 §2 措辞不同、需说明：第 4 条红侧的成因不是「走到 undefined」——画四站的循环按 `stops.entries()` 迭代，两站时只画出两个点、不会越界，所以红的是「根本没抛」（`Missing expected exception`）；守卫照样把半张行程线拦在外面。

## §6 验证与收口（父代理）

**验证（2026-12-02）**

- 全量：`node --test test/integration/` → `tests 82 · pass 82 · fail 0`（本批基线 78，新增 SAVE 1-10／CITY 1-8／SHARE 6／SHARE 7 四条）。
- 语法与页面：`node --check` 于 `src/share/index.js`、`src/scene/cities/index.js`、`src/game/save.js`、`src/game/transit.js`、`src/main.js` 与三个用例档全 OK；`http://127.0.0.1:5173/` 返回 200。
- 红侧（收口人实跑两条，均为实跑为红后恢复）：`stopsOf` 去掉「或者是当前城」→ CITY 1-8 报「老存档四站全暗：当前城没算进去」（14/15）；`STOP_Y` 由 1786 改 1700 → SHARE 7 报「行程线的点画到了 y=1700，压在文字上」（6/7）。
- 红侧（实施者报的三条，期望值逐一读过，都是字面量、不是从实现取常量）：`pushCity` 去掉去重 → SAVE 1-10；没去过的站画成实心 → SHARE 6；长度守卫只判「有没有传」→ SHARE 4。
- 真画布：浏览器里用真实素材与真实 `composeShare` 画一张 1080×1920（去过井巷、当前梯坎），读四点像素——井巷中心亮度 716、距心 8 像素 138（实心，半径 7）；梯坎 744／744（实心且更大，半径 9）；河埠 317／396、环线 186／401（中心为背景、外圈有线）。替身 ctx 验坐标与样式，这一步补的是「真画出来长什么样」。
- 文档：`doc_check` 于设计档与批档 `PASS`。

**收口（2026-12-02）**

- 交付：设计档 §9.2（`cities` 行、写入时机、宽容口径）· §11.1（第 11 个入参 `stops` 与层表）· §11.3（行程线的纵向留白）· §11.7（行程线整节）· §7.2 第 16 条 · §十二 覆盖范围；代码 `src/scene/cities/index.js` 的 `stopsOf`、`src/game/save.js` 的 `cities` 字段与 `pushCity`、`src/game/transit.js` 到站追加、`src/share/index.js` 的行程线、`src/main.js` 递 `stops`；用例 SAVE 1-10／CITY 1-8／SHARE 6／SHARE 7，`test/RTM.md` 四行。
- 评审：设计三轮（§3），交付前代码评审一轮 pass；四条建议全部 Fixed——`src/share/index.js` 与用例里两处注释把守卫的理由写错了（连线的端点是 `STOP_XS` 常量，不随 `stops.length` 变短；点循环按 `stops.entries()` 迭代，两站时不越界），改成实际可观察的那件事；另补「四站是版式常量、加城须同改」与 `pushCity` 的入参不变量，两处都不加兜底。
- 台账：#13 核销。
- 新债：0 条。
