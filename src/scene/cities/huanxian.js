// 环线：一座高架桥底下长出来的都市，三个场景是一条人行道上的三段。
//
// 空间感来自「高与车流」：高架、天桥、玻璃幕墙都在画面中上部，宠物只在
// 最下面那条人行道上走——车流是背景，走不进去（地面带按人行道量）。
//
// 坐标一律归一化（0–1），按成品图（1080×1920）实测。
// 场景 id 必须全局唯一：存档按「场景id:点位id」记。

export const huanxian = {
  id: 'huanxian',
  name: '环线',
  egg: '这条街我逛完了。',
  // 站点：地铁口
  station: {
    sceneId: 'corner',
    x: 0.25,
    y: 0.75,
    label: '地铁口',
    kind: 'metro',
    arrive: '地铁一开门，风先冲出来。',
  },
  scenes: [
    {
      id: 'corner',
      name: '街角',
      image: 'assets/scenes/huanxian-corner.webp',
      // 方砖人行道：从路沿到画面底部
      ground: { x0: 0.03, x1: 0.97, y0: 0.68, y1: 0.95 },
      entry: { left: { x: 0.84, y: 0.88 }, right: { x: 0.16, y: 0.88 } },
      shelter: { x: 0.72, y: 0.8 },
      perches: [
        { id: 'kiosk', name: '报刊亭顶', x: 0.87, y: 0.455, scale: 0.62, texts: ['亭子里堆着报纸，一股油墨味。', '从这儿看红灯，一变全是脚步声。'] },
        { id: 'planter', name: '花坛沿', x: 0.4, y: 0.605, scale: 0.62, texts: ['花坛里的土是干的。', '沿儿窄，但我蹲得住。'] },
      ],
      spots: [
        { id: 'crossing', name: '路沿边', x: 0.44, y: 0.7, texts: ['灯一变，人就哗地过来了。', '地上那几条白线，被踩得发灰。'] },
        { id: 'kioskside', name: '报刊亭前', x: 0.68, y: 0.76, texts: ['摊子上摊着今天的报纸。', '亭子底下比别处凉。'] },
      ],
      sparrows: [{ id: 'corner-1', x: 0.55, y: 0.74 }],
      pickups: [
        { id: 'ticket', name: '车票', x: 0.42, y: 0.88 },
        { id: 'boltnut', name: '螺丝帽', x: 0.62, y: 0.9 },
      ],
    },

    {
      id: 'overpass',
      name: '天桥',
      image: 'assets/scenes/huanxian-overpass.webp',
      // 天桥桥面：两侧玻璃护栏以下，一直到底
      ground: { x0: 0.03, x1: 0.97, y0: 0.66, y1: 0.95 },
      entry: { left: { x: 0.84, y: 0.86 }, right: { x: 0.16, y: 0.86 } },
      shelter: { x: 0.55, y: 0.8 },
      perches: [
        { id: 'rail', name: '玻璃护栏顶', x: 0.82, y: 0.535, scale: 0.66, texts: ['栏杆上有层灰，爪印很清楚。', '底下的车一辆接一辆，风是热的。'] },
        { id: 'box', name: '配电箱顶', x: 0.89, y: 0.585, scale: 0.66, texts: ['箱子里嗡嗡响，暖的。', '贴了张告示，角翘起来了。'] },
      ],
      spots: [
        { id: 'mid', name: '桥面中段', x: 0.5, y: 0.74, texts: ['走到桥中间，风最大。', '整条路的灯，一盏一盏亮起来。'] },
        { id: 'glassside', name: '玻璃护栏边', x: 0.26, y: 0.82, texts: ['玻璃上全是手印和灰。', '我的影子映在上面，比我还大。'] },
      ],
      sparrows: [
        { id: 'overpass-1', x: 0.35, y: 0.74 },
        { id: 'overpass-2', x: 0.66, y: 0.72 },
      ],
      pickups: [
        { id: 'straw', name: '吸管', x: 0.5, y: 0.88 },
        { id: 'bottlecap', name: '瓶盖', x: 0.28, y: 0.9 },
      ],
    },

    {
      id: 'store',
      name: '便利店门口',
      image: 'assets/scenes/huanxian-store.webp',
      // 人行道：店门口台阶以下、路沿以上这一条
      ground: { x0: 0.03, x1: 0.97, y0: 0.765, y1: 0.855 },
      entry: { left: { x: 0.86, y: 0.81 }, right: { x: 0.14, y: 0.81 } },
      shelter: { x: 0.7, y: 0.8 },
      perches: [
        { id: 'step', name: '门口台阶', x: 0.3, y: 0.748, scale: 0.72, texts: ['门一开一合，冷气扑出来。', '里头在放歌，一直在放那一首。'] },
        { id: 'bike', name: '自行车后座', x: 0.88, y: 0.672, scale: 0.64, texts: ['后座是软的，还有弹性。', '车锁是新的，链条发亮。'] },
      ],
      spots: [
        { id: 'door', name: '便利店门口', x: 0.52, y: 0.8, texts: ['有人在里头热饭，闻着是咖喱。', '门垫上全是鞋底带进来的水。'] },
        { id: 'bin', name: '垃圾桶边', x: 0.22, y: 0.81, texts: ['桶里扔了半盒饭，还热。', '有只蟑螂顺着桶边跑。'] },
      ],
      sparrows: [{ id: 'store-1', x: 0.45, y: 0.8 }],
      pickups: [
        { id: 'receipt', name: '小票', x: 0.38, y: 0.83 },
        { id: 'chopstick', name: '筷子', x: 0.64, y: 0.835 },
      ],
    },
  ],
};
