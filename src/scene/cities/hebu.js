// 河埠：江南水乡，三个场景沿着河走。
//
// 空间感来自「水」：河道在画面中景横过去，前景是一条石板路——宠物只在
// 这条路上走，水面是背景，走不进去（地面带按路面量，不按整张图）。
// 三张都是站在岸上、正对河拍的：石板路铺满画面下部，河道横在路与对岸之间。
// 水巷深处那张，石板的上沿是一条缓坡（左 0.72、右 0.815），地面带从 0.83 起，
// 整幅宽都能走。
//
// 坐标一律归一化（0–1），按成品图（1080×1920）实测。
// 场景 id 必须全局唯一：存档按「场景id:点位id」记。

export const hebu = {
  id: 'hebu',
  name: '河埠',
  egg: '这一路都摸遍了。',
  // 站点：河埠渡口
  station: {
    sceneId: 'bridgehead',
    x: 0.25,
    y: 0.75,
    label: '河埠渡口',
    kind: 'ferry',
    arrive: '船靠岸了，水声还在耳朵里。',
  },
  scenes: [
    {
      id: 'bridgehead',
      name: '桥头',
      image: 'assets/scenes/hebu-bridgehead.webp',
      // 石板路：从画面下部一直到底，右侧接桥
      ground: { x0: 0.03, x1: 0.97, y0: 0.72, y1: 0.95 },
      entry: { left: { x: 0.84, y: 0.87 }, right: { x: 0.16, y: 0.87 } },
      shelter: { x: 0.14, y: 0.78 },
      perches: [
        { id: 'newel', name: '桥栏柱', x: 0.4, y: 0.575, scale: 0.72, texts: ['柱头上蹲着正好，能看见桥那边。', '石头的，凉。晒了半天还是凉的。'] },
        { id: 'bench', name: '廊下长凳', x: 0.17, y: 0.615, scale: 0.66, texts: ['长凳是条石打的，没人坐了。', '檐水滴下来，正好打在凳上。'] },
      ],
      spots: [
        { id: 'bridgefoot', name: '桥脚下', x: 0.55, y: 0.8, texts: ['桥洞把水声拢住了，嗡的一声。', '有船从下面过，桨碰到石头。'] },
        { id: 'paved', name: '廊前石板', x: 0.28, y: 0.84, texts: ['石板缝里长着草，细细的。', '刚才有人在这儿晒过豆子。'] },
      ],
      sparrows: [
        { id: 'bridgehead-1', x: 0.42, y: 0.76 },
        { id: 'bridgehead-2', x: 0.7, y: 0.78 },
      ],
      pickups: [
        { id: 'fishscale', name: '鱼鳞', x: 0.33, y: 0.93 },
        { id: 'rope', name: '麻绳头', x: 0.3, y: 0.91 },
      ],
    },

    {
      id: 'wharf',
      name: '河埠头',
      image: 'assets/scenes/hebu-wharf.webp',
      // 石板路铺满画面下部，河道与对岸在上半部
      ground: { x0: 0.03, x1: 0.97, y0: 0.72, y1: 0.95 },
      entry: { left: { x: 0.74, y: 0.88 }, right: { x: 0.26, y: 0.88 } },
      shelter: { x: 0.18, y: 0.86 },
      perches: [
        { id: 'bow', name: '乌篷船头', x: 0.7, y: 0.468, scale: 0.7, texts: ['船一晃，我也跟着晃。', '舱里有人烧水，一股柴火味。'] },
        { id: 'stepend', name: '石阶沿', x: 0.585, y: 0.605, scale: 0.74, texts: ['台阶下到水里，尽头就是船。', '石头上晒得烫，水里凉。'] },
      ],
      spots: [
        { id: 'quay', name: '埠头边', x: 0.3, y: 0.85, texts: ['石阶缝里全是青苔，滑。', '刚有人在这儿洗过菜。'] },
        { id: 'boatside', name: '船边', x: 0.62, y: 0.8, texts: ['船绳拴在石鼻子上，磨得发亮。', '水面比石面低一截，我够得着。'] },
      ],
      sparrows: [{ id: 'wharf-1', x: 0.5, y: 0.88 }],
      pickups: [
        { id: 'shell', name: '螺壳', x: 0.4, y: 0.91 },
        { id: 'nail', name: '船钉', x: 0.68, y: 0.88 },
      ],
    },

    {
      id: 'waterlane',
      name: '水巷深处',
      image: 'assets/scenes/hebu-waterlane.webp',
      // 石板路铺满画面下部：上沿是一条缓坡（左 0.72、右 0.815），地面带从 0.83 起
      ground: { x0: 0.03, x1: 0.97, y0: 0.83, y1: 0.96 },
      entry: { left: { x: 0.86, y: 0.9 }, right: { x: 0.14, y: 0.9 } },
      shelter: { x: 0.16, y: 0.91 },
      perches: [
        { id: 'windowsill', name: '临水窗台', x: 0.9, y: 0.42, scale: 0.58, texts: ['从这儿往下看，河窄得像条沟。', '窗台上那盆花，叶子上有灰。'] },
        { id: 'awning', name: '船篷顶', x: 0.12, y: 0.5, scale: 0.62, texts: ['篷顶是竹篾编的，踩上去吱一声。', '底下那张船今天不动。'] },
      ],
      spots: [
        { id: 'laneend', name: '巷底', x: 0.68, y: 0.9, texts: ['巷子到这儿就没了，前面是水。', '远处的桥，看着近，走起来远。'] },
        { id: 'boatmoor', name: '泊船处', x: 0.26, y: 0.88, texts: ['这船靠得近，跳板搭在石头上。', '水拍着岸，一下，一下。'] },
      ],
      sparrows: [{ id: 'waterlane-1', x: 0.55, y: 0.86 }],
      pickups: [
        { id: 'petal', name: '落花', x: 0.36, y: 0.91 },
        { id: 'paintchip', name: '船漆片', x: 0.62, y: 0.94 },
      ],
    },
  ],
};
