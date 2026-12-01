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

运行：`node --test test/integration/walk.test.mjs`

## 二、本表不覆盖的部分

美术表现类验收——脚底是否踩在同一条线上、物件前后遮挡、纵深缩放是否自然——靠人眼比对渲染结果，判定方法写在做设计档的「七、验收标准」里，不进自动化用例。
