# 测试需求对照表（RTM）

## 一、v1 主故事：领养后带着宠物在城市里走动

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 1-1 | 点击地面 | 宠物走到点击位置并停下 | 需求「四、玩法范围（第一版）」点地面，宠物走过去 | test/integration/walk.test.mjs |
| PET 1-2 | 点击落在可行走区之外 | 宠物停在区域边界内，不会跑出界面 | 同上 | test/integration/walk.test.mjs |
| PET 1-3 | 向画面上方移动 | 显示背面，而不是正脸朝观众往后退 | 同上 | test/integration/walk.test.mjs |
| PET 1-4 | 横向或向下移动 | 仍是正面视图，朝右走时朝右 | 同上 | test/integration/walk.test.mjs |
| PET 1-5 | 静止 1.5 秒与 3 秒 | 依次变成坐姿、睡姿 | 同上 | test/integration/walk.test.mjs |
| PET 1-6 | 点中宠物 | 变成开心姿态，1.5 秒后不再是开心 | 同上 | test/integration/walk.test.mjs |
| PET 1-7 | 长时间连续走动 | 位置始终落在可行走区内 | 同上 | test/integration/walk.test.mjs |
| PET 1-8 | 点到路面之外（店铺、人行道） | 宠物停在左右两侧的固定横向余量内，不走进店铺与人行道 | 同上 | test/integration/walk.test.mjs |
| PET 1-9 | 宠物尺寸与位置 | 画面任何高度大小相同，不随上下缩放 | 同上 | test/integration/walk.test.mjs |
| PET 1-10 | 走动中点中宠物 | 停下来变开心，不会继续滑向旧目标 | 同上 | test/integration/walk.test.mjs |
| PET 1-11 | 画面下半部点宠物头部 | 同样变成开心姿态，不会走向指下 | 同上 | test/integration/walk.test.mjs |
| PET 1-12 | 最宽姿态与横向余量 | 睡姿的半个身宽不超过余量，贴边时不被画布裁掉 | 同上 | test/integration/walk.test.mjs |
| PET 1-13 | 点在最宽姿态的身体左缘 | 贴着身体边缘点也算摸到，不会走向指下 | 同上 | test/integration/walk.test.mjs |
| PET 1-14 | 点亮着的落脚点 | 宠物跳上去、停在那个面上，并按那个点缩小 | 需求「四」跳上墙头、窗台这些高处待着 | test/integration/walk.test.mjs |
| PET 1-15 | 在高处点地面 | 先跳下来落到地面，再走过去，不会在高处平移 | 同上 | test/integration/walk.test.mjs |
| PET 1-16 | 跳的途中再点别处 | 落点不变，仍落在原来那个落脚点上 | 同上 | test/integration/walk.test.mjs |
| PET 1-17 | 站在高处，脚下有地面光环与小物件 | 光环不触发、东西不捡 | 同上 | test/integration/walk.test.mjs |
| PET 1-18 | 在高处待到没人理 | 自己跳下来，回到地面尺寸 | 需求「四」宠物自己会动 | test/integration/walk.test.mjs |

运行：`node --test test/integration/walk.test.mjs`

## 二、兴趣点互动

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 2-1 | 走进兴趣点范围 | 头顶弹出那句话，宠物变开心 | 需求「四、玩法范围（第一版）」走到兴趣点触发互动 | test/integration/poi.test.mjs |
| PET 2-2 | 停在范围内 | 只触发一次，气泡到时消失，不因站着不动重复弹 | 同上 | test/integration/poi.test.mjs |
| PET 2-3 | 走出范围再回来 | 能再次触发 | 同上 | test/integration/poi.test.mjs |
| PET 2-4 | 打开页面 | 不自动弹出任何互动 | 同上 | test/integration/poi.test.mjs |
| PET 2-5 | 每个场景的地面点位 | 都在宠物走得到的地方，光环与可达区不脱节 | 同上 | test/integration/poi.test.mjs |
| PET 2-6 | 触发后的开心时长 | 只开心 1.5 秒，随后回到常态 | 同上 | test/integration/poi.test.mjs |

运行：`node --test test/integration/poi.test.mjs`

## 三、领养、存档与心情

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| SAVE 1-1 | 第一次打开（没有存档） | 走领养流程，而不是当成坏档 | 需求「四、玩法范围（第一版）」领养一只宠物 | test/integration/save.test.mjs |
| SAVE 1-2 | 存下再打开 | 名字、心情、到达次数都还在 | 同上 | test/integration/save.test.mjs |
| SAVE 1-3 | 存档损坏 | 原文移到 broken 键保留，再从新的一只开始 | 同上 | test/integration/save.test.mjs |
| SAVE 1-4 | 版本号或字段不对 | 同样判为坏档，不当成可用存档 | 同上 | test/integration/save.test.mjs |
| SAVE 1-5 | 浏览器存不进去 | 明确报不成功，游戏继续能玩 | 同上 | test/integration/save.test.mjs |
| SAVE 1-6 | 名字留空或过长 | 留空用默认名，超长截断而不报错 | 同上 | test/integration/save.test.mjs |
| SAVE 1-7 | 走动与到达兴趣点 | 心情只涨不跌，封顶 100 | 需求「四」宠物心情随走动和互动变化 | test/integration/save.test.mjs |
| SAVE 1-8 | 同一个点再来 | 说下一句，说完一轮回到第一句 | 同上 | test/integration/save.test.mjs |
| SAVE 1-9 | 同一场景内的点位布局 | 两两不重叠，且都在宠物走得到的地方 | 需求「四」走到兴趣点触发互动 | test/integration/save.test.mjs |
| SAVE 1-10 | 存档 × 行程线记录（`cities`） | 老存档没有这个字段时能正常打开，当没记过；字段类型不对判坏档；领养写入第一座城；重复追加不产生重复项；老存档 `city` 为 `null` 时 `cities` 仍是空数组 | 需求「四」第 9 条 | test/integration/save.test.mjs |

运行：`node --test test/integration/save.test.mjs`

## 四、街上的活物、拾取与天气

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 3-1 | 按 T 键 | 天气按晴→阴→雨→雪→晴固定顺序切，不走随机 | 需求「四」街上会变的天气 | test/integration/street.test.mjs |
| PET 3-2 | 放着不管 | 到时间自己变天，且不会抽到当前这一种 | 同上 | test/integration/street.test.mjs |
| PET 3-3 | 下雨时宠物没在走动 | 自己走到屋檐下避雨，走到就停，雨停之前不再自己走开 | 同上 | test/integration/street.test.mjs |
| PET 3-4 | 下雨时玩家点地面 | 控制权立刻抢回，不会被自动避雨拽回去 | 需求「四」点地面，宠物走过去 | test/integration/street.test.mjs |
| PET 3-5 | 雪天走动 | 留下爪印，8 秒内淡出干净 | 需求「四」街上会变的天气 | test/integration/street.test.mjs |
| PET 3-6 | 猫走近麻雀 | 麻雀飞走；猫走开后落回原处 | 需求「四」街上有活物 | test/integration/street.test.mjs |
| PET 3-7 | 走过小物件 | 叼起来，存档里记下该件 | 需求「四」可捡的小东西 | test/integration/street.test.mjs |
| PET 3-8 | 重走已捡过的位置 | 物件不再出现，不重复计数 | 同上 | test/integration/street.test.mjs |
| PET 3-9 | 捡齐八件 | 弹出「这条巷子让我走遍了」，起一阵心形 | 同上 | test/integration/street.test.mjs |
| PET 3-10 | 旧存档没有 picked 字段 | 照常读出这只猫，按「都没捡」开始；字段类型不对仍判坏档 | 需求「四」领养一只宠物 | test/integration/street.test.mjs |
| PET 3-11 | 每个场景的拾取物、麻雀、进场落点与开局出生点 | 拾取物与麻雀都够得着；任一进场落点都不会一落地就惊飞麻雀；每座城进门那张图的麻雀与小物件都离开局出生点足够远（不惊鸟、不会没看见就自动叼走） | 需求「四」街上有活物 | test/integration/street.test.mjs |

运行：`node --test test/integration/street.test.mjs`

## 五、一城多场景与宠物自己会动

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| SCENE 1 | 点画面右边缘 | 切到下一张图，宠物出现在左侧、贴住可站范围 | 需求「三」一座城由几张图组成，走到画面边缘换图 | test/integration/scene.test.mjs |
| SCENE 2 | 换图时宠物正在高处或跳的途中 | 落到新图的地面上，不留在半空 | 同上 | test/integration/scene.test.mjs |
| SCENE 3 | 换图之后 | 0.35 秒淡入，之后自动消失 | 同上 | test/integration/scene.test.mjs |
| SCENE 4 | 已经是最后一站，再点右边缘 | 不切换，留在当前这张 | 同上 | test/integration/scene.test.mjs |
| SCENE 5 | 已经是第一站，再点左边缘 | 不切换，留在当前这张 | 同上 | test/integration/scene.test.mjs |
| SCENE 6 | 点离边缘还远的地方 | 不切换，只是走过去 | 同上 | test/integration/scene.test.mjs |
| SCENE 7 | 放着不管超过它自己动的时限（抽到去高处那支） | 自己跳上落脚点，并说一句话 | 需求「四」宠物自己会动 | test/integration/scene.test.mjs |
| SCENE 8 | 放着不管超过它自己动的时限（抽到去地面那支） | 不上高处，自己走到地面上某处 | 同上 | test/integration/scene.test.mjs |
| SCENE 9 | 玩家点了地面，它走过去停下 | 过了没人管那个时限还在原地，待够玩家点的停留时限才自己动 | 同上 | test/integration/scene.test.mjs |

运行：`node --test test/integration/scene.test.mjs`

## 六、城与存档

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| CITY 1-1 | cities/index.js 的 assertUniqueSceneIds、assertUniqueCityIds 与注册表 | 场景重名时加载抛错、消息点名两处；城 id 重名同理；两者都不撞时正常进井巷巷口 | 需求「三」第 4 条（做三四座城，场景 id 不许撞） | test/integration/city.test.mjs |
| CITY 1-2 | normalizeProfile 与 cityOf | 用上一版存档打开，不判坏档、落在井巷、猫在原位；存档已带 city 时原样读回；city 写成不存在的值时落默认城，不抛 | 需求「四」第 1 条（领养一只宠物） | test/integration/city.test.mjs |
| CITY 1-3 | CITIES 注册表与每座城的第一张场景图 | 每座城都有名字、名字不重、第一个场景的图在盘——选城卡片靠这三样渲染缩略图 | 需求「三」第 4 条（做三四座城，城市名自造） | test/integration/city.test.mjs |
| CITY 1-4 | 每座城的彩蛋句：集齐这座城的全部小物件时弹哪句话 | 每座城各有一句、互不重复、按玩家所在城取用；井巷那句与上一版逐字相同 | 需求「四」第 8 条（街上有可捡的小东西） | test/integration/city.test.mjs |
| CITY 1-5 | 每座城的 scenes 顺序与 Game 的起点 | 卡片上选哪座城，进城看到的就是卡片上那张缩略图：巷口／坡底／桥头／街角，不是尽头 | 需求「四」第 1 条（领养宠物时选城）、需求「三」第 4 条 | test/integration/city.test.mjs |
| CITY 1-6 | 选城那一步（save.js 的 adoptProfile）、Game 落档时写出的 profile、存档层往返 | 选了环线，档案里就是 huanxian（不是「环线」这个显示名），读回来还是 huanxian；刷新后按它取城，人还在环线 | 需求「四」第 1 条（领养宠物时选城） | test/integration/city.test.mjs |
| CITY 1-7 | 十二个场景的 entry.left / entry.right | 每个场景的入口都朝着对面：往右走落在左边那个点、往左走落在右边那个点，换图不像被传送了一下 | 需求「三」第 4 条（一城多场景，走到边缘换图） | test/integration/city.test.mjs |
| CITY 1-8 | `stopsOf` × 城的注册表与存档的 `cities` | 四站顺序固定（注册顺序，不是到访顺序）；`cities` 里有的算去过、其余不算；当前城永远算去过——`city` 为 `null` 的老存档与不认识的城 id 都落到井巷，不出现「四站全暗、没有当前站」；`cities` 里不认识的 id 不影响结果 | 需求「四」第 9 条 | test/integration/city.test.mjs |

运行：`node --test test/integration/city.test.mjs`

## 七、交通工具（片区之间移动）

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| TRANSIT 1 | 四座城的 station 数据与 assertStations | 每座城的站点都在进城第一张图上、落在地面带里、而且三只宠物里余量最严的那只也走得到；站点画到别的图上、或落在它站不上去的地方，加载时就抛错并点名哪座城 | 需求「四」第 6 条（坐交通工具在片区之间移动） | test/integration/city.test.mjs |
| TRANSIT 2 | pointerDown 的站点分支与 destinationsOf | 点站点标记，猫走过去才开线路图；线路图列的是另外三座城，不含自己 | 需求「四」第 6 条 | test/integration/city.test.mjs |
| TRANSIT 2b | 到站判据（travelTarget 而非半径） | 点的是地面、猫恰好停在站点旁边，线路图不会自己弹开——玩家只点了一下地面 | 需求「四」第 6 条 | test/integration/city.test.mjs |
| TRANSIT 3 | startTravel、stepTravel、arriveAt 与落档 | 选环线：过场结束后停在街角、人落在出生点、彩蛋句换成环线那句，城 id 写进存档 | 需求「四」第 6 条 | test/integration/city.test.mjs |
| TRANSIT 4 | 过场期间 pointerDown 的拦截 | 过场里连点三下，目的地不变、也只换一次城——猫不会在黑屏里走两步 | 需求「四」第 6 条 | test/integration/city.test.mjs |
| TRANSIT 5 | arriveAt 的世界重建（兴趣点、落脚点、麻雀、小物件） | 井巷去环线再回来：到访次数与已捡的东西逐项不变，回城后按存档播种而不是从零重算 | 需求「四」第 6 条 | test/integration/city.test.mjs |
| TRANSIT 6 | startTravel 的加载器前提 | 没有加载器时不起过场：否则挂上 travel 却永远等不到场景表，画面停在黑屏、点哪儿都没反应 | 需求「四」第 6 条 | test/integration/city.test.mjs |

运行：`node --test test/integration/city.test.mjs`

## 八、三只宠物都能领养

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 4-1 | 注册表与三份 pet.json（assertPetPoses） | 三只宠物的五个姿态图都在盘、注册表名字与 pet.json 一致；少一张图或缺一个名字，加载时就抛错并点名是哪只、哪个姿态 | 需求「三」第 2 条（每只宠物要有多套姿态） | test/integration/pets.test.mjs |
| PET 4-2 | size 的五处消费 | 同一套比例尺下鸽子的显示高度是猫的一半多一点、不是齐头；影子、律动、可站余量跟着同比；size 缺失或越界直接抛，不按 1 兜底 | 需求「三」第 2 条 + 「四」第 1 条 | test/integration/pets.test.mjs |
| PET 4-3 | 领养卡的 #pet-row 与 #pet-preview | 点哪只，大图与标题跟着变；选鸽子，标题写的就是鸽子 | 需求「四」第 1 条（领养一只宠物） | test/integration/pets.test.mjs |
| PET 4-4 | adoptProfile 的 pet 字段 | 选中的宠物 id 写进档案、读回来还是它；刷新之后还在，不会变回猫 | 需求「四」第 1 条（领养一只宠物） | test/integration/pets.test.mjs |
| PET 4-5 | normalizeProfile 对老档的兼容 | 上一版存档（没有 pet 字段）打开是猫，不判坏档；pet 写成数字仍判坏档 | 需求「四」第 1 条（领养一只宠物） | test/integration/pets.test.mjs |
| PET 4-6 | `Game.edgeMargin()` 用的是这一只自己的余量 | 换成鸽子后它能比猫更靠近画面右缘站住（三只不共用最严的那个），而身子仍然出不了地面带 | 需求「四」第 6 条（坐交通工具在片区之间移动） | test/integration/pets.test.mjs |

该文件断言的是 `petCardOf` 为三只各算出的正面图、`alt` 与标题，以及领养卡的静态骨架；点下去换卡那一下（`main.js` 的 `syncPreview`）由人眼走查，见设计档 7.2。

运行：`node --test test/integration/pets.test.mjs`

## 九、存一张图

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| SHARE 1 | 分享模块 × 心情值（三档文案） | 同一只宠物、不同心情，图下那句跟着换；心情正好 80 与正好 79 落在不同档；越界值（负数、超过 100）被夹到某一档，不是空白 | 需求「四」第 9 条（生成一张可分享的图） | test/integration/share.test.mjs |
| SHARE 2 | 分享模块 × 名字与城名（安全文件名） | 名字写成 `a/b`、城名是「井巷」时，文件名是 `井巷-a-b.png`，不是带路径的一段 | 同上 | test/integration/share.test.mjs |
| SHARE 3 | 分享模块 × 游戏状态（场景图、宠物姿态与朝向、体型系数） | 画序是背景、遮罩、影子、宠物、文字、行程线；宠物脚底落在 (540, 1520)，影子在同一处；`baseScale` 按地面尺寸给，鸽子的落地高度因此是猫的 0.55 倍而不是齐头 | 同上 | test/integration/share.test.mjs |
| SHARE 4 | 分享模块的入参校验 | 传空场景图、缺宠物图或缺行程线（只给两站也算缺）时抛错并点名，一笔都不先画 | 同上 | test/integration/share.test.mjs |
| SHARE 5 | 分享模块 × 存档（名字、城、心情） | 图上画出的文字里能找到这只宠物的名字、这座城的名字与心情读数 | 同上 | test/integration/share.test.mjs |
| SHARE 6 | 分享模块 × 算好的 `stops` | 换过城之后再去存图，行程线上多亮一站；去过的画成实心、没去过的空心压暗、当前那座最亮（三态各自落成什么画法） | 需求「四」第 9 条 | test/integration/share.test.mjs |
| SHARE 7 | 分享模块 × 行程线版式 | 四个点与城名画在三行文字下面，横坐标等距、城名居中对齐；底边留白不少于 70 像素，最后一个城名不被画幅裁掉 | 需求「四」第 9 条 | test/integration/share.test.mjs |

SHARE 3–7 的执行入口是直接调 `composeShare` 并喂替身 ctx，SHARE 1／2 直接调 `shareLine`／`shareFileName`（纯字符串，不需要 ctx）：游戏逻辑不认识 DOM，`node --test` 里没有页面可点。玩家那一个入口——进游戏点右上角「存一张图」、面板里看预览、点「保存图片」——以及存下来的 PNG 能不能打开，由设计档 7.2 第 16 条的人眼走查覆盖。

运行：`node --test test/integration/share.test.mjs`

## 十、本表不覆盖的部分

美术表现类验收——脚底是否踩在同一条线上、猫在高处站上去大小是否合适、可行走边界与画面里的地面是否吻合——靠人眼比对渲染结果，判定方法写在设计档的「七、验收标准」里，不进自动化用例。
