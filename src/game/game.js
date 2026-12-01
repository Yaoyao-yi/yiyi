import {
  SCENE, SCENE_EDGE, PERCH_HIT,
  toPx, clampToGround, neighborOf,
} from '../scene/scenes.js';
import { DEFAULT_CITY, cityOf } from '../scene/cities/index.js';
import { Weather, drawWeatherBack, drawWeatherFront } from '../scene/weather.js';
import { drawSparrows } from './sparrows.js';
import { drawPickups } from './pickups.js';
import { drawHud } from './hud.js';
import {
  drawSpots, drawPerches, drawBubble, drawHearts, drawPrints, drawDebug, drawFade,
  drawStation, drawTravel,
} from './render.js';
import { emptyProfile, DEFAULT_NAME } from './save.js';
import {
  BUBBLE_MS, HAPPY_MS, stepSpots, stepSparrows, stepPickups, agePrints,
} from './world.js';
import { JUMP_MS, perchAt, jumpToPerch, jumpToGround, stepJump } from './jump.js';
import {
  AUTONOMY_MS, ORDER_HOLD_MS, BACK_VIEW_SLOPE,
  updateAutonomy, updatePose, updateShelter, pickGroundTarget,
} from './autonomy.js';
import { switchScene, placeAt, stepFade } from './scene-switch.js';
import { STATION_HIT, buildWorld, stationAt, stepTravel, updateStation } from './transit.js';
import {
  clampMood, addMood, updateHearts,
  MOOD_PER_STEP, MOOD_FIRST_SPOT, MOOD_REPEAT_SPOT, MOOD_HAPPY_AT,
} from './mood.js';

// 对外仍然只有 game 这一个入口：用例从这儿拿类和常量，档怎么分不影响它们
export { JUMP_MS };
export { AUTONOMY_MS, ORDER_HOLD_MS, BACK_VIEW_SLOPE };
export { MOOD_PER_STEP };

const SPEED = 250;           // 逻辑像素/秒
export const BASE_HEIGHT = 390; // 地面上的基准姿态高度（逻辑像素），占屏高约两成

/** 影子椭圆的半径系数，都乘在基准高度上。分享图要用同一份，各写一遍就有张图的影子悄悄变形 */
export const SHADOW_RX = 0.24;
export const SHADOW_RY = 0.07;

export const ARRIVE_DIST = 6;
// 开局出生点（归一化坐标）：Game 起来时宠物没带坐标就放这儿。
// 单独起个名，是因为数据作者要拿它量麻雀与小物件的安全距离（见 streets 用例 PET 3-11）
export const SPAWN = { x: 0.5, y: 0.88 };
const PRINT_EVERY = 40;
const PRINT_MAX = 40;
export const EGG_TEXT = '这条巷子让我走遍了。';

export { HAPPY_MS };

export { PERCH_HIT };
export { STATION_HIT };

// 游戏只做逻辑，DOM 事件由 main.js 翻译成逻辑坐标后调进来。
export class Game {
  constructor({ ctx, W, H, pet, scenes = DEFAULT_CITY.scenes, profile = null, onSave = null, storeOk = true, rnd = Math.random, onTravel = null, onTravelError = null }) {
    this.ctx = ctx;
    this.W = W;
    this.H = H;
    this.pet = pet;
    this.scenes = scenes;
    this.sceneIndex = 0;
    this.rnd = rnd;

    this.profile = profile ?? emptyProfile();
    this.onSave = onSave;
    this.mood = clampMood(this.profile.mood);
    this.storeOk = storeOk;
    this._walkSinceMood = 0;
    this.heartUntil = 0;
    this._nextHeartAt = 0;

    this.target = null;
    this.moveDir = { dx: 0, dy: 0 };
    this.pose = 'base';
    this.facing = 1;

    this.time = 0;
    this.last = 0;
    this.idleMs = 0;
    // 这一停留的自主行动阈值：玩家点过就是 ORDER_HOLD_MS，自己溜达出来的就是 AUTONOMY_MS
    this.holdMs = AUTONOMY_MS;
    this.happyUntil = 0;
    this.forcedPose = null;
    this.debug = false;

    // 落脚点与空中状态
    this.perchId = null;
    this.jump = null;
    this.sizeMul = 1;
    this.fade = null;

    // 交通：过场状态、线路图开没开、到站的目标点、出生点与加载器
    this.travel = null;
    this.stationOpen = false;
    this.travelTarget = null;
    this.spawn = SPAWN;
    this.onTravel = onTravel;
    this.onTravelError = onTravelError;

    // 兴趣点、落脚点、麻雀、小物件：开局与换城走同一条 buildWorld，
    // 免得两边各写一份、日后漂成两套规矩
    buildWorld(this);

    this.bubble = null;
    this.weather = new Weather({ now: 0, rnd });
    this._shelterDone = false;
    this._prints = [];
    this._printWalk = 0;
    this._eggUntil = 0;

    // 横向余量按**最宽的姿态**算：sleep 比 base 宽出约四成，只按基准姿态
    // 会在画面左右边角把睡着的猫裁掉一截。入参是 pet.json 的内容，不是 Pet 实例
    this._widestHalf = widestHalfOf(pet.data);

    // 宠物没带坐标时放到出生点；带了就尊重调用方（用例要自己摆位置）
    if (!Number.isFinite(pet.x) || !Number.isFinite(pet.y)) {
      placeAt(this, SPAWN);
    }
  }

  /** 当前场景的数据 */
  get scene() {
    return this.scenes[this.sceneIndex];
  }

  /** 彩蛋那句话跟着玩家所在的城走：井巷说巷子，环线说街 */
  useCityEgg() {
    this.eggText = cityOf(this.profile.city).egg ?? EGG_TEXT;
  }

  /** 当前这张图上的站点（像素）。不是站点那张图就没有站 */
  get station() {
    const st = cityOf(this.profile.city).station;
    if (!st || st.sceneId !== this.scene.id) return null;
    return { ...st, ...toPx(st) };
  }

  /** 冒一句话，只动气泡不动心情——到站招呼用它 */
  say(text) {
    this.bubble = { text, until: this.time + BUBBLE_MS };
  }

  /* ---------- 尺寸与命中 ---------- */

  /** 某个姿态此刻画在屏幕上的尺寸（逻辑像素）。脚底对齐绘制，身体在锚点上方 */
  drawnBox(poseKey = this.pet.pose) {
    const pet = this.pet;
    const pose = pet.data.poses[poseKey] ?? pet.refPose;
    const s = drawBaseScaleOf(pet, this.sizeMul) * pose.scale;
    return { w: pose.w * s, h: pose.h * s };
  }

  /** 宠物体宽的一半：脚底锚点离地面带边界至少这么远，身体才不会被裁掉 */
  edgeMargin() {
    return this._widestHalf * BASE_HEIGHT;
  }

  /**
   * 宠物此刻画在屏幕上的身体包围盒（中心 + 半轴）。
   * 脚底锚点不在身体中心：横向偏 (w/2 - anchorX)、纵向偏 (h/2 - anchorY)；
   * 朝左时精灵整体镜像，横向偏移跟着翻号；上下律动同理。
   */
  bodyBox(poseKey = this.pet.pose) {
    const pet = this.pet;
    const pose = pet.data.poses[poseKey] ?? pet.refPose;
    const { w, h } = this.drawnBox(poseKey);
    const s = w / pose.w;
    const ox = (pose.w / 2 - pose.anchorX) * s;
    const oy = (pose.h / 2 - pose.anchorY) * s;
    const mirrored = poseKey !== 'back' && pet.facing < 0;
    return {
      cx: pet.x + (mirrored ? -ox : ox),
      cy: pet.y + pet.bobY + oy,
      rx: w / 2,
      ry: h / 2,
    };
  }

  /** 是否点中宠物：以身体中心为心、半个显示尺寸为半轴的椭圆 */
  hitPet(x, y) {
    const { cx, cy, rx, ry } = this.bodyBox();
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }

  /* ---------- 输入 ---------- */

  /** 逻辑坐标下的一次点击 */
  pointerDown(x, y) {
    if (this.jump) return; // 跳的途中不接受新指令，否则落点会被半路改掉
    if (this.travel) return; // 过场期间不接点击，否则猫会在黑屏里走两步

    // 新的一次点击改掉上一个目标，线路图也跟着收起来
    this.stationOpen = false;
    this.travelTarget = null;

    if (this.hitPet(x, y)) {
      this.target = null;
      this.happyUntil = this.time + HAPPY_MS;
      return;
    }
    // 玩家一点就由玩家说了算：这场雨里不再自动往屋檐跑
    this._shelterDone = true;
    // 玩家点的地方多待一会儿，别刚走过去就走开
    this.holdMs = ORDER_HOLD_MS;

    const perch = perchAt(this, x, y);
    if (perch) {
      if (this.perchId !== perch.id || this.jump) jumpToPerch(this, perch);
      return;
    }

    // 站点：走过去才开线路图。判据是「走到当初点的那个点上」，不是「离站点多近」
    const station = stationAt(this, x, y);
    if (station) {
      // 到站判据钉在「猫真正站得到的那一点」上：站点贴着边缘余量时 station 本身
      // 站不上去，walkTo 会把目标夹回来，拿原坐标判就永远等不到面板
      const at = clampToGround(this.scene, station.x, station.y, this.edgeMargin());
      this.travelTarget = { x: at.x, y: at.y };
      this.walkTo(at.x, at.y);
      return;
    }

    // 贴着左右边缘点：走过去，走到头就没得走了
    const dir = x <= SCENE_EDGE ? -1 : x >= SCENE.w - SCENE_EDGE ? 1 : 0;
    if (dir && neighborOf(this.scenes, this.sceneIndex, dir)) {
      switchScene(this, dir);
      return;
    }

    this.walkTo(x, y);
  }

  /** 走到某个点；在高处就先跳下来 */
  walkTo(x, y) {
    const to = clampToGround(this.scene, x, y, this.edgeMargin());
    if (this.perchId) {
      jumpToGround(this, to.x, to.y, to);
      return;
    }
    this.target = to;
    this.idleMs = 0;
  }

  handleKey(key) {
    const order = ['base', 'back', 'sit', 'sleep', 'happy'];
    if (key >= '1' && key <= '5') this.forcedPose = order[Number(key) - 1];
    else if (key === '0') this.forcedPose = null;
    else if (key === 'd' || key === 'D') this.debug = !this.debug;
    else if (key === 't' || key === 'T') this.cycleWeather();
  }

  start() {
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  frame = (now) => {
    const dt = Math.min(64, now - this.last) / 1000;
    this.last = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  /* ---------- 跳 ---------- */
  // 跳的几何在 jump.js；落地后说话与长心情留在这儿，因为它要动 profile 与心情条

  /** 跳上落脚点：说一句话 + 开心一下 + 长心情。落脚点本身就是一个兴趣点 */
  _onLandPerch(id) {
    const perch = this.perches.find((p) => p.id === id && p.scene === this.scene.id);
    if (!perch) return;
    // perch.id 已经是「场景:点位」，不再拼一次场景前缀
    const pass = this.profile.visits[perch.id] ?? 0;
    this.profile.visits[perch.id] = pass + 1;
    this._trigger(perch.texts[pass % perch.texts.length], pass === 0 ? MOOD_FIRST_SPOT : MOOD_REPEAT_SPOT);
  }

  /* ---------- 每帧 ---------- */

  update(dt) {
    this.time += dt * 1000;
    const pet = this.pet;
    let moving = false;

    this._updateWeather(dt);
    agePrints(this);
    stepFade(this, dt);

    if (this.travel) {
      // 过场里除了推进时钟什么都不做：走路、自主行动、避雨全停
      const ev = stepTravel(this, dt);
      if (ev && ev.type === 'error' && this.onTravelError) this.onTravelError(ev.error);
    } else if (this.jump) {
      stepJump(this, dt);
      moving = true;
    } else {
      updateShelter(this);
      this._updateWalk(dt);
      moving = Boolean(this.target);
      updateAutonomy(this);
      updateStation(this, ARRIVE_DIST);
    }

    if (!moving) this.idleMs += dt * 1000;

    // 先判兴趣点，再定姿态：触发那一帧就该变开心
    stepSpots(this);
    stepSparrows(this);
    stepPickups(this);
    updatePose(this, moving);

    pet.pose = this.pose;
    pet.facing = this.facing;
    pet.bobY = moving ? Math.sin(this.time / 95) * 6 * this.sizeMul * pet.data.size : 0;

    updateHearts(this, moving);
  }

  /** 朝目标走一步 */
  _updateWalk(dt) {
    if (!this.target) return;
    const pet = this.pet;
    const dx = this.target.x - pet.x;
    const dy = this.target.y - pet.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= ARRIVE_DIST) {
      this.target = null;
      return;
    }
    const step = Math.min(dist, SPEED * dt);
    pet.x += (dx / dist) * step;
    pet.y += (dy / dist) * step;
    this.idleMs = 0;
    this.moveDir = { dx, dy };
    if (Math.abs(dx) > 10) this.facing = dx > 0 ? 1 : -1;
    this._countWalk(step);
  }

  /**
   * 挑一个地面去处。挑法在 autonomy.js，这里只负责把 ARRIVE_DIST 递进去——
   * 「走到算到」那条判据归走动这一侧，不该让 autonomy 反过来依赖它。
   */
  _pickGroundTarget(sc) {
    return pickGroundTarget(this, sc, ARRIVE_DIST);
  }

  /* ---------- 绘制 ---------- */

  draw() {
    const { ctx, W, H, pet } = this;
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    if (this.scene.imageEl) ctx.drawImage(this.scene.imageEl, 0, 0, W, H);
    drawWeatherBack(ctx, W, H, this.weather);
    drawPrints(this);
    drawPerches(this);
    drawSpots(this);
    drawStation(this);
    drawPickups(ctx, this._scenePickups(), this.time);
    drawSparrows(ctx, this._sceneSparrows(), this.time);

    // 影子：跟着脚底，不跟姿态走。半径同比缩放，不然鸽子底下拖着一个猫的影子
    const size = pet.data.size;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(
      pet.x, pet.y,
      BASE_HEIGHT * SHADOW_RX * this.sizeMul * size,
      BASE_HEIGHT * SHADOW_RY * this.sizeMul * size,
      0, 0, Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    // 游戏里画多大只由这一处决定：另外几处只管命中框、影子、律动和余量，都不产生可见的大小
    pet.draw(ctx, drawBaseScaleOf(pet, this.sizeMul));
    drawWeatherFront(ctx, W, H, this.weather);
    drawHearts(this);
    drawBubble(this);
    this._drawHud();

    drawTravel(this);
    drawFade(this);

    if (this.debug) drawDebug(this);
  }

  /** 本场景的落脚点 */
  _scenePerches() {
    return this.perches.filter((p) => p.scene === this.scene.id);
  }

  /** 本场景可见的兴趣点 */
  _sceneSpots() {
    return this.spots.filter((s) => s.scene === this.scene.id);
  }

  _scenePickups() {
    return this.pickups.filter((p) => p.scene === this.scene.id);
  }

  _sceneSparrows() {
    return this.sparrows.filter((s) => s.scene === this.scene.id);
  }

  /* ---------- 兴趣点与其它 ---------- */

  /** 一句话 + 开心一下 + 心情 */
  _trigger(text, mood) {
    this.happyUntil = this.time + HAPPY_MS;
    this.bubble = { text, until: this.time + BUBBLE_MS };
    addMood(this, mood);
    this._persist();
  }

  _updateWeather(dt) {
    const before = this.weather.kind;
    this.weather.update(this.time);
    if (this.weather.kind !== before) this._onWeatherChanged(before);
    this.weather.step(dt, this.W, this.H);
  }

  _onWeatherChanged(before) {
    if (this.weather.kind === 'rain' && before !== 'rain') this._shelterDone = false;
  }

  cycleWeather() {
    const before = this.weather.kind;
    const next = this.weather.cycle(this.time);
    this._onWeatherChanged(before);
    return next;
  }

  _countWalk(step) {
    this.profile.walked += step;
    this._walkSinceMood += step;
    // 用 while 而不是 if：一步跨过好几段时（掉帧、瞬移）不能只长一点
    while (this._walkSinceMood >= MOOD_PER_STEP) {
      this._walkSinceMood -= MOOD_PER_STEP;
      addMood(this, 1);
    }

    if (this.weather.kind !== 'snow') return;
    this._printWalk += step;
    while (this._printWalk >= PRINT_EVERY) {
      this._printWalk -= PRINT_EVERY;
      this._prints.push({ x: this.pet.x, y: this.pet.y, born: this.time, scene: this.scene.id });
      if (this._prints.length > PRINT_MAX) this._prints.shift();
    }
  }

  _persist() {
    if (!this.onSave) return;
    const res = this.onSave(this.profile);
    if (res && res.ok === false) this.storeOk = false;
  }

  _drawHud() {
    if (!this.ctx) return;
    drawHud(this.ctx, {
      name: this.profile.name || DEFAULT_NAME,
      mood: this.mood,
      happyAt: MOOD_HAPPY_AT,
      storeOk: this.storeOk,
      picked: this.pickups.filter((p) => p.taken).length,
      total: this.pickups.length,
    });
  }
}

/**
 * 最宽姿态的半宽：按基准姿态高度归一，再乘这只宠物自己的体型系数。
 * 入参是 pet.json 的内容（不是 Pet 实例）——闸在解图之前跑，手里只有 JSON。
 */
function widestHalfOf(petData) {
  const ref = petData.poses[petData.reference || 'base'];
  return Math.max(
    ...Object.values(petData.poses).map((p) => ((p.w / ref.h) * p.scale) / 2),
  ) * petData.size;
}

/**
 * 画幅公式：把基准姿态画成多少倍。整串只在这儿算一份——
 * Game.draw 的 pet.draw、drawnBox() 的命中框、影子与分享图都用它，
 * 别处再推一遍，`size` 或基准高度一改就会有一张图静默画错。
 *
 * sizeMul 是落脚点那套远近系数；分享图传 1，按地面尺寸画。
 */
export function drawBaseScaleOf(pet, sizeMul) {
  return (BASE_HEIGHT / pet.refPose.h) * sizeMul * pet.data.size;
}

/**
 * 宠物左右各要留多远才不会被画面边缘裁掉（逻辑像素）。
 * 对外开这个口子，是为了让「站点走不走得到」那条闸能用同一份算术——
 * 闸自己再推一遍公式，改姿态时两边就会漂。
 *
 * size 只在 widestHalfOf 里乘一次：这里再乘一遍就成了平方，鸽子站哪儿都贴墙。
 */
export function edgeMarginOf(petData) {
  return widestHalfOf(petData) * BASE_HEIGHT;
}
