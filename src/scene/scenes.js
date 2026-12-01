// 井巷：一条老胡同拆成三个场景。
//
// 坐标一律写**归一化值（0–1）**，加载时乘以画布尺寸换成逻辑像素。
// 这样换一张分辨率不同的图，数据不用重算。
//
// 平面移动：宠物在地面带上左右走，尺寸不随高度变。地面带是一个矩形，
// 上下留出画面里的墙和屋顶当装饰，宠物只在那条带里活动。
//
// 高处的落脚点（perch）是这一版的核心：点它就跳上去待着。猫最爱待在高处，
// 而且这样画面上半部分才不是纯背景板。每个落脚点单独给一个缩放——它离镜头
// 比地面远，按地面尺寸画会显得比落脚的东西还大。

/** 画布尺寸（逻辑像素）。几何与入口共用这一份，别处不要再写死 1080/1920 */
export const SCENE = { w: 1080, h: 1920 };

/** 离开到半径的这么多倍之外才算真的走了，再进来才会再触发 */
export const SPOT_REARM = 1.25;

/** 点击就跳上去的落脚点半径。放在场景数据里，判定与调试叠层共用这一份 */
export const PERCH_HIT = 96;

/** 点击落在这个宽度之内、且那一侧还有场景，就换过去 */
export const SCENE_EDGE = 46;

/** 兴趣点触发半径的默认值：点位没写 radius 时用它 */
export const SPOT_RADIUS = 120;

/**
 * 三个场景，顺序即左右切换的顺序。
 *
 * `entry` 是从隔壁场景走过来时的落点：从左边进来落在右侧，反之亦然。
 * `shelter` 是下雨时猫自己跑去的地面位置——每个场景都得有，
 * 否则猫在这张图里没地方躲雨。
 */
export const SCENES = [
  {
    id: 'mouth',
    name: '巷口',
    image: 'assets/scenes/jingxiang-mouth.webp',
    ground: { x0: 0.03, x1: 0.97, y0: 0.72, y1: 0.95 },
    entry: { left: { x: 0.86, y: 0.86 }, right: { x: 0.14, y: 0.86 } },
    shelter: { x: 0.60, y: 0.78 },
    perches: [
      {
        id: 'postbox',
        name: '邮筒顶',
        x: 0.831,
        y: 0.457,
        scale: 0.7,
        texts: [
          '这个绿柜子，我跳得上来。',
          '从这儿能看见整条巷子。',
          '有人往里塞了张纸，啪的一声。',
        ],
      },
    ],
    spots: [
      {
        id: 'alley',
        name: '巷子深处',
        x: 0.46,
        y: 0.75,
        texts: ['巷子往里，风是穿堂的。', '有人从里头喊了一嗓子，我回头看了看。'],
      },
      {
        id: 'wall',
        name: '墙根',
        x: 0.24,
        y: 0.87,
        texts: ['墙根的青苔是软的。', '这里背风，蹲着不冷。'],
      },
    ],
    sparrows: [
      { id: 'mouth-1', x: 0.66, y: 0.80 },
    ],
    pickups: [
      { id: 'feather', name: '羽毛', x: 0.55, y: 0.86 },
      { id: 'plane', name: '纸飞机', x: 0.20, y: 0.90 },
      { id: 'bottlecap', name: '瓶盖', x: 0.78, y: 0.90 },
    ],
  },

  {
    id: 'mid',
    name: '巷中',
    image: 'assets/scenes/jingxiang-mid.webp',
    ground: { x0: 0.03, x1: 0.97, y0: 0.74, y1: 0.95 },
    entry: { left: { x: 0.86, y: 0.86 }, right: { x: 0.14, y: 0.86 } },
    shelter: { x: 0.30, y: 0.78 },
    perches: [
      {
        id: 'window',
        name: '窗台',
        x: 0.905,
        y: 0.520,
        scale: 0.68,
        texts: [
          '窗口里有人在剥橘子。',
          '我坐着，他就看了我一眼。',
          '玻璃凉，坐不住。',
        ],
      },
      {
        id: 'branch',
        name: '树杈',
        x: 0.135,
        y: 0.30,
        scale: 0.58,
        texts: ['这棵树我上得来。', '树叶挡着，谁也看不见我。'],
      },
    ],
    spots: [
      {
        id: 'door',
        name: '红门',
        x: 0.50,
        y: 0.86,
        texts: ['门关着，里面有人说话。', '门缝里有饭香。'],
      },
      {
        id: 'tree',
        name: '老槐树',
        x: 0.28,
        y: 0.80,
        texts: ['树底下凉快。', '有片叶子掉在我头上。'],
      },
    ],
    sparrows: [
      { id: 'mid-1', x: 0.42, y: 0.80 },
      { id: 'mid-2', x: 0.64, y: 0.82 },
    ],
    pickups: [
      { id: 'leaf', name: '落叶', x: 0.28, y: 0.88 },
      { id: 'button', name: '纽扣', x: 0.62, y: 0.90 },
      { id: 'pinecone', name: '松果', x: 0.78, y: 0.87 },
    ],
  },

  {
    id: 'end',
    name: '巷尾',
    image: 'assets/scenes/jingxiang-end.webp',
    ground: { x0: 0.03, x1: 0.97, y0: 0.70, y1: 0.95 },
    entry: { left: { x: 0.86, y: 0.86 }, right: { x: 0.14, y: 0.86 } },
    shelter: { x: 0.45, y: 0.78 },
    perches: [
      {
        id: 'bench',
        name: '长椅',
        x: 0.138,
        y: 0.600,
        scale: 0.7,
        texts: ['椅面是暖的。', '有人刚走，还剩一点温度。'],
      },
      {
        id: 'pot',
        name: '花盆沿',
        x: 0.862,
        y: 0.625,
        scale: 0.62,
        texts: ['盆沿窄，站得住。', '这儿有土腥味。'],
      },
      {
        id: 'tile-roof',
        name: '瓦顶',
        x: 0.30,
        y: 0.19,
        scale: 0.55,
        texts: ['这家的屋顶，我熟。', '从这儿看，整条巷子都矮了。'],
      },
    ],
    spots: [
      {
        id: 'benchside',
        name: '长椅下',
        x: 0.22,
        y: 0.88,
        texts: ['椅脚下有人掉了一粒花生。', '我在这儿等了一会儿，没人来。'],
      },
      {
        id: 'step',
        name: '石阶',
        x: 0.55,
        y: 0.78,
        texts: ['台阶上晒得到太阳。', '台阶缝里长了草，我扒了两下。'],
      },
    ],
    sparrows: [
      { id: 'end-1', x: 0.50, y: 0.80 },
    ],
    pickups: [
      { id: 'coin', name: '硬币', x: 0.22, y: 0.88 },
      { id: 'bell', name: '小铃铛', x: 0.76, y: 0.88 },
    ],
  },
];

/** 地面带的逻辑像素矩形 */
export function groundOf(scene) {
  const g = scene.ground;
  return {
    x0: Math.round(g.x0 * SCENE.w),
    x1: Math.round(g.x1 * SCENE.w),
    y0: Math.round(g.y0 * SCENE.h),
    y1: Math.round(g.y1 * SCENE.h),
  };
}

/** 把一个归一化点位换成逻辑像素 */
export function toPx(p) {
  return { x: Math.round(p.x * SCENE.w), y: Math.round(p.y * SCENE.h) };
}

/**
 * 把任意点夹进地面带。margin 给出横向余量（宠物站在边上时身体不被裁掉），
 * 可以不给。
 */
export function clampToGround(scene, x, y, margin = 0) {
  const g = groundOf(scene);
  const cy = Math.min(g.y1, Math.max(g.y0, y));
  let l = g.x0 + margin;
  let r = g.x1 - margin;
  if (l > r) {
    // 余量比这一行还宽（理论上不该发生），退化成中线一点，不返回非法区间
    const mid = (l + r) / 2;
    l = mid;
    r = mid;
  }
  return { x: Math.min(r, Math.max(l, x)), y: cy };
}

/** 场景在该方向的邻居；没有就返回 null（走到一头就到头了） */
export function neighborOf(scenes, index, dir) {
  const next = index + dir;
  return next >= 0 && next < scenes.length ? scenes[next] : null;
}

/** 浏览器里加载一张背景图；失败时 reject，让调用方停在加载阶段报错 */
export function loadSceneImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`场景图加载失败：${url}`));
    image.src = url;
  });
}
