// 猫的一天：没人管的时候，它自己找事做。
//
// 抽出来是因为 game.js 越过 500 行，而这块的时间线自成一题：
// 站着多久坐下、坐多久趴下、闲多久起身——四个时限互相咬合，改一个就得改另一个。
// 放在一个档里，谁要调手感，来这一处就够。

import { groundOf, toPx, clampToGround } from '../scene/scenes.js';
import { jumpToPerch, jumpToGround } from './jump.js';

// 闲置超过这么久，就自己去找点事做。
// 这条与下面三个姿态时限是一条时间线：坐姿、睡姿都必须落在它之前，否则那两个姿态永远看不到
export const AUTONOMY_MS = 5000;
// 玩家点过去的地方，它待够这么久才自己走；没人点的停留还是 AUTONOMY_MS。
// 来由：5 秒一到就走，刚把它点过去的人还没看清它落在哪儿，它已经挪开了
export const ORDER_HOLD_MS = 12000;
// 自己动起来分两层抽签：先四六分决定跳高处还是留在地面，地面这层再四六分决定奔点位还是随便走。
// 真实分布是四成高处、三成六点位、两成四随便走——两处 0.6 不是同一个数，别合并
export const PERCH_CHANCE = 0.4;
export const SPOT_CHANCE = 0.6;
export const SIT_MS = 1500;
export const SLEEP_MS = 3000;
export const SLEEP_ON_PERCH_MS = 3000;

/**
 * 猫的一天：没人管的时候它也会自己找事做。
 * 睡够了就起来——跳上一个落脚点、去某个点位、或者在街上随便找个地方。
 * 这条是「回来再看一眼」的理由：你不在，它也在过日子。
 */
export function updateAutonomy(game) {
  if (game.jump || game.target) return;
  // 玩家点的停留比没人管的久。放行就说明这次停留用掉了，下面各支自己决定动不动
  if (game.idleMs < game.holdMs) return;
  game.holdMs = AUTONOMY_MS;

  const sc = game.scene;

  if (game.perchId) {
    // 在高处待腻了，跳下来再挑个去处
    const g = groundOf(sc);
    jumpToGround(
      game,
      g.x0 + (g.x1 - g.x0) * game.rnd(),
      g.y0 + (g.y1 - g.y0) * 0.7,
      game._pickGroundTarget(sc),
    );
    return;
  }

  // 下雨不自己动：躲进避雨点就待着，直到雨停。不留这条，5 秒一到它就从屋檐下走开，
  // 「避雨」只剩五秒。上面高处那支不限，好让雨来时它从墙上下来去躲。
  if (game.weather.kind === 'rain') return;

  const perches = sc.perches ?? [];
  if (game.rnd() < PERCH_CHANCE && perches.length) {
    jumpToPerch(game, game._scenePerches()[Math.floor(game.rnd() * perches.length)]);
    return;
  }
  game.target = game._pickGroundTarget(sc);
  game.idleMs = 0;
}

/** 在街上挑一个地面去处：优先点位，其次随便一处。脚下那个点位不算去处，否则这一轮白挑 */
export function pickGroundTarget(game, sc, arriveDist) {
  const spots = (sc.spots ?? []).filter(
    (s) => Math.hypot(toPx(s).x - game.pet.x, toPx(s).y - game.pet.y) > arriveDist,
  );
  if (game.rnd() < SPOT_CHANCE && spots.length) {
    const s = spots[Math.floor(game.rnd() * spots.length)];
    return clampToGround(sc, toPx(s).x, toPx(s).y, game.edgeMargin());
  }
  const g = groundOf(sc);
  return clampToGround(
    sc,
    g.x0 + (g.x1 - g.x0) * game.rnd(),
    g.y0 + (g.y1 - g.y0) * game.rnd(),
    game.edgeMargin(),
  );
}

/** 背视图的斜率阈值：向上的分量要超过横向这么多倍才翻背面，否则 45 度斜着走仍是正脸 */
export const BACK_VIEW_SLOPE = 0.7;

/**
 * 姿态：同一帧里谁说了算，从上往下排。
 * 手推的强制姿态最高，其次开心、跳、高处、走动，最后才是「闲了多久」那两条。
 */
export function updatePose(game, moving) {
  if (game.forcedPose) {
    game.pose = game.forcedPose;
  } else if (game.time < game.happyUntil) {
    game.pose = 'happy';
  } else if (game.jump) {
    game.pose = 'base';
  } else if (game.perchId) {
    game.pose = game.idleMs > SLEEP_ON_PERCH_MS ? 'sleep' : 'sit';
  } else if (moving) {
    game.pose = game.moveDir.dy < -Math.abs(game.moveDir.dx) * BACK_VIEW_SLOPE ? 'back' : 'base';
  } else if (game.idleMs > SLEEP_MS) {
    game.pose = 'sleep';
  } else if (game.idleMs > SIT_MS) {
    game.pose = 'sit';
  } else {
    game.pose = 'base';
  }
}

/** 下雨时猫自己找地方躲。一场雨只接管一次：接管多了会像「点哪都不听」 */
export function updateShelter(game) {
  if (game.weather.kind !== 'rain' || game._shelterDone) return;
  if (game.target || game.jump || game.perchId) return;
  game._shelterDone = true;
  game.target = clampToGround(
    game.scene,
    toPx(game.scene.shelter).x,
    toPx(game.scene.shelter).y,
    game.edgeMargin(),
  );
  game.idleMs = 0;
}
