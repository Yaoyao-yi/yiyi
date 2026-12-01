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
 * 兴趣点：走到附近会触发一句话。
 * 位置是量着这张图定的，都落在可行走区内（PET 2-5 钉住这条）。
 * 换城市图时连同 VANISH / EDGE / WALK_AREA 一起改。
 */
export const SPOTS = [
  { id: 'noodle', name: '面馆', x: 340, y: 1190, radius: 130, text: '面馆的蒸汽从门缝里挤出来，混着葱花的香味。' },
  { id: 'tree', name: '老树下', x: 830, y: 1480, radius: 130, text: '老树底下有块晒暖的石阶，猫在上面打了个滚。' },
  { id: 'stone', name: '石阶边', x: 900, y: 1750, radius: 130, text: '石阶边放着半碗清水，不知是谁留给路过的猫的。' },
];

/** 重新武装的倍数：离开到半径的这么多倍之外才算真的走了，再进来才会再触发 */
export const SPOT_REARM = 1.25;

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
