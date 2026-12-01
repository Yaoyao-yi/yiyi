// 换场景与淡入。
//
// 抽出来是因为这块只在「跨过一条边界」的瞬间发生：换图、把猫放到对侧入口、
// 清掉上一张图留下的状态、起一段淡入。它和每帧的走动、判定没有交集。

import { clampToGround, toPx } from '../scene/scenes.js';

/** 淡入时长（毫秒）。不淡的话看起来像卡帧，玩家会以为点错了 */
export const FADE_MS = 350;

/** 切到相邻场景。越界就不动：走到一头就到头了 */
export function switchScene(game, dir) {
  const next = game.sceneIndex + dir;
  const target = game.scenes[next];
  if (!target) return;
  game.sceneIndex = next;
  // 往右走就从左边进来，往左走就从右边进来
  placeAt(game, target.entry[dir > 0 ? 'right' : 'left']);
  game.target = null;
  game.jump = null;
  game.perchId = null;
  game.sizeMul = 1;
  game.bubble = null;
  game.fade = { t: 0, dur: FADE_MS / 1000 };
  game.idleMs = 0;
}

/** 把猫放到一个归一化入口点上，按地面带夹一遍，免得落到墙里 */
export function placeAt(game, entry) {
  const p = clampToGround(game.scene, toPx(entry).x, toPx(entry).y, game.edgeMargin());
  game.pet.x = p.x;
  game.pet.y = p.y;
}

/** 淡入计时。到点就清掉，绘制那头只在有值时画一层黑 */
export function stepFade(game, dt) {
  if (!game.fade) return;
  game.fade.t += dt;
  if (game.fade.t >= game.fade.dur) game.fade = null;
}
