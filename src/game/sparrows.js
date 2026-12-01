// 麻雀：街上唯一的别的活物。停在三个点上，猫走近就飞走，几秒后落回来。
//
// 位置是地图数据，写在 scene/street.js 的 SPARROW_PERCHES；这里只管状态与画法。

import { depthScale } from '../scene/street.js';

export const SPARROW_SCARE = 150; // 猫到这么近，停着的麻雀起飞
export const SPARROW_FLY_MS = 700; // 起飞到离场（飞走那段要看得见）
export const SPARROW_BACK_MS = 4500; // 从起飞算起，这么久之后落回原位

/** 按栖息点建一份可变状态；perches 是只读的地图数据，不改它 */
export function createSparrows(perches) {
  return perches.map((p) => ({ ...p, state: 'perch', since: 0 }));
}

/**
 * 推进每只麻雀。
 * 只有 perch 能被惊起——已经飞走的不再响应，否则每帧都会重置计时，麻雀永远回不来。
 */
export function updateSparrows(sparrows, pet, now) {
  for (const s of sparrows) {
    if (s.state === 'perch' && Math.hypot(pet.x - s.x, pet.y - s.y) <= SPARROW_SCARE) {
      s.state = 'fly';
      s.since = now;
    }
    if (s.state === 'fly' && now - s.since >= SPARROW_FLY_MS) {
      s.state = 'gone';
      s.since = now;
    }
    if (s.state === 'gone' && now - s.since >= SPARROW_BACK_MS - SPARROW_FLY_MS) {
      // 落回来之前先看一眼：猫还站在旁边就继续躲着。
      // 不这一看的话，麻雀会落在猫头上又立刻再飞一次，看着像闪烁。
      if (Math.hypot(pet.x - s.x, pet.y - s.y) > SPARROW_SCARE) {
        s.state = 'perch';
        s.since = now;
      }
    }
  }
}

/** 画在宠物之下：麻雀停在地上，猫走过去时该压住它 */
export function drawSparrows(ctx, sparrows, now) {
  for (const s of sparrows) {
    if (s.state === 'gone') continue;

    let x = s.x;
    let y = s.y;
    let alpha = 1;
    if (s.state === 'fly') {
      const t = Math.min(1, (now - s.since) / SPARROW_FLY_MS);
      y -= t * 130;
      x += Math.sin(t * 7) * 16;
      alpha = 1 - t * 0.85;
    }
    // 停着时轻轻点头啄食
    const peck = s.state === 'perch' ? (Math.sin(now / 260 + s.x) + 1) * 0.5 : 0;
    drawBird(ctx, x, y, alpha, peck, s.state === 'fly', depthScale(s.y));
  }
}

function drawBird(ctx, x, y, alpha, peck, flying, s) {
  ctx.save();
  ctx.globalAlpha = alpha;

  // 影子只有停在地上时才有
  if (!flying) {
    ctx.globalAlpha = alpha * 0.18;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 13 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }

  // 身体：灰褐色一团
  ctx.fillStyle = '#8a7a68';
  ctx.beginPath();
  ctx.ellipse(x, y - 12 * s + peck * 3 * s, 13 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // 头
  ctx.beginPath();
  ctx.arc(x + 9 * s, y - 20 * s + peck * 4 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();

  // 翅膀：飞起来张开
  ctx.fillStyle = '#6f6154';
  ctx.beginPath();
  if (flying) {
    ctx.moveTo(x - 2 * s, y - 16 * s);
    ctx.lineTo(x - 16 * s, y - 26 * s);
    ctx.lineTo(x - 14 * s, y - 10 * s);
  } else {
    ctx.ellipse(x - 3 * s, y - 13 * s, 9 * s, 5 * s, -0.3, 0, Math.PI * 2);
  }
  ctx.fill();

  // 嘴
  ctx.fillStyle = '#e0a640';
  ctx.beginPath();
  ctx.moveTo(x + 15 * s, y - 21 * s + peck * 4 * s);
  ctx.lineTo(x + 22 * s, y - 19 * s + peck * 4 * s);
  ctx.lineTo(x + 15 * s, y - 17 * s + peck * 4 * s);
  ctx.fill();

  // 尾巴
  ctx.fillStyle = '#6f6154';
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 14 * s);
  ctx.lineTo(x - 22 * s, y - 19 * s);
  ctx.lineTo(x - 12 * s, y - 9 * s);
  ctx.fill();

  ctx.restore();
}
