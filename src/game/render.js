// 世界绘制：光环、气泡、爱心、爪印、调试叠层。
//
// 抽出来是因为 game.js 已经顶到 500 行上限，而这里的东西全是「怎么画」，
// 与「什么时候画什么」是两件事：改视觉不该动到走动与判定。
//
// 每个函数都吃一个 game 实例（鸭子类型），因为它要读的位置、时间、状态
// 本来就散在实例上；再拆一层参数表只会把「谁拥有状态」搞糊。
//
// HEART_MS / EGG_MS 放在这里，是因为它们同时是「更新时的时长」和「淡出的时长」：
// 两处必须同一个数，分开放迟早对不上。

import { groundOf, PERCH_HIT } from '../scene/scenes.js';
import { FADE_MS } from './scene-switch.js';

export const HEART_MS = 900;
export const PRINT_MS = 8000;
export const EGG_MS = 4000;

/** 地面光环 + 浮标：告诉玩家这里有个点可以走 */
export function drawSpots(g) {
  const { ctx } = g;
  for (const spot of g._sceneSpots()) {
    const rx = spot.radius;
    const ry = rx * 0.34;
    const ring = () => {
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, rx, ry, 0, 0, Math.PI * 2);
    };

    // 先铺一层暖色光晕：浅色石板路上，只有一圈细虚线是看不见的
    ctx.save();
    ctx.strokeStyle = spot.visited ? 'rgba(190,140,70,0.10)' : 'rgba(255,160,50,0.22)';
    ctx.lineWidth = 16;
    ring();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = spot.visited ? 'rgba(170,120,60,0.45)' : 'rgba(214,116,32,0.95)';
    ctx.lineWidth = Math.max(2.5, 4);
    ctx.setLineDash([12, 10]);
    ring();
    ctx.stroke();
    ctx.restore();

    const bob = Math.sin(g.time / 320 + spot.x) * 5;
    drawHint(g, spot.x, spot.y - ry - 30 + bob, spot.visited);
  }
}

/** 浮在地面上方的小气泡图标：半透明 UI 风格，不伪装成手绘美术 */
function drawHint(g, x, y, visited) {
  const { ctx } = g;
  const w = 42;
  const h = 30;
  const tail = 8;

  ctx.save();
  ctx.globalAlpha = visited ? 0.4 : 0.95;
  ctx.fillStyle = 'rgba(255,252,246,0.94)';
  ctx.strokeStyle = 'rgba(96,72,40,0.85)';
  ctx.lineWidth = Math.max(1.5, 2.5);

  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
  ctx.moveTo(x - 5, y + h / 2);
  ctx.lineTo(x, y + h / 2 + tail);
  ctx.lineTo(x + 5, y + h / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(120,92,50,0.9)';
  for (const k of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.arc(x + k * 10, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 落脚点标记：告诉玩家「这儿能跳上去」。UI 风格，不伪装成美术 */
export function drawPerches(g) {
  const { ctx } = g;
  for (const p of g._scenePerches()) {
    const on = g.perchId === p.id;
    const bob = Math.sin(g.time / 380 + p.x) * 4;
    const y = p.y + bob;

    ctx.save();
    // 先一层暖光晕：照片背景里一个孤立小圆点容易被吃掉
    const grd = ctx.createRadialGradient(p.x, y, 0, p.x, y, 52);
    grd.addColorStop(0, on ? 'rgba(255,206,120,0.45)' : 'rgba(255,206,120,0.85)');
    grd.addColorStop(1, 'rgba(255,206,120,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(p.x, y, 52, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = on ? 0.45 : 1;
    ctx.fillStyle = 'rgba(255,248,236,0.96)';
    ctx.strokeStyle = 'rgba(120,84,40,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 爪印：一个掌垫 + 三个脚趾
    ctx.fillStyle = 'rgba(120,84,40,0.92)';
    ctx.beginPath();
    ctx.ellipse(p.x, y + 3.5, 5.5, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(p.x + k * 5, y - 4.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** 头顶气泡：说一句话，到时消失，最后 0.5 秒淡出 */
export function drawBubble(g) {
  const { ctx, pet } = g;
  if (!g.bubble) return;

  const left = g.bubble.until - g.time;
  const alpha = left < 500 ? Math.max(0, left / 500) : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '28px "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
  const lines = wrapText(ctx, g.bubble.text, 600);
  const lineH = 38;
  const padX = 24;
  const padY = 16;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
  const h = lines.length * lineH + padY * 2;

  const { cy, ry } = g.bodyBox();
  const x = Math.min(g.W - w / 2 - 16, Math.max(w / 2 + 16, pet.x));
  const y = Math.max(16, cy - ry - 22 - h);

  ctx.fillStyle = 'rgba(255,252,246,0.96)';
  ctx.strokeStyle = 'rgba(96,72,40,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y, w, h, 14);
  ctx.moveTo(x - 9, y + h);
  ctx.lineTo(x, y + h + 14);
  ctx.lineTo(x + 9, y + h);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4a3a26';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, x, y + padY + lineH * (i + 0.5)));
  ctx.restore();
}

/** 头顶飘起的爱心：心情好、又站着不动时才出现 */
export function drawHearts(g) {
  if (!g.ctx) return;
  // 集齐八件那一下改画一阵心，比平常那一颗密
  if (g.time < g._eggUntil) {
    drawEggHearts(g);
    return;
  }
  if (!g.heartUntil || g.time > g.heartUntil) return;

  const { ctx, pet } = g;
  const left = g.heartUntil - g.time;
  const t = 1 - left / HEART_MS; // 0 → 1，往上飘的过程
  const alpha = Math.min(1, left / 300);
  const { cy, ry } = g.bodyBox();
  const x = pet.x;
  const y = cy - ry - 10 - t * 54;
  const s = (16 + 8) * (0.7 + 0.3 * t);

  ctx.save();
  ctx.globalAlpha = alpha * 0.9;
  ctx.fillStyle = '#ff6f91';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x + s * 1.1, y + s * 0.1, x + s * 0.6, y - s * 0.9, x, y - s * 0.3);
  ctx.bezierCurveTo(x - s * 0.6, y - s * 0.9, x - s * 1.1, y + s * 0.1, x, y + s * 0.9);
  ctx.fill();
  ctx.restore();
}

/** 集齐八件那一下：五颗心错开相位同时升起 */
function drawEggHearts(g) {
  const { ctx, pet } = g;
  const left = g._eggUntil - g.time;
  const t = 1 - left / EGG_MS;
  const { cy, ry } = g.bodyBox();

  ctx.save();
  ctx.globalAlpha = Math.min(1, left / 700) * 0.92;
  ctx.fillStyle = '#ff6f91';
  for (let i = 0; i < 5; i += 1) {
    const ph = (t + i * 0.17) % 1;
    const x = pet.x + Math.sin((i + 1) * 2.1 + t * 6) * 70;
    const y = cy - ry - 8 - ph * 130;
    const s = (14 + 8) * (1 - ph * 0.35);
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x + s * 1.1, y + s * 0.1, x + s * 0.6, y - s * 0.9, x, y - s * 0.3);
    ctx.bezierCurveTo(x - s * 0.6, y - s * 0.9, x - s * 1.1, y + s * 0.1, x, y + s * 0.9);
    ctx.fill();
  }
  ctx.restore();
}

/** 雪地爪印：越接近消失越淡 */
export function drawPrints(g) {
  if (!g._prints.length) return;
  const { ctx } = g;
  for (const p of g._prints) {
    if (p.scene && p.scene !== g.scene.id) continue;
    const left = PRINT_MS - (g.time - p.born);
    if (left <= 0) continue;

    ctx.save();
    ctx.globalAlpha = Math.min(1, left / PRINT_MS) * 0.55;
    ctx.fillStyle = '#7f96ad';
    // 一个掌垫 + 三个脚趾：光两个小圆点认不出是脚印，也小得看不见
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.ellipse(p.x + k * 8, p.y - 10, 3.6, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** 调试叠层：按 D 打开，看锚点、可行走轮廓、兴趣点半径 */
export function drawDebug(g) {
  const { ctx, pet } = g;
  ctx.save();

  ctx.strokeStyle = '#ff2d55';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pet.x - 36, pet.y);
  ctx.lineTo(pet.x + 36, pet.y);
  ctx.moveTo(pet.x, pet.y - 36);
  ctx.lineTo(pet.x, pet.y + 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,45,85,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  const g0 = groundOf(g.scene);
  ctx.strokeRect(g0.x0, g0.y0, g0.x1 - g0.x0, g0.y1 - g0.y0);
  ctx.setLineDash([]);

  // 兴趣点半径，看触发范围跟光环对不对得上
  ctx.strokeStyle = 'rgba(80,180,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  for (const spot of g._sceneSpots()) {
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, spot.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 落脚点：绿圈是能跳上去的地方
  ctx.strokeStyle = 'rgba(80,255,140,0.85)';
  ctx.lineWidth = 2;
  for (const p of g._scenePerches()) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, PERCH_HIT, 0, Math.PI * 2);
    ctx.stroke();
  }

  const pose = pet.data.poses[g.pose];
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(24, 150, 640, 260);
  ctx.fillStyle = '#9ef0b8';
  ctx.font = '26px ui-monospace, Consolas, monospace';
  ctx.fillText(`pose   ${g.pose}  (${pose.w}x${pose.h})`, 44, 194);
  ctx.fillText(`anchor ${pose.anchorX}, ${pose.anchorY}  scale ${pose.scale}`, 44, 230);
  ctx.fillText(`pos    ${pet.x.toFixed(0)}, ${pet.y.toFixed(0)}  idle ${(g.idleMs / 1000).toFixed(1)}s`, 44, 266);
  ctx.fillText(`mood   ${Math.round(g.mood)}  walked ${Math.round(g.profile.walked)}`, 44, 302);
  ctx.fillText(`sky    ${g.weather.kind}  picked ${g.profile.picked.length}/${g.pickups.length}`, 44, 338);
  ctx.fillText(`scene  ${g.scene.id}  perch ${g.perchId ?? '-'}  jump ${g.jump ? '1' : '0'}`, 44, 374);

  ctx.restore();
}

/**
 * 换场景的淡入：整屏压一层深色，按剩余时间从黑里亮起来。
 * 不做的话换图看起来像卡帧，玩家会以为点错了。
 */
export function drawFade(g) {
  if (!g.fade) return;
  const { ctx, W, H, fade } = g;
  const a = 1 - Math.min(1, fade.t / fade.dur);
  // 换场景封顶 0.85（那张图本来就该亮着）；从过场回来时上一帧是纯黑，得从 1 起
  const cap = fade.from ?? 0.85;
  ctx.save();
  ctx.globalAlpha = a * cap;
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** 四种交通各一个颜色。只影响画什么颜色，不接任何行为分支 */
const STATION_COLORS = {
  bus: '#e8a33d', cable: '#6fb1e0', ferry: '#5fc7a8', metro: '#b07be0',
};

/**
 * 站点：地上一圈影子 + 一根立杆 + 一块圆牌 + 名称。
 * 只画「当前这张图上的站」——站点是这张图上的一个地方，不是全局挂件。
 */
export function drawStation(g) {
  const st = g.station;
  if (!st) return;
  const { ctx } = g;
  const color = STATION_COLORS[st.kind] ?? '#e8a33d';
  const cx = st.x;
  const cy = st.y - 56;

  ctx.save();
  // 地上的影子：让它看着是站在这条街上的，而不是贴在图上的
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = '#1a1410';
  ctx.beginPath();
  ctx.ellipse(st.x, st.y, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 立杆
  ctx.strokeStyle = '#20262e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(st.x, st.y);
  ctx.lineTo(st.x, cy + 20);
  ctx.stroke();

  // 圆牌
  ctx.fillStyle = '#1b222b';
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 牌里的三角箭头：告诉玩家「这里有车」，具体是哪一种看颜色与名称
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 9);
  ctx.lineTo(cx + 10, cy);
  ctx.lineTo(cx - 7, cy + 9);
  ctx.closePath();
  ctx.fill();

  // 名称浮在牌子上方，垫一块深色底：街景是照片，白字直接压上去读不出来
  ctx.font = '600 30px system-ui, "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(st.label).width;
  ctx.fillStyle = 'rgba(16,21,27,0.82)';
  ctx.fillRect(cx - tw / 2 - 12, cy - 34 - 20, tw + 24, 40);
  ctx.fillStyle = '#f4f8fc';
  ctx.fillText(st.label, cx, cy - 34);
  ctx.restore();
}

/**
 * 过场：淡出到黑、黑屏那行字。
 * 不复用 drawFade —— 那是淡入专用，alpha 封顶 0.85，压不出黑屏。
 */
export function drawTravel(g) {
  const tr = g.travel;
  if (!tr) return;
  const { ctx, W, H } = g;

  const a = tr.phase === 'out' ? Math.min(1, tr.t / (FADE_MS / 1000)) : 1;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#0b0f13';
  ctx.fillRect(0, 0, W, H);

  if (tr.phase === 'hold') {
    ctx.globalAlpha = Math.min(1, tr.t / 0.25);
    ctx.fillStyle = '#e8eef6';
    ctx.font = '600 34px system-ui, "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`往${tr.dest.name}去…`, W / 2, H * 0.46);
  }
  ctx.restore();
}

/** 按字折行：中文没有空格，逐字量宽度；不依赖任何字体资源 */
function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let cur = '';
  for (const ch of text) {
    if (cur && ctx.measureText(cur + ch).width > maxWidth) {
      lines.push(cur);
      cur = ch;
    } else {
      cur += ch;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
