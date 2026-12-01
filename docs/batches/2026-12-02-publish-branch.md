# 2026-12-02 · 发布分支
> 六段，一段一作者：§1 讨论（主 agent）· §2 批次任务与设计（主 agent）· §3 设计评审（评审子代理）· §4 用户批准（主 agent）· §5 实施记录（实施者：主 agent ∥ coder）· §6 验证与收口（父代理）。
> 每段只有一个作者：作者的段可 `append` 加内容、可就地改（`edit`）；非作者一概拒。
> 编制：主 agent · 2026-12-02 · 来源 = 用户「后一个」→ 发现从 /docs 发布与文档树和「先删干净再建」的构建规则冲突 → 用户「按 gh-pages」。
> 台账 = #15（pet-city · 归批）。前情 = 无（独立批）。
## §1 讨论（主 agent）
**状态行**：已收口 2026-12-02
批起 sha = d12cbcf293b11f00fd979313ecb2937b84d54f50

### 本批条目

用户问「怎么给别的玩家玩」→ 定下公网静态托管。先选「Pages 指向 `/docs`」，核代码后否掉（两条硬冲突，见 §2）→ 用户改口「按 gh-pages」。

### 授权口径

- 「后一个」与「按 gh-pages」两次都是对「发布到哪」的选择，不是对实现细节的授权；脚本形态由设计给，评审过。
- 推远端要用户提供仓库地址与本机凭据，本批不手伸到远端：默认只做本地分支，远端那半挂在 §2 上抛项。
## §2 批次任务与设计（主 agent）
**状态行**：设计完成

### 本批覆盖

一条命令把 `dist/` 发布成 `gh-pages` 分支：`npm run deploy` → 打包 + 三道闸 → 建一条孤儿分支 → 可选推到远端。设计档改三处：§13.5 重写、§13.6 的 CI 那句、§二 目录表加一行。

### 为什么不是「Pages 指向 /docs」

用户先选「后一个」（Pages 指向 `/docs`），核代码后否掉，两条硬冲突：

- `tools/pack-dist.mjs` 的 `fs.rmSync(DIST, { recursive: true, force: true })` 是「先清空再建」，输出目录改成 `docs` 就是每次打包删掉整棵文档树。
- Pages 的 `/docs` 没有子目录选项，站点文件必须与 `docs/batches`、`docs/design`、`docs/requirements` 同级，内部文档会一并公开。

所以改成 `gh-pages` 分支：产物只活在一条分支上，`master` 的树与历史都不掺东西。

### 机制设计

1. 子进程跑 `node tools/pack-dist.mjs`——它自己会建 `dist/` 并跑三道闸，闸不过就提前退，不会发布一个残包。
2. 在系统临时目录建一个空仓，把 `dist/` 原样拷进去，`git init` + `add -A` + 一次提交。提交信息带源仓的短 sha、档数与「这一条分支是产物，不是源码」。
3. 把这个提交推进本仓：`git push --force <仓根> HEAD:refs/heads/gh-pages`。写的是另一条 ref，本仓工作树与当前分支一根手指都不碰。
4. `--push` 且本仓有 `origin` 时，从同一个临时仓把同一个提交强推到远端的 `gh-pages`（`git push --force <origin 地址> HEAD:refs/heads/gh-pages`，与第 3 步同一条，只换目标）；没有 `origin` 就拒绝，并打印配 remote 的那条命令。每次发布都是一条新的孤儿根提交，与远端上一次没有共同祖先，不强推必被拒。
5. 临时目录在 `finally` 里删掉，失败也删。

### 为什么用临时仓而不是 `checkout --orphan`

`checkout --orphan` 要先清空工作树再写，中途失败就留下半截状态；而且 `master` 上的未提交改动会被牵连。临时仓加一次 `push` 只改一个 ref 指针。

### 防呆

- 目标 ref 是模块常量 `refs/heads/gh-pages`，没有入参与开关能把它改成别的分支。
- 跑前记下当前分支的 sha，跑后复核；变了就抛——发布不该动到源码分支。
- 提交身份先取本仓 `user.name` / `user.email`，取不到就用 `publish` / `publish@localhost`：临时仓没有配置，不显式传，提交会直接失败。
- 工作树脏不拒绝（发布的是工作树内容，不是 HEAD），但打印一行标记，并带上源仓 sha。

### 现成件三问

| 件 | 结论 |
|---|---|
| 打包与三道闸 | `existing: tools/pack-dist.mjs`——子进程调。它带主档判断、三条闸的检查函数已导出（可 import 来补用例），但 `build()` 与 `runGates()` 没导出，import 进来叫不动完整打包 |
| npm script | `existing: package.json` 现有的 `sprites`／`scene`／`dev`／`pack` 四条，按 `pack` 那一条同形加 `"deploy": "node tools/publish.mjs"`（仓里没有 `check`／`test` 这两条 script：`--check` 是 `pack-dist` 的命令行开关，测试走设计档 §7.1 那八条 `node --test`） |
| 临时仓 + 本地 push | `none found`——仓里没有先例；`git push <本地路径> HEAD:refs/heads/<branch>` 是 git 自带能力 |
| 把可变的地方收成一个常量 | `existing: tools/build-sprites.mjs` 的 `PET_ID` 参数化——同一条思路，本批把目标 ref 钉成常量 |

### 最近先例

`tools/pack-dist.mjs`（跑完就退的工具、头注释写用法、失败 `exit(1)`、跑完打印可核对的读数）。

- 对齐：头注释的用法块 · 闸失败走 `gateFail(name, headline, rows)`（点名哪一条闸、哪些档、后果），其余错误走到顶层 `catch` 的 `console.error(err.message); process.exit(1)` · 结束打印可核对读数（先例打四组档数与字节，本批另加源仓短 sha）。
- 偏离：`pack-dist` 只引 `node:fs` 与 `node:path`，本批还要起子进程、调 git，所以引 `node:child_process`。理由：那是 Node 内置模块，`package.json` 的依赖不变；`tools/` 下此前没有一个档起过子进程（`build-sprites` 只读 `process.argv`），本批是第一个用它的。

### 调研证据

查过 `PROJECT-MANIFEST.json` 的 `index.publicRepos`：空数组，本仓没有声明任何可查的公开源档，所以本批没有外部依据可采纳，全部结论来自仓内代码与 git 行为。仓内读过的档：`tools/pack-dist.mjs`、`tools/serve.mjs`、`package.json`、`.gitignore`、`test/RTM.md`、设计档 §13.1／§13.4／§13.5／§13.6、`docs/batches/2026-12-02-deploy-package.md` 的 §2 与 §6。

### 集成用例增量

新增 0 · 改写 0 · 删除 0。

对着 `test/RTM.md` 逐节核过：一至九节（PET 1／PET 2／SAVE 1／PET 3／SCENE／CITY 1／TRANSIT／PET 4／SHARE 1）判的都是玩家在游戏里看得见什么，本批玩家侧零改动，一条也不受影响；那张表里也没有「发布」这一节。

理由是发布脚本的可观察结果在仓外——一条分支、一个远端站点。把「分支里有几个档」写成用例只能证明脚本自己。本批的判据是可复跑的验收命令，写在验收对照里。

### 受影响文件（机读清单）

| 档 | 分拆方案 | 行数 |
|---|---|---|
| tools/publish.mjs | — | 新 |
| package.json | — | 16 |
| docs/design/pet-city.md | — | 487 |

两个档都远在设计时线（500 行）以下；`docs/` 下的 `.md` 不判行数。

### 验收对照

| # | 跑什么 | 应当看到 |
|---|---|---|
| 1 | `node tools/publish.mjs` | 打印档数与源仓短 sha；退出码 0 |
| 2 | `git ls-tree -r --name-only gh-pages` | 与 `dist/` 逐档一致（条数以 `node tools/pack-dist.mjs` 打出的合计那一行为锚，不写死） |
| 3 | `git log --format=%H --max-parents=0 gh-pages` | 只有一个根提交（孤儿） |
| 4 | `git rev-parse master`（跑前跑后各一次） | 两次相同 |
| 5 | `git status --short`（跑前跑后各一次） | 两次输出相同——脏树上跑也成立，判的是「脚本没碰工作树」 |
| 6 | 连跑两次 | 第二次仍与 `dist/` 逐档一致、仍是一个根提交 |
| 7 | `node tools/publish.mjs --push`（无 origin 时） | 拒绝，退出码 1，并打印 `git remote add origin …` |
| 8 | **红侧**：临时移走一只宠物的一张 `.png`（如 `assets/pets/bird/sit.png`）→ `node tools/publish.mjs` → 恢复 | 退出码 1、打印缺哪个档（`组装失败：<路径> 在仓里不存在`）与「打包没过」那行——缺档在 `pack-dist` 的拷贝步骤就被拦下，走不到三道闸；`git rev-parse gh-pages` 与跑前相同（没发布残包） |

时序守卫（跑前记 sha、跑后复核）不设红侧：它拦的是「机制本身出了问题」——本机制只有第 3 步那一条 `push` 写 ref，构造不出可复现的失败输入。它是本方机制的不变量断言，与启动期 `assertStations` 同类；能走红的那条是第 8 行的「闸红 ⇒ 不发布」。

### 关键决策

- **发布走 `gh-pages` 分支，不走 `/docs`**：`pack` 会清空输出目录，指向 `docs` 会删文档树；`/docs` 也没有子目录选项，内部文档会一并公开。
- **临时仓 + 推进本仓，不 `checkout --orphan`**：只改一条 ref，不动工作树与当前分支。
- **`--push` 单列**：默认只做本地分支，手伸到远端要显式加旗。
- **不建集成用例**：可观察结果在仓外，用例只能证明脚本自己。

### 上抛项

- **本仓还没配 `origin`**：`--push` 的成功路径（推到远端、Pages 真把站点服务起来）在本批一次也跑不了，验收第 7 行只盖了「无 origin 时拒绝」那一侧。等用户把远端地址给出来再逐条补跑，补完退回验收。

## §3 设计评审（评审子代理）
**状态行**：评审通过



### 轮次 1（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | 设计档 §13.5「然后在仓库 Settings → Pages → Source 选「Deploy from a branch」、分支 `gh-pages`、目录 `/ (root)`」；`.git/config` 无 `[remote "origin"]` |
| 2 | 🟡 | New | 设计档 §13.5「**已知未验证**：国内网络访问 GitHub Pages 的实际速度，以及 iOS Safari 上 `<a download>` 存图的落点」；本档 §2「上抛项」「无。」 |
| 3 | 🟡 | New | 设计档 §13.5「打包与三道闸先跑，闸不过就不发」；本档 §2「验收对照」七行 |
| 4 | 🟡 | New | 本档 §2「机制设计」第 4 条「从同一个临时仓再推一份到 `origin gh-pages`」 |
| 5 | 🟡 | New | 本档 §2「现成件三问」「`existing: package.json` 现有的 `dev`／`pack`／`check`／`test`，同形加一条 `deploy`」；`package.json` 的 `scripts` 只有 `sprites`／`scene`／`dev`／`pack` |
| 6 | 🟡 | New | 本档 §2「现成件三问」「子进程调，不 import：它会先清空 `dist/`，被 import 时不该顺手重建」；`tools/pack-dist.mjs` 的 `export function checkReferences` 等五个导出与主档判断注释「只在被当作脚本跑时执行：被 import（给闸补用例）时不该顺手把 dist/ 重建一遍。」 |
| 7 | 🟡 | New | 本档 §2「最近先例」「统一的 `fail()` 报错」；`tools/pack-dist.mjs` 的 `function gateFail(name, headline, rows)`，全档无 `fail(` |
| 8 | 🟡 | New | 本档 §2「集成用例增量」「集成用例覆盖的是 `src/` 里组件的交互」；本档 §2「调研证据」读过的档清单不含 `test/RTM.md` |
| 9 | 🔵 | New | 设计档 §13.1「**档数与字节不记在这份档里**：它们随素材变化，记下来只会过期。」；本档 §2「验收对照」「55 条，与 `dist/` 逐档一致」与「第二次仍是 55 档、仍是一个根提交」 |
| 10 | 🔵 | New | 本档 §2「验收对照」第 5 行「`git status --short`」「仍为空（工作树没被碰）」；本档 §2「防呆」「工作树脏不拒绝（发布的是工作树内容，不是 HEAD）」 |

VERDICT: pass

计数：🔴 0 · 🟡 8 · 🔵 2

### 轮次 2（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | New | `tools/publish.mjs` `commitAll()` 的 `git(tmp, ['add', '-A'], '暂存发布包');` 不带 `-c`；`'-c', 'core.autocrlf=false',` 只挂在 `commit` 那一条上 |
| 2 | 🟡 | New | `package.json` 的 `"deploy": "node tools/publish.mjs"` 与设计档 §13.5 第 2 步 `npm run deploy --push`：npm 是否把 `--push` 转给脚本，仓内无证据（未验证） |
| 3 | 🟡 | New | `git()` 的 `stdio: ['ignore', 'pipe', 'pipe']`；`commitAll()` 注释「没有 TTY，签名器会挂在那儿等人输入」——远端推送的凭据询问没有同类防挂 |
| 4 | 🔵 | New | `assertRepoUnmoved(before)` 的 `if (after.branch === before.branch && after.sha === before.sha) return;`：`readRepoState()` 的 `dirty` 不进比较，验收第 5 行无自动守卫 |
| 5 | 🔵 | New | `countFiles()` 的 `else if (entry.isFile()) count += 1;`：符号链接不计入，`git add -A` 会把它暂存，失配时错报成 `.gitignore` |
| 6 | 🔵 | New | 本档 §2「受影响文件（机读清单）」只列 `tools/publish.mjs` 与 `package.json`；§5 偏差 1 记 `M docs/design/pet-city.md` |

VERDICT: pass

计数：🔴 0 · 🟡 3 · 🔵 3

### 轮次 3（评审子代理）

| # | Severity | Status | Evidence |
|---|---|---|---|
| 1 | 🟡 | Fixed | `commitAll()` 现为 `git(tmp, ['config', 'core.autocrlf', 'false'], '关掉临时仓的行尾转换');`，在 `git(tmp, ['add', '-A'], '暂存发布包');` 之前 |
| 2 | 🟡 | Fixed | `package.json` 的 `"deploy:push": "node tools/publish.mjs --push"` + `rejectSwallowedFlag()` + 设计档 §13.5 第 2 步 `npm run deploy:push` |
| 3 | 🟡 | Fixed | `const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };`，`git()` 与 `gitOrNull()` 都传 `env: GIT_ENV` |
| 4 | 🔵 | Fixed | `readRepoState()` 的 `status, // 原始快照：跑完逐字比一遍，判「脚本没碰工作树」`；`assertRepoUnmoved()` 的 `if (after.status !== before.status) {` |
| 5 | 🔵 | Fixed | `countFiles()` 的 `else if (entry.isFile() || entry.isSymbolicLink()) count += 1;`；失配消息分「少了／多了」两支 |
| 6 | 🔵 | Fixed | §2「受影响文件（机读清单）」现含 `docs/design/pet-city.md`（487 行） |
| 7 | 🔵 | New | `rejectSwallowedFlag()` 的 `if (push || process.env.npm_config_push !== 'true') return;`：守卫依赖 npm 导出的配置项名，属 npm 实现细节 |

VERDICT: pass

计数：🔴 0 · 🟡 0 · 🔵 1（第 7 条为可选项，不阻断交付）

## §4 用户批准（主 agent）

**批准**：原话「收口」——本批最后一条消息，回应的正是「请你批准收口」。

- 批准对象：本批交付面——`tools/publish.mjs`、`package.json` 的 `deploy` 与 `deploy:push`，以及设计档 §13.5／§二／§13.6 的落点。
- 批准时状态：代码评审两轮通过（第一轮六条全部 Fixed，第二轮零 🔴，一条 🔵 按建议补注释），集成用例 82 通过 0 失败。
- 收口秩序：先写 §6，再 `batch close` 一并核销台账 #15 并冻结本档，最后提交。
- 随批准交接的未验证项：远端推送与 Pages 真把站点服务起来——本仓没有 `origin`，一次也没跑过；见 §2「上抛项」与设计档 §13.5「已知未验证」。

## §5 实施记录（实施者：主 agent ∥ coder）
**状态行**：实施完成



### 实施（coder）

交付两个档：新建 `tools/publish.mjs`；`package.json` 的 scripts 里在 `pack` 下面同形加一条 `"deploy": "node tools/publish.mjs"`。

**机制五步落点**（对着「机制设计」逐条）：

1. `runPack()` 起子进程 `node tools/pack-dist.mjs`，只看退出码，非零就抛、一个字都不往下走。子进程的 stdout／stderr 直连，所以闸报的「哪一条、缺哪个档」原样上屏。
2. `copyDist()` 用 `fs.cpSync(DIST, tmp, { recursive: true })`；`commitAll()` 做 `git init` → `add -A` → 一次提交，提交前用 `git ls-files` 的行数与 dist/ 的档数对一次，不等就抛（防 `.gitignore` 之类把档挡在外面）。
3. `pushLocal()` 跑 `git push --force <仓根> HEAD:refs/heads/gh-pages`，推完回读该 ref 与推的提交比对。
4. `pushRemote()` 同一条只换目标，起点还是那个临时仓。
5. `finally` 里 `rmSync` 删临时目录，失败也删。

**防呆落点**：`const REF = 'refs/heads/gh-pages'` 是模块常量；`readRepoState()` 跑前记 `--abbrev-ref HEAD` 与 `HEAD`（detached 时前者是 `HEAD`，照样能逐字比）、`status --porcelain` 判脏；`assertRepoUnmoved()` 跑完把分支与 sha 逐字比一遍，变了就抛。脏树不拒绝，打一行标记并带源仓短 sha。

**决策披露**（规格没写、实施时定的，都带理由）：

| # | 决定 | 理由 |
|---|---|---|
| 1 | `--push` 没 `origin` 时在动手前就拒 | 推到远端是动手前就判得了的前提。留到第 4 步才拒，会先把 dist/ 重建、本地 gh-pages 推出去，最后才报「推不了远端」——一次失败命令留下已经改过的本地分支 |
| 2 | 提交那几条 `git` 带 `-c core.autocrlf=false` | 这条分支装的是 dist/ 的字节；本机 `core.autocrlf` 是 `true`，开着就按本机设置改行尾。实查过：眼下 dist 里 27 个文本档含 CRLF 的是 0，所以今天关不关一个样——它守的是「原样」这条语义 |
| 3 | 提交带 `-c commit.gpgsign=false` | 无 TTY；签名器起来会挂在那儿等输入，命令永远不返回 |
| 4 | 提交信息在脏树上多一句「（工作树有未提交改动）」 | 脏树上发出去的产物不对应任何一个提交，消息里只写 sha 会让人以为发的是那个提交的字节 |
| 5 | 推完回读 ref 再报成功 | push 退出码绿不等于 ref 落到了那个提交；回读一次是一行代码，拦的是「推成功但 ref 不对」这种最难发现的绿 |
| 6 | 临时目录删不掉时只报一行、不抛 | 删不掉是 Windows 的文件锁，业务结果（gh-pages 已发）不变；抛出去会盖掉真正的失败原因 |

**验收实跑**（十条，命令与关键读数）：

| # | 命令 | 读数 |
|---|---|---|
| 1 | `node tools/publish.mjs` | 退出码 0；`已发布 55 档 → refs/heads/gh-pages（提交 4dd6360）` `源仓 master@4548c9a` |
| 2 | `git ls-tree -r --name-only gh-pages` 对 dist/ 逐档比 | 55 / 55，两个方向都无差集，`.nojekyll` 在 |
| 3 | `git log --format=%H --max-parents=0 gh-pages` | 一行 |
| 4 | `git rev-parse master` 跑前／跑后 | 两次同为 `4548c9adf2639b358ff06407e11f3c87508ddde5` |
| 5 | `git status --short` 跑前／跑后（脏树，另加一个未跟踪探针档） | 两次输出逐字相同；脚本打了「工作树有未提交改动」那行；探针档跑完即删 |
| 6 | 连跑两次 | 第二次仍 55 / 55 逐档一致、仍一个根提交 |
| 7 | `node tools/publish.mjs --push`（无 origin） | 退出码 1；stderr 有 `git remote add origin <地址>`；gh-pages 的 sha 前后相同 |
| 8 | 红侧：移走 `assets/pets/bird/sit.png` → 跑 → 移回再跑 | 红：退出码 1，`组装失败：assets/pets/bird/sit.png 在仓里不存在（ENOENT），拷不进 dist/。` + `打包没过（node tools/pack-dist.mjs 退出码 1）：…refs/heads/gh-pages 保持原样。`，gh-pages 的 sha 前后相同；绿：移回后重跑退出码 0，55 / 55 一致、一个根提交 |
| 9 | `node --check tools/publish.mjs` · `node --test test/integration/` | 语法 OK；`ℹ tests 82` `ℹ pass 82` `ℹ fail 0`，退出码 0 |
| 10 | `git status --short` | 见下「偏差」第 1 条 |

另跑了一次 `npm run deploy`：走的就是这条 script，退出码 0，读数与第 1 行相同。

**偏差与未验证**：

1. 验收第 10 行的字面要求达不到：跑完 `git status --short` 是四条，不是两条——`M docs/design/pet-city.md` 与 `?? docs/batches/2026-12-02-publish-branch.md` 在本批开工前就在（开工第一条命令的读数即如此，那时 `tools/publish.mjs` 还不存在、`package.json` 还没改）。本批自己加的正好两条：`?? tools/publish.mjs`、`M package.json`，此外一个档没多。
2. 验收第 8 行的「点名哪一道闸缺哪个档」跑不出来：移走那张图之后，`tools/pack-dist.mjs` 的 `copyInto` 在 `build()` 里先抛「组装失败：… 在仓里不存在（ENOENT），拷不进 dist/」，`runGates()` 没跑到——所以红侧点名的是「哪个档」，不是「哪一道闸」。三道闸在干净构建下构造不出红（拷贝集合与引用集合是同一个表达式；禁物那两条看的东西 build 根本不拷），所以 publish 这条路上没有能走到闸红的输入。要红的是「闸红 ⇒ 不发布」，走 assemble 失败这一侧同样成立：退出码 1、gh-pages 不变，两条都实跑到了。
3. `--push` 的成功路径一次也没跑：本仓没有 `origin`（与 §2 上抛项同一件）。`pushRemote()` 只有头注释、语法与「同一条命令只换目标」这层确认，真实远端推送未发生。
4. 提交身份兜底（`publish` / `publish@localhost`）没跑：本机配了 `user.name` / `user.email`，走的是正常分支；兜底只读代码确认。
5. 时序守卫没有红侧：与 §2 的说明一致，本机制只有一条 `push` 写 ref，构造不出可复现的失败输入。
6. §2「最近先例」偏离栏写「同目录的 `tools/build-sprites.mjs` 已经在用它（`node:child_process`）跑外部命令，不是本批新引入的依赖」——实查不成立：`grep -rn "exec|spawn|child_process" tools/` 在 `tools/publish.mjs` 落下之前一个匹配也没有，`build-sprites.mjs` 只读 `process.argv`。结论不变（`node:child_process` 是内置，零依赖），但那句理由的事实基础不对，留给 §2 的作者处置。

### 主 agent 的复核（本批）

不信转述，八条逐条自己跑了一遍：`node tools/publish.mjs` → 退出码 0、`已发布 55 档 → refs/heads/gh-pages（提交 7ffed01）`；`git ls-tree -r --name-only gh-pages` 与 `dist/` 双向差集为空（55 / 55，含 `.nojekyll`）；`git log --format=%H --max-parents=0 gh-pages` 只有一行；`git rev-parse master` 跑前跑后同为 `4548c9a`；`git status --short` 两次逐字相同；`--push` 无 origin 退出码 1 并打印 `git remote add origin <地址>`；`node --check` 通过；`node --test test/integration/` 82 通过 0 失败。

红侧：取走 `assets/pets/bird/sit.png` → 退出码 1，两行 `组装失败：assets/pets/bird/sit.png 在仓里不存在（ENOENT），拷不进 dist/。` 与 `打包没过（node tools/pack-dist.mjs 退出码 1）：这一版 dist/ 是残的，refs/heads/gh-pages 保持原样。`，`gh-pages` 的 sha 前后同为 `7ffed01`；放回后逐字节一致、`assets/` 无差异、重跑 55 档。

我方第一次取图用 `renameSync`，跨盘（仓在 `D:`、临时目录在 `C:`）报 `EXDEV`，改成 `copyFileSync` + `rmSync` 后成立。取图失败时原图未被改动（rename 是原子的），恢复后逐字节比对一致。

### §2 的两处更正

1. 「最近先例」的偏离句原写「同目录的 `tools/build-sprites.mjs` 已经在用它（`node:child_process`）跑外部命令」。实查不成立：`grep` 在 `publish.mjs` 落下前零匹配，`build-sprites` 只读 `process.argv`。改成「那是 Node 内置模块，依赖不变；本批是第一个用它的」。
2. 验收第 8 行原写「打印哪一道闸缺哪个档」。实际走不到闸：`pack-dist` 的拷贝步骤先抛「组装失败」，`runGates()` 没跑到。改成按实际可观察的结果写——退出码 1、点名缺哪个档、`gh-pages` 不动，这三条都成立。

### 主 agent 的修复轮（代码评审第一轮之后）

评审报 3 🟡 / 3 🔵，六条全处理。第 2 条它标的是「未验证」，我先把它验成了真缺陷。

`npm run deploy --push` 在本仓实跑 → 退出码 0，stderr 有 `npm warn Unknown cli config "--push"`，脚本收到的参数是空的，只发了本地；`npm run env --push` 打出 `npm_config_push=true`，坐实 npm 把这面旗当成自己的配置项吃了。设计档 §13.5 第 2 步教的正是这条命令——照着敲会以为推上去了。

- 修一（第 2 条）：`package.json` 加 `"deploy:push": "node tools/publish.mjs --push"`；设计档 §13.5 第 2 步与 §二 脚本清单改用它，并写明为什么不能写 `npm run deploy --push`。
- 修二（第 2 条的兜底）：`tools/publish.mjs` 加 `rejectSwallowedFlag()`——没收到 `--push` 但环境里有 `npm_config_push=true` 就拒绝，提示改用 `deploy:push`。实跑三条：`npm run deploy --push` → 退出码 1 带那句拒绝；`npm run deploy:push` → 退出码 1、理由是「没配 origin」（说明旗转到了）；`node tools/publish.mjs` → 退出码 0、55 档。
- 修三（第 1 条）：`core.autocrlf=false` 原来只写在 `commit` 那条上，而行尾归一化发生在 `add`。改成在临时仓里 `git config core.autocrlf false`，两条命令都受管。**失败侧跑出来了**：同一份 CRLF 档，设了这条 → blob 带 CR；不设（本机全局 true）→ blob 变成纯 LF。
- 修四（第 3 条）：`git()` 与 `gitOrNull()` 加 `env: GIT_ENV`（`GIT_TERMINAL_PROMPT=0`、`GCM_INTERACTIVE=never`）。远端推送是唯一会要凭据的一步，stdin 丢掉、没有 TTY，凭据管理器会弹窗等——那是挂住，不是失败退出。
- 修五（第 4 条）：`readRepoState()` 连 `status --porcelain` 的原文一起返回，`assertRepoUnmoved()` 逐字比它——验收第 5 行「工作树跑前跑后相同」有了跑时守卫。
- 修六（第 5 条）：`countFiles()` 把符号链接也算一条；失配消息按方向分开（少了是被 `.gitignore` 挡，多了是被当成档收进来）。
- 修七（第 6 条）：§2 机读清单补 `docs/design/pet-city.md`（487 行，量在批起快照 `d12cbcf` 上）。

复跑：`node tools/publish.mjs` → 55 档、`gh-pages` 重发为 `934e2c1`；红侧（取走 `bird/sit.png`）→ 退出码 1、`gh-pages` 仍 `79fb33a`、恢复后逐字节一致；`node --check` OK；`node --test test/integration/` 82 通过 0 失败；`git ls-tree -r --name-only gh-pages` 55 行。

### 代码评审第二轮的收尾

评审 `#49`：上一轮六条全部 Fixed、新引入面没有 🔴，另报一条 🔵——`rejectSwallowedFlag` 的守卫依赖 npm 导出的 `npm_config_push`，那是实现细节。

评审给的路是「注释里点明这层依赖，不必改代码」，照做：函数块注释补两行，写明兜底靠的是 npm 的实现细节、真正防住这件事的是改用 `npm run deploy:push`。行为未改，只补了一句来由。

复跑：`node --check tools/publish.mjs` OK；`node tools/publish.mjs` → 55 档、`gh-pages` 重发为 `7c785e8`；`node --test test/integration/` 82 通过 0 失败。

## §6 验证与收口（父代理）

### 收口

一条命令把 `dist/` 发成本仓的 `gh-pages` 分支：孤儿根提交、只换那一条 ref，工作树与 `master` 不受影响；默认只落本地，加 `--push` 才推远端。

本批新债 0 条。

未验证（随本批交接）：远端推送、Pages 真把站点服务起来——本仓没有 `origin`，一次也没跑过。

### 验证

- `node --check tools/publish.mjs` OK。
- `node tools/publish.mjs` → 55 档；`gh-pages` 每发一次一条新孤儿根提交，最后一次为 `7c785e8`。
- 红侧：取走 `assets/pets/bird/sit.png` → 退出码 1、`组装失败：assets/pets/bird/sit.png 在仓里不存在（ENOENT），拷不进 dist/。`、`gh-pages` 保持原样；放回后逐字节一致、重跑 55 档。
- 四条命令口径实跑：`node tools/publish.mjs` → 0；`node tools/publish.mjs --push` → 1（没配 origin）；`npm run deploy --push` → 1（旗被 npm 吃掉，守卫拒绝）；`npm run deploy:push` → 1（旗转到了脚本，理由是没配 origin）。
- `core.autocrlf` 的失败侧跑出来了：同一份 CRLF 档，设了这条 blob 带 CR，不设（本机全局 true）blob 变成纯 LF。
- `git ls-tree -r --name-only gh-pages` 55 行，与 `dist/` 双向差集为空；`git log --max-parents=0` 只有一条根提交。
- `node --test test/integration/` 82 通过 0 失败（本批不改用例）。
- `doc_check` 设计档与本档 PASS。
