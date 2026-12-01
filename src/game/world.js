// 街上的活物与拾取：兴趣点触发、麻雀飞、捡东西、爪印老化。
//
// 抽出来是因为 game.js 顶到了设计时线（500 行），而这一组是同一类事：
// 每帧把世界过一遍，看宠物在哪、世界该跟着怎么变。它们不改宠物的位置，
// 也不改玩家按下的意图——那是走动与输入的事。

import { SPOT_REARM } from '../scene/scenes.js';
import { updateSparrows } from './sparrows.js';
import { collectPickups } from './pickups.js';
import { MOOD_FIRST_SPOT, MOOD_REPEAT_SPOT } from './mood.js';
import { EGG_MS, PRINT_MS } from './render.js';

// 这两条同时管「更新时的时长」与「绘制时的淡出」：两处必须同一个数，
// 分开放迟早对不上，所以和用到它们的世界更新放在一起。
export const BUBBLE_MS = 3200;
export const HAPPY_MS = 1500;

/** 走到兴趣点附近就触发一次。站在高处、跳的途中都不触发地面点位 */
export function stepSpots(game) {
  const pet = game.pet;
  for (const spot of game._sceneSpots()) {
    const d = Math.hypot(pet.x - spot.x, pet.y - spot.y);
    if (spot.armed && !game.perchId && !game.jump && d <= spot.radius) {
      spot.armed = false;
      const pass = spot.visits;
      spot.visits += 1;
      spot.visited = true;
      game.profile.visits[spot.id] = spot.visits;
      game._trigger(spot.texts[pass % spot.texts.length], pass === 0 ? MOOD_FIRST_SPOT : MOOD_REPEAT_SPOT);
    } else if (!spot.armed && d > spot.radius * SPOT_REARM) {
      // 走远到 1.25 倍半径才重新武装：站在边界上蹭不会反复触发
      spot.armed = true;
    }
  }
  if (game.bubble && game.time > game.bubble.until) game.bubble = null;
}

/** 麻雀：猫走近就飞起来，过一会儿再落回原处 */
export function stepSparrows(game) {
  updateSparrows(game._sceneSparrows(), game.pet, game.time);
}

/** 踩到就叼起来。集齐全部才触发彩蛋。跳的途中与站在高处都不算踩到 */
export function stepPickups(game) {
  if (game.jump || game.perchId) return;
  const got = collectPickups(game._scenePickups(), game.pet);
  if (!got.length) return;
  const merged = new Set(game.profile.picked);
  for (const item of got) merged.add(item.id);
  game.profile.picked = [...merged];

  if (game.pickups.every((p) => p.taken)) {
    game._eggUntil = game.time + EGG_MS;
    game.bubble = { text: game.eggText, until: game.time + BUBBLE_MS };
    game.happyUntil = game.time + HAPPY_MS;
  }
  game._persist();
}

/** 雪地爪印只留一会儿，到点就清掉 */
export function agePrints(game) {
  if (!game._prints.length) return;
  game._prints = game._prints.filter((p) => game.time - p.born < PRINT_MS);
}
