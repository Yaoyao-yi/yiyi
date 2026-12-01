// 场景的几何与机制：常量、坐标换算、夹取、邻居查找、背景图加载。
// 一座城的场景数据住在 ./cities/ 下，一城一档（井巷在 ./cities/jingxiang.js）。
//
// 坐标一律写**归一化值（0–1）**，加载时乘以画布尺寸换成逻辑像素。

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
