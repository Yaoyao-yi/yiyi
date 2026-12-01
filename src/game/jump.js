// 跳：从地面跳上落脚点、从落脚点跳回地面。
//
// 抽出来是因为 game.js 越过 500 行，而这块是一整套独立的状态机：
// 起跳时记下两端，每帧按抛物线推进，落地时派发一次。
// 只看几何的话，它和「猫现在在哪、下一步去哪」没有关系。

import { PERCH_HIT, clampToGround } from '../scene/scenes.js';

/** 跳跃用时（毫秒）。起跳与落地各占一半观感，450 是首版手调的 */
export const JUMP_MS = 450;
const JUMP_ARC = 280; // 弧顶离两端的最大高度

/** 这一下点中的落脚点；没有就返回 null */
export function perchAt(game, x, y) {
  let best = null;
  let bestD = PERCH_HIT;
  for (const p of game._scenePerches()) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d <= bestD) { best = p; bestD = d; }
  }
  return best;
}

/** 跳上落脚点：落点带那个点自己的 scale，所以站在高处会小一号 */
export function jumpToPerch(game, perch) {
  game.target = null;
  game.perchId = null;
  game.jump = {
    t: 0, dur: JUMP_MS / 1000,
    from: { x: game.pet.x, y: game.pet.y, s: game.sizeMul },
    to: { x: perch.x, y: perch.y, s: perch.scale },
    landing: { type: 'perch', id: perch.id },
  };
  game.idleMs = 0;
}

/** 跳回地面；落地后还能接着走向 walkTo（不传就不走） */
export function jumpToGround(game, x, y, walkTo = null) {
  const to = clampToGround(game.scene, x, y, game.edgeMargin());
  game.target = null;
  game.perchId = null;
  game.jump = {
    t: 0, dur: JUMP_MS / 1000,
    from: { x: game.pet.x, y: game.pet.y, s: game.sizeMul },
    to: { x: to.x, y: to.y, s: 1 },
    landing: { type: 'ground', walkTo },
  };
  game.idleMs = 0;
}

/** 抛物线：横向走平滑曲线，纵向在两端之间抬一个正弦拱 */
export function stepJump(game, dt) {
  const j = game.jump;
  j.t += dt;
  const t = Math.min(1, j.t / j.dur);
  const e = t * t * (3 - 2 * t);
  game.pet.x = j.from.x + (j.to.x - j.from.x) * e;
  game.pet.y = j.from.y + (j.to.y - j.from.y) * e - Math.sin(Math.PI * t) * JUMP_ARC;
  game.sizeMul = j.from.s + (j.to.s - j.from.s) * e;
  if (t < 1) return;

  game.pet.x = j.to.x;
  game.pet.y = j.to.y;
  game.sizeMul = j.to.s;
  const landing = j.landing;
  game.jump = null;
  game.idleMs = 0;

  if (landing.type === 'perch') {
    game.perchId = landing.id;
    game._onLandPerch(landing.id);
  } else if (landing.walkTo) {
    game.target = landing.walkTo;
  }
}
