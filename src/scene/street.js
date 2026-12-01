// 试验街区：真实城市美术的第一张背景图（1080x1920）。
//
// 这里有两类东西：
//   纯几何（可行走区、纵深缩放）—— 不依赖图片，测试可以直接 import
//   场景加载（loadStreetScene）—— 浏览器里加载背景图并画出来
//
// 几何参数是量着这张图定的：把所有路面收拢到一个消失点，
// 左右两条路缘线各经过一个实测交点，可行走区就是这两条线夹出来的梯形。
// 换城市图时，改下面 VANISH / EDGE 三个数即可，其余代码不动。

/** 画面纵向消失点（所有纵深线在这里交汇） */
export const VANISH = { x: 540, y: 715 };

/** 左右路缘线：与画面左右边缘相交的位置 */
export const EDGE = {
  left: { x: 0, y: 1560 },
  right: { x: 1080, y: 1620 },
};

/** 可行走纵向范围。上界取路面还够宽的地方，下界留出画面底边 */
export const WALK_AREA = { y0: 1150, y1: 1860 };

const kLeft = (EDGE.left.x - VANISH.x) / (EDGE.left.y - VANISH.y);
const kRight = (EDGE.right.x - VANISH.x) / (EDGE.right.y - VANISH.y);

/** 该高度上可行走区的左边界 */
export function leftAt(y) {
  return Math.max(0, VANISH.x + kLeft * (y - VANISH.y));
}

/** 该高度上可行走区的右边界 */
export function rightAt(y) {
  return Math.min(1080, VANISH.x + kRight * (y - VANISH.y));
}

/** 把任意点夹进可行走梯形。先夹 y 再按该行的左右边界夹 x */
export function clampToWalkArea(x, y) {
  const cy = Math.min(WALK_AREA.y1, Math.max(WALK_AREA.y0, y));
  return {
    x: Math.min(rightAt(cy), Math.max(leftAt(cy), x)),
    y: cy,
  };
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

/** 可行走梯形的四个顶点，调试叠层用 */
export function walkPolygon() {
  return [
    [leftAt(WALK_AREA.y0), WALK_AREA.y0],
    [rightAt(WALK_AREA.y0), WALK_AREA.y0],
    [rightAt(WALK_AREA.y1), WALK_AREA.y1],
    [leftAt(WALK_AREA.y1), WALK_AREA.y1],
  ];
}
