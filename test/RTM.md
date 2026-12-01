# 测试需求对照表（RTM）

## 一、v1 主故事：领养后带着宠物在城市里走动

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 1-1 | 点击地面 | 宠物走到点击位置并停下 | 需求「四、玩法范围（第一版）」点地面，宠物走过去 | test/integration/walk.test.mjs |
| PET 1-2 | 点击落在可行走区之外 | 宠物停在区域边界内，不会跑出界面 | 同上 | test/integration/walk.test.mjs |
| PET 1-3 | 向画面上方移动 | 显示背面，而不是正脸朝观众往后退 | 同上 | test/integration/walk.test.mjs |
| PET 1-4 | 横向或向下移动 | 仍是正面视图，朝右走时朝右 | 同上 | test/integration/walk.test.mjs |
| PET 1-5 | 静止 3 秒与 12 秒 | 依次变成坐姿、睡姿 | 同上 | test/integration/walk.test.mjs |
| PET 1-6 | 点中宠物 | 变成开心姿态，1.5 秒后回到常态 | 同上 | test/integration/walk.test.mjs |
| PET 1-7 | 长时间连续走动 | 位置始终落在可行走区内 | 同上 | test/integration/walk.test.mjs |
| PET 1-8 | 点到路面之外（店铺、人行道） | 宠物停在该高度的路缘线上，不会走进画面两侧 | 同上 | test/integration/walk.test.mjs |
| PET 1-9 | 纵深缩放 | 越靠画面下方越大，最下沿为 1.0 | 同上 | test/integration/walk.test.mjs |
| PET 1-10 | 走动中点中宠物 | 停下来变开心，不会继续滑向旧目标 | 同上 | test/integration/walk.test.mjs |
| PET 1-11 | 画面下半部点宠物头部 | 同样变成开心姿态，不会走向指下 | 同上 | test/integration/walk.test.mjs |
| PET 1-12 | 最宽姿态与横向余量 | 睡姿的半个身宽不超过余量，贴边时不被画布裁掉 | 同上 | test/integration/walk.test.mjs |
| PET 1-13 | 点在最宽姿态的身体左缘 | 贴着身体边缘点也算摸到，不会走向指下 | 同上 | test/integration/walk.test.mjs |

运行：`node --test test/integration/walk.test.mjs`

## 二、兴趣点互动

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 2-1 | 走进兴趣点范围 | 头顶弹出那句话，宠物变开心 | 需求「四、玩法范围（第一版）」走到兴趣点触发互动 | test/integration/poi.test.mjs |
| PET 2-2 | 停在范围内 | 只触发一次，气泡到时消失，不因站着不动重复弹 | 同上 | test/integration/poi.test.mjs |
| PET 2-3 | 走出范围再回来 | 能再次触发 | 同上 | test/integration/poi.test.mjs |
| PET 2-4 | 打开页面 | 不自动弹出任何互动 | 同上 | test/integration/poi.test.mjs |
| PET 2-5 | 七个兴趣点位置 | 都在宠物走得到的地方，光环与可达区不脱节 | 同上 | test/integration/poi.test.mjs |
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
| SAVE 1-9 | 七个兴趣点的布局 | 两两不重叠，且都在宠物走得到的地方 | 需求「四」走到兴趣点触发互动 | test/integration/save.test.mjs |

运行：`node --test test/integration/save.test.mjs`

## 四、街上的活物、拾取与天气

| 用例编号 | 评估对象 | 业务可观察结果 | 服务需求 | 用例档 |
|---|---|---|---|---|
| PET 3-1 | 按 T 键 | 天气按晴→阴→雨→雪→晴固定顺序切，不走随机 | 需求「四」街上会变的天气 | test/integration/street.test.mjs |
| PET 3-2 | 放着不管 | 到时间自己变天，且不会抽到当前这一种 | 同上 | test/integration/street.test.mjs |
| PET 3-3 | 下雨时宠物没在走动 | 自己走到屋檐下避雨，走到就停 | 同上 | test/integration/street.test.mjs |
| PET 3-4 | 下雨时玩家点地面 | 控制权立刻抢回，不会被自动避雨拽回去 | 需求「四」点地面，宠物走过去 | test/integration/street.test.mjs |
| PET 3-5 | 雪天走动 | 留下爪印，8 秒内淡出干净 | 需求「四」街上会变的天气 | test/integration/street.test.mjs |
| PET 3-6 | 猫走近麻雀 | 麻雀飞走；猫走开后落回原处 | 需求「四」街上有活物 | test/integration/street.test.mjs |
| PET 3-7 | 走过小物件 | 叼起来，存档里记下该件 | 需求「四」可捡的小东西 | test/integration/street.test.mjs |
| PET 3-8 | 重走已捡过的位置 | 物件不再出现，不重复计数 | 同上 | test/integration/street.test.mjs |
| PET 3-9 | 捡齐八件 | 弹出「这条街你走遍了」，起一阵心形 | 同上 | test/integration/street.test.mjs |
| PET 3-10 | 旧存档没有 picked 字段 | 照常读出这只猫，按「都没捡」开始；字段类型不对仍判坏档 | 需求「四」领养一只宠物 | test/integration/street.test.mjs |
| PET 3-11 | 八件物件与三个麻雀点 | 都在宠物走得到的地方，且开局不惊鸟 | 需求「四」街上有活物 | test/integration/street.test.mjs |

运行：`node --test test/integration/street.test.mjs`

## 五、本表不覆盖的部分

美术表现类验收——脚底是否踩在同一条线上、纵深缩放看上去自不自然、可行走边界与画面里的路缘是否吻合——靠人眼比对渲染结果，判定方法写在设计档的「七、验收标准」里，不进自动化用例。
