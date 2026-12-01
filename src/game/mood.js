// 心情：涨多少、什么时候冒爱心。
//
// 心情只涨不跌——没有下降机制，也没有离线上线惩罚。抽出来是因为这几个数
// 得一起看：涨得太快第一天就满格，太慢一整天看不出变化。游戏里没有别的地方更这几个数。

import { HEART_MS } from './render.js';

const MOOD_MIN = 0;
const MOOD_MAX = 100;
const MOOD_START = 50;
export const MOOD_PER_STEP = 1200;
export const MOOD_FIRST_SPOT = 8;
export const MOOD_REPEAT_SPOT = 2;
export const MOOD_HAPPY_AT = 80;
const HEART_GAP_MS = 4000;

/** 心情夹到 0–100；拿不到数字时用初始值，不让一个坏值把整条心情条画歪 */
export function clampMood(v) {
  const n = Number.isFinite(v) ? v : MOOD_START;
  return Math.min(MOOD_MAX, Math.max(MOOD_MIN, n));
}

/** 只涨不跌。整数值变了才写档，站在点位上蹭不会一直落盘 */
export function addMood(game, delta) {
  const before = Math.round(game.mood);
  game.mood = clampMood(game.mood + delta);
  game.profile.mood = game.mood;
  if (Math.round(game.mood) !== before) game._persist();
}

/** 心情够高、又站着不动时，隔一会儿冒一颗爱心 */
export function updateHearts(game, moving) {
  if (moving || game.mood < MOOD_HAPPY_AT) {
    game._nextHeartAt = Math.max(game._nextHeartAt, game.time);
    game.heartUntil = 0;
    return;
  }
  if (game.time >= game._nextHeartAt) {
    game.heartUntil = game.time + HEART_MS;
    game._nextHeartAt = game.time + HEART_GAP_MS;
  }
  if (game.heartUntil && game.time > game.heartUntil) game.heartUntil = 0;
}
