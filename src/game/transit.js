// 交通：走到站点、选一座城、过场、落地。
//
// 抽出来是因为这块只在「跨城」那一下发生：淡出、黑屏加载、换城、重建世界、
// 淡入。它和每帧的走动、判定没有交集，只在跨越的那一刻被调用。
//
// 站点数据挂在城上（cities/*.js 的 station 字段），本档不认识任何一座具体的城。

import { toPx, SPOT_RADIUS, clampToGround } from '../scene/scenes.js';
import { CITIES, cityOf } from '../scene/cities/index.js';
import { FADE_MS, placeAt } from './scene-switch.js';
import { createSparrows } from './sparrows.js';
import { createPickups } from './pickups.js';
import { AUTONOMY_MS } from './autonomy.js';
import { pushCity } from './save.js';

/** 点中站点的半径（逻辑像素）。与 PERCH_HIT 同值，但不是同一条规矩，各改各的 */
export const STATION_HIT = 96;

/** 黑屏至少这么久（毫秒）：换城的顿挫感要够，一闪而过像卡了一下 */
export const TRAVEL_HOLD_MS = 1200;

/** 线路图要列的那些城：除当前城以外的其余城 */
export function destinationsOf(cityId) {
  const here = cityOf(cityId).id;
  return CITIES.filter((c) => c.id !== here);
}

/**
 * 站点闸：图要对、位置要在地面带里、而且要**走得到**。
 *
 * 第三条件是这条闸存在的理由：坐标落在地面带里不等于猫站得上去——左右边缘
 * 各有 edgeMargin 的余量，站点落在余量里，玩家看得到牌子、点一辈子也开不了
 * 线路图，而且每一步看起来都正常。
 */
export function assertStations(cities, edgeMargin) {
  for (const city of cities) {
    const st = city.station;
    if (!st) {
      throw new Error(`「${city.name}」没有站点：玩家到了这座城就再也去不了别的城。`);
    }
    const first = city.scenes[0];
    if (st.sceneId !== first.id) {
      throw new Error(
        `「${city.name}」的站点画在「${st.sceneId}」上，但进城第一张是「${first.id}」`
        + '——新到的人在第一张图上找不到车。',
      );
    }
    const g = first.ground;
    if (!(st.x >= g.x0 && st.x <= g.x1 && st.y >= g.y0 && st.y <= g.y1)) {
      throw new Error(
        `「${city.name}」的站点 (${st.x}, ${st.y}) 落在地面带 [${g.x0}–${g.x1}] × [${g.y0}–${g.y1}] 外面。`,
      );
    }
    const p = toPx(st);
    const q = clampToGround(first, p.x, p.y, edgeMargin);
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d > STATION_HIT) {
      throw new Error(
        `「${city.name}」的站点走不到：夹到可站范围后差 ${Math.round(d)} 像素`
        + `（超过命中半径 ${STATION_HIT}），玩家点上去猫只会停在半路。`,
      );
    }
  }
}

/** 这一下点中的站点；当前这张图上没有站点就返回 null */
export function stationAt(game, x, y) {
  const st = game.station;
  if (!st) return null;
  return Math.hypot(x - st.x, y - st.y) <= STATION_HIT ? st : null;
}

/**
 * 把一座城摊成一张世界表：兴趣点、落脚点、麻雀、小物件，外加彩蛋句。
 *
 * 开局与换城走同一条路。分两份写迟早漂成两套规矩——换城时忘了按存档播种，
 * 回去就把已存的到访次数写回 1，玩家看着像进度被吞了。
 */
export function buildWorld(game) {
  const { profile } = game;

  game.spots = flatten(game.scenes, 'spots').map((s) => {
    const visits = profile.visits[s.id] ?? 0;
    return {
      ...toPx(s), id: s.id, scene: s.scene, name: s.name,
      radius: s.radius ?? SPOT_RADIUS, texts: s.texts,
      armed: true, visits, visited: visits > 0,
    };
  });
  game.perches = flatten(game.scenes, 'perches').map((p) => ({
    ...toPx(p), id: p.id, scene: p.scene, name: p.name,
    scale: p.scale, texts: p.texts,
  }));
  game.sparrows = createSparrows(flatten(game.scenes, 'sparrows').map(withPx));
  game.pickups = createPickups(flatten(game.scenes, 'pickups').map(withPx), profile.picked);
  game.useCityEgg();
}

/** 出发：进过场第一段。已经在过场里、或者没有加载器就不接 */
export function startTravel(game, dest) {
  // 没有加载器就不接：挂了 travel 却永远等不到场景表，黑屏不会结束、也没有错误路径
  if (game.travel || !game.onTravel) return false;
  game.stationOpen = false;
  game.travelTarget = null;
  game.target = null;
  game.bubble = null;
  game.idleMs = 0;
  game.travel = { phase: 'out', t: 0, dest, scenes: null, error: null };

  // 加载交给 main.js（它手里有 fail 面板）；这里只把结果收下。
  // 包一层 Promise.resolve：加载器同步返回 undefined 时 .then 会当场抛
  Promise.resolve(game.onTravel(dest)).then(
    (scenes) => { if (game.travel) game.travel.scenes = scenes; },
    (error) => { if (game.travel) game.travel.error = error; },
  );
  return true;
}

/**
 * 过场每帧推进一步，返回这一帧发生了什么事（`{ type: 'arrived' }` /
 * `{ type: 'error', error }` / null）。事件交给 game.js 转给 main.js，
 * 本档不碰 DOM，也不自己报错。
 */
export function stepTravel(game, dt) {
  const tr = game.travel;
  if (!tr) return null;
  tr.t += dt;

  if (tr.phase === 'out') {
    if (tr.t < FADE_MS / 1000) return null;
    tr.phase = 'hold';
    tr.t = 0;
    return null;
  }

  // hold：黑屏至少 1.2 秒；图没加载完就继续黑着，不让半张缺图的场景亮起来
  if (tr.t < TRAVEL_HOLD_MS / 1000) return null;
  if (tr.error) {
    const error = tr.error;
    game.travel = null;
    return { type: 'error', error };
  }
  if (!tr.scenes) return null;

  arriveAt(game, tr.scenes, game.spawn);
  return { type: 'arrived' };
}

/**
 * 落地：换场景表、记下新城、重建世界、放到出生点、淡入并打一声招呼。
 *
 * 这张清单是「换城」的全部内容。少一步就有一处对不上：不重建世界，新城的
 * 兴趣点与小物件全是空的；不按存档播种，回城时已存的到访次数会被写回 1。
 */
export function arriveAt(game, loadedScenes, spawn) {
  const dest = game.travel.dest;

  game.scenes = loadedScenes;
  game.sceneIndex = 0;
  game.profile.city = dest.id;
  // 行程线记「去过哪几座城」：到站就记一笔，已在数组里的不重复（来回换城不堆重复项）
  pushCity(game.profile, dest.id);

  // 上一座城留下的瞬态一律清掉：跳、落脚点、缩小、气泡、爪印、走的目标、面板
  game.perchId = null;
  game.jump = null;
  game.sizeMul = 1;
  game.bubble = null;
  game._prints = [];
  game.target = null;
  game.travelTarget = null;
  game.stationOpen = false;
  game.idleMs = 0;
  game.holdMs = AUTONOMY_MS;

  buildWorld(game);
  placeAt(game, spawn);

  game.travel = null;
  // 从全黑淡入：过场结束时画面是纯黑，用换场景那 0.85 封顶会漏出一下街景
  game.fade = { t: 0, dur: FADE_MS / 1000, from: 1 };
  if (dest.station?.arrive) game.say(dest.station.arrive);
  game._persist();
}

/**
 * 到站的判据是「走到当初点的那个点上」，不是「离站点多近」。
 * 按半径判的话，点站点附近的地面、猫自己溜达到站点边，线路图都会自己弹开。
 */
export function updateStation(game, arriveDist) {
  if (game.travel || game.jump) return;

  if (game.travelTarget) {
    const d = Math.hypot(game.pet.x - game.travelTarget.x, game.pet.y - game.travelTarget.y);
    if (d <= arriveDist) {
      game.travelTarget = null;
      game.stationOpen = true;
    }
    return;
  }

  // 猫走开了就把面板收起来：站着不动的面板挡着街，也容易被当成卡住
  if (game.stationOpen) {
    const st = game.station;
    if (!st || Math.hypot(game.pet.x - st.x, game.pet.y - st.y) > STATION_HIT) {
      game.stationOpen = false;
    }
  }
}

/** 把这座城各个场景里同名的列表摊平，每项带上 scene、去重后的 id，以及原始 kind */
function flatten(scenes, key) {
  const out = [];
  for (const sc of scenes) {
    for (const item of sc[key] ?? []) {
      out.push({ ...item, scene: sc.id, kind: item.id, id: `${sc.id}:${item.id}` });
    }
  }
  return out;
}

/** 归一化坐标 → 逻辑像素，其余字段原样带着 */
function withPx(item) {
  return { ...item, ...toPx(item) };
}
