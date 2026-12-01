// 梯坎：山城，三个场景从坡底爬到巷子尽头。
//
// 空间感来自「坡」：台阶把画面斜着切开，上楼一层就是一张新图。宠物只在
// 画面下方那条平地上走——台阶、坡面都是背景，走不上去（地面带按平地量）。
//
// 坐标一律归一化（0–1），按成品图（1080×1920）实测：上下水印带已裁掉、
// 左右各裁约 5%，所以数值是成品图上的读数，不是源图。
// 场景 id 必须全局唯一：存档按「场景id:点位id」记。

export const tikan = {
  id: 'tikan',
  name: '梯坎',
  egg: '这坡我爬上来了。',
  // 站点：坡底索道站
  station: {
    sceneId: 'stairs',
    x: 0.25,
    y: 0.75,
    label: '坡底索道站',
    kind: 'cable',
    arrive: '索道一停，坡就在脚下了。',
  },
  scenes: [
    {
      id: 'stairs',
      name: '坡底',
      image: 'assets/scenes/tikan-stairs.webp',
      // 前景水泥小广场：下缘一直到底，左侧是堡坎，右侧是小卖部
      ground: { x0: 0.03, x1: 0.97, y0: 0.72, y1: 0.95 },
      entry: { left: { x: 0.84, y: 0.86 }, right: { x: 0.16, y: 0.86 } },
      shelter: { x: 0.7, y: 0.82 },
      perches: [
        { id: 'wallcap', name: '堡坎墙头', x: 0.15, y: 0.315, scale: 0.7, texts: ['墙头是平的，正好趴着。', '底下有人过，我从上往下看。'] },
        { id: 'shopfront', name: '小卖部窗台', x: 0.87, y: 0.555, scale: 0.62, texts: ['窗台上摆着饮料，凉。', '老板在里面数钱，哗啦哗啦。'] },
      ],
      spots: [
        { id: 'stairfoot', name: '石阶脚下', x: 0.5, y: 0.76, texts: ['台阶好多，爬到一半就不想动。', '石头被踩得发亮。'] },
        { id: 'crates', name: '饮料箱旁', x: 0.74, y: 0.85, texts: ['箱子堆得比我高。', '有个瓶盖滚出来了。'] },
      ],
      sparrows: [
        { id: 'stairs-1', x: 0.46, y: 0.74 },
        { id: 'stairs-2', x: 0.62, y: 0.75 },
      ],
      pickups: [
        { id: 'bottlecap', name: '瓶盖', x: 0.62, y: 0.9 },
        { id: 'broom', name: '竹扫帚', x: 0.3, y: 0.89 },
      ],
    },

    {
      id: 'platform',
      name: '半山平台',
      image: 'assets/scenes/tikan-platform.webp',
      // 平台地面：栏杆以下的整条，从左到右贯通
      ground: { x0: 0.03, x1: 0.97, y0: 0.78, y1: 0.95 },
      entry: { left: { x: 0.84, y: 0.87 }, right: { x: 0.16, y: 0.87 } },
      shelter: { x: 0.62, y: 0.83 },
      perches: [
        { id: 'rail', name: '石栏杆顶', x: 0.63, y: 0.675, scale: 0.62, texts: ['栏顶窄，正好一只脚宽。', '底下的江是绿的。'] },
        { id: 'branch', name: '黄桷树横枝', x: 0.68, y: 0.475, scale: 0.6, texts: ['树皮糙，抓得住。', '叶子挡着，看不见下面。'] },
      ],
      spots: [
        { id: 'railside', name: '栏杆边', x: 0.35, y: 0.85, texts: ['风从江上过来，是湿的。', '对面山上的楼，一层一层码着。'] },
        { id: 'treebase', name: '树根旁', x: 0.72, y: 0.86, texts: ['树根把地砖顶起来了。', '有人在树底下丢了个烟头。'] },
      ],
      sparrows: [
        { id: 'platform-1', x: 0.44, y: 0.74 },
        { id: 'platform-2', x: 0.55, y: 0.88 },
      ],
      pickups: [
        { id: 'brickchip', name: '碎砖', x: 0.45, y: 0.9 },
        { id: 'cigarette', name: '烟头', x: 0.62, y: 0.91 },
      ],
    },

    {
      id: 'toplane',
      name: '巷子尽头',
      image: 'assets/scenes/tikan-toplane.webp',
      // 青石板巷底：两边是铺面，能走的只有中间这一条
      ground: { x0: 0.1, x1: 0.8, y0: 0.74, y1: 0.95 },
      entry: { left: { x: 0.7, y: 0.87 }, right: { x: 0.24, y: 0.87 } },
      shelter: { x: 0.64, y: 0.83 },
      perches: [
        { id: 'chair', name: '竹椅', x: 0.85, y: 0.735, scale: 0.68, texts: ['这椅子是给谁坐的？没人管。', '竹条被太阳晒得发白。'] },
        { id: 'eave', name: '瓦屋檐', x: 0.19, y: 0.325, scale: 0.6, texts: ['瓦是凉的，缝里长了草。', '从这儿能看见整条巷子。'] },
      ],
      spots: [
        { id: 'lane', name: '巷子中间', x: 0.5, y: 0.92, texts: ['巷子到头了，前面没路。', '远处那盏路灯白天也亮着。'] },
        { id: 'shopfront', name: '门槛边', x: 0.28, y: 0.8, texts: ['门里黑，我看了半天没看懂卖的什么。', '门槛被踩出一道凹。'] },
      ],
      sparrows: [{ id: 'toplane-1', x: 0.42, y: 0.79 }],
      pickups: [
        { id: 'tealeaf', name: '干茶叶', x: 0.55, y: 0.9 },
        { id: 'cloth', name: '布头', x: 0.33, y: 0.91 },
      ],
    },
  ],
};
