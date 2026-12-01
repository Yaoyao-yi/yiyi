// 试验街区：真实城市美术的第一张背景图（1080x1920）。
//
// 这里有两类东西：
//   纯几何（可行走区、纵深缩放）—— 不依赖图片，测试可以直接 import
//   场景加载（loadStreetScene）—— 浏览器里加载背景图并画出来
//
// 几何参数是量着这张图定的：所有路面收拢到一个消失点，左右两条路缘线
// 各经过一个实测交点，可行走区就是这两条线夹出来的区域。路缘线出画面之后
// 那一侧改贴画面边缘，所以这个区域的上半段是梯形、下半段是矩形。
// 换城市图时改 VANISH / EDGE / WALK_AREA 三组数即可，其余代码不动。

/** 画布尺寸（逻辑像素）。几何与入口共用这一份，别处不要再写死 1080/1920 */
export const SCENE = { w: 1080, h: 1920 };

/** 画面纵向消失点（所有纵深线在这里交汇） */
export const VANISH = { x: 540, y: 715 };

/** 左右路缘线：与画面左右边缘相交的位置 */
export const EDGE = {
  left: { x: 0, y: 1560 },
  right: { x: SCENE.w, y: 1620 },
};

/** 可行走纵向范围。上界取路面还够宽的地方，下界留出画面底边 */
export const WALK_AREA = { y0: 1150, y1: 1860 };

/**
 * 兴趣点：走到附近会触发一次，说一句话。
 * 位置是量着这张图定的，都落在可行走区内（PET 2-5 钉住这条）；
 * 任意两点距离不小于两倍半径，否则站在两个圈里会一次弹两句（SAVE 1-8 钉住这条）。
 * 换城市图时连同 VANISH / EDGE / WALK_AREA 一起改。
 *
 * `texts` 按到达次数轮换：第一次第一句，第二次第二句，说完一轮回到第一句。
 */
export const SPOTS = [
  {
    id: 'noodle',
    name: '面馆',
    x: 340,
    y: 1190,
    radius: 130,
    texts: [
      '面馆的蒸汽从门缝里挤出来，混着葱花的香味。',
      '门口的小板凳还温着，猫跳上去坐了一会儿。',
      '老板娘掀开帘子看了一眼，笑着又放下去了。',
    ],
  },
  {
    id: 'post',
    name: '邮筒',
    x: 560,
    y: 1400,
    radius: 130,
    texts: [
      '绿色的邮筒，投信口比猫的头还高一点。',
      '邮递员往里塞了一叠信，猫在一边看着。',
      '邮筒底下那块影子，又凉又快。',
    ],
  },
  {
    id: 'eave',
    name: '屋檐下',
    x: 250,
    y: 1450,
    radius: 130,
    texts: [
      '屋檐下挂着一串风铃，风一过就轻轻响。',
      '檐下晒着几件衣服，影子在地上慢慢晃。',
      '雨棚底下很干，猫在这里躲过一次雨。',
    ],
  },
  {
    id: 'tree',
    name: '老树下',
    x: 830,
    y: 1480,
    radius: 130,
    texts: [
      '老树底下有块晒暖的石阶，猫在上面打了个滚。',
      '一片叶子掉下来，猫盯着它看了很久。',
      '树影挪了一点，猫跟着挪了一点。',
    ],
  },
  {
    id: 'bench',
    name: '长椅',
    x: 560,
    y: 1700,
    radius: 130,
    texts: [
      '长椅上空着，木头被太阳晒得暖暖的。',
      '有人坐下又走了，留下一点面包屑。',
      '猫把爪子搭在椅沿上，看街上的人来人往。',
    ],
  },
  {
    id: 'alley',
    name: '巷口',
    x: 300,
    y: 1800,
    radius: 130,
    texts: [
      '巷子很深，风从里面吹出来，带着饭菜的香味。',
      '巷口有人喊了一声，猫的耳朵转了一下。',
      '巷子深处传来碗筷的响声，很热闹。',
    ],
  },
  {
    id: 'stone',
    name: '石阶边',
    x: 900,
    y: 1750,
    radius: 130,
    texts: [
      '石阶边放着半碗清水，不知是谁留给路过的猫的。',
      '石阶的裂缝里长了一小丛草，猫闻了闻就走开了。',
      '檐水滴在石阶上，敲出一个浅浅的坑。',
    ],
  },
];

/** 重新武装的倍数：离开到半径的这么多倍之外才算真的走了，再进来才会再触发 */
export const SPOT_REARM = 1.25;

/**
 * 麻雀的栖息点。猫走近就飞走，过几秒落回来。
 * 同样是量着这张图定的坐标，换城市图时一起改。
 */
export const SPARROW_PERCHES = [
  { id: 'road', x: 700, y: 1350 },
  { id: 'eave', x: 230, y: 1320 },
  { id: 'wire', x: 830, y: 1210 },
];

/**
 * 散在街上的小物件。猫走到附近就叼起来，集齐全部触发一次彩蛋。
 * 位置都在可行走区内（PET 3-11 钉住这条）。存档记 id 不记下标。
 */
export const PICKUPS = [
  { id: 'feather', name: '羽毛', x: 420, y: 1180 },
  { id: 'bottlecap', name: '瓶盖', x: 700, y: 1260 },
  { id: 'plane', name: '纸飞机', x: 260, y: 1350 },
  { id: 'pinecone', name: '松果', x: 820, y: 1420 },
  { id: 'leaf', name: '落叶', x: 220, y: 1520 },
  { id: 'button', name: '纽扣', x: 900, y: 1580 },
  { id: 'coin', name: '硬币', x: 760, y: 1680 },
  { id: 'bell', name: '小铃铛', x: 420, y: 1820 },
];

const kLeft = (EDGE.left.x - VANISH.x) / (EDGE.left.y - VANISH.y);
const kRight = (EDGE.right.x - VANISH.x) / (EDGE.right.y - VANISH.y);

/** 该高度上可行走区的左边界 */
export function leftAt(y) {
  return Math.max(0, VANISH.x + kLeft * (y - VANISH.y));
}

/** 该高度上可行走区的右边界 */
export function rightAt(y) {
  return Math.min(SCENE.w, VANISH.x + kRight * (y - VANISH.y));
}

/**
 * 把任意点夹进可行走区。
 * marginAt(y) 给出该高度上留出的横向余量（宠物站在边上时身体不被画面裁掉），
 * 可以不给；给了就按它再往里收一圈。
 */
export function clampToWalkArea(x, y, marginAt = null) {
  const cy = Math.min(WALK_AREA.y1, Math.max(WALK_AREA.y0, y));
  const m = marginAt ? marginAt(cy) : 0;
  let l = leftAt(cy) + m;
  let r = rightAt(cy) - m;
  if (l > r) {
    // 余量比这一行还宽（理论上不该发生），退化成中线一点，不返回非法区间
    const mid = (l + r) / 2;
    l = mid;
    r = mid;
  }
  return { x: Math.min(r, Math.max(l, x)), y: cy };
}

/**
 * 纵深缩放：越靠上（远）越小，越靠下（近）越大。
 * 与路宽成正比——路有多宽，宠物就多大，透视天然对得上。
 * 在 WALK_AREA.y1 处等于 1.0。
 */
export function depthScale(y) {
  return (y - VANISH.y) / (WALK_AREA.y1 - VANISH.y);
}

/** 浏览器里加载背景图，返回场景对象；失败时 reject，让调用方停在加载阶段报错 */
export function loadStreetScene(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(makeScene(image, url));
    image.onerror = () => reject(new Error(`场景图加载失败：${url}`));
    image.src = url;
  });
}

function makeScene(image, url) {
  return {
    url,
    image,
    drawBackdrop(ctx, W, H) {
      ctx.drawImage(image, 0, 0, W, H);
    },
  };
}

/**
 * 可行走区的轮廓顶点，调试叠层用。
 * 路缘线在 EDGE 处离开画面，边界从斜线变成贴边的竖线，
 * 所以顶点数不是固定 4 个：把所有折点（纵向两端 + 两条路缘线出画面的高度）
 * 全部取出来，左侧顺着往下、右侧逆着往上，拼成闭合轮廓。
 */
export function walkPolygon() {
  const ys = [WALK_AREA.y0, WALK_AREA.y1];
  for (const edge of [EDGE.left, EDGE.right]) {
    if (edge.y > WALK_AREA.y0 && edge.y < WALK_AREA.y1) ys.push(edge.y);
  }
  ys.sort((a, b) => a - b);

  const left = ys.map((y) => [leftAt(y), y]);
  const right = [...ys].reverse().map((y) => [rightAt(y), y]);
  return [...left, ...right];
}
