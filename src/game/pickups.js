// 街上散落的小物件：走到附近就叼起来，集齐八件触发一次彩蛋。
//
// 位置是地图数据，写在 scene/street.js 的 PICKUPS；这里只管状态与画法。
// 存档里记的是 id 不是下标——下标会随表格增删漂移。

import { depthScale } from '../scene/street.js';

export const PICK_RADIUS = 60;

/** 按地图数据建一份可变状态；已捡过的直接标成 taken，不重新出现 */
export function createPickups(items, picked = []) {
  const got = new Set(Array.isArray(picked) ? picked : []);
  return items.map((it) => ({ ...it, taken: got.has(it.id) }));
}

/** 走一步之后检查有没有踩到东西，返回这一帧新捡到的（可能不止一件） */
export function collectPickups(pickups, pet) {
  const got = [];
  for (const p of pickups) {
    if (p.taken) continue;
    if (Math.hypot(pet.x - p.x, pet.y - p.y) <= PICK_RADIUS) {
      p.taken = true;
      got.push(p);
    }
  }
  return got;
}

/** 画在宠物之下：猫走过去会盖住它 */
export function drawPickups(ctx, pickups, now) {
  for (const p of pickups) {
    if (p.taken) continue;
    const d = depthScale(p.y);
    // 轻轻上下浮，给个「可以去拿」的暗示；幅度很小，不然像在飞
    const bob = Math.sin(now / 520 + p.x) * 2.5 * d;
    drawItem(ctx, p.id, p.x, p.y + bob, 24 * d);
  }
}

function drawItem(ctx, id, x, y, s) {
  if (s <= 1) return;
  ctx.save();
  ctx.lineWidth = Math.max(1.2, s * 0.12);

  switch (id) {
    case 'feather': {
      ctx.strokeStyle = '#b08a5a';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5, y);
      ctx.quadraticCurveTo(x, y - s * 0.9, x + s * 0.5, y - s * 0.1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(176,138,90,0.7)';
      for (let i = -2; i <= 2; i += 1) {
        const t = 0.5 + i * 0.14;
        ctx.beginPath();
        ctx.moveTo(x + s * (t - 0.5), y - s * 0.16 * Math.cos(t * 2));
        ctx.lineTo(x + s * (t - 0.42), y - s * 0.42);
        ctx.stroke();
      }
      break;
    }
    case 'bottlecap': {
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.22, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f0d8b0';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.22, s * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'plane': {
      ctx.fillStyle = '#f2f2ee';
      ctx.strokeStyle = '#b9b6ac';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.5, y - s * 0.1);
      ctx.lineTo(x + s * 0.5, y - s * 0.6);
      ctx.lineTo(x + s * 0.1, y - s * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'pinecone': {
      ctx.fillStyle = '#7a5334';
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.28, s * 0.24, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,38,20,0.5)';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - s * 0.2, y - s * (0.28 + i * 0.18));
        ctx.lineTo(x + s * 0.2, y - s * (0.28 + i * 0.18));
        ctx.stroke();
      }
      break;
    }
    case 'leaf': {
      ctx.fillStyle = '#c98a3a';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.4, y - s * 0.05);
      ctx.quadraticCurveTo(x, y - s * 0.75, x + s * 0.4, y - s * 0.05);
      ctx.quadraticCurveTo(x, y + s * 0.2, x - s * 0.4, y - s * 0.05);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,20,0.7)';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.34, y - s * 0.04);
      ctx.lineTo(x + s * 0.3, y - s * 0.06);
      ctx.stroke();
      break;
    }
    case 'button': {
      ctx.fillStyle = '#6d8fbf';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.2, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2f4560';
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + k * s * 0.1, y - s * 0.2, s * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'coin': {
      ctx.fillStyle = '#d8a93c';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.2, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f6e0a0';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.2, s * 0.17, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'bell': {
      ctx.fillStyle = '#e0b64a';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.24, s * 0.26, Math.PI, 0);
      ctx.lineTo(x + s * 0.3, y - s * 0.2);
      ctx.lineTo(x - s * 0.3, y - s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y - s * 0.16, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = '#b08a5a';
      ctx.beginPath();
      ctx.arc(x, y - s * 0.2, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
