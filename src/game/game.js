import {
  SCENE, SCENE_EDGE, SPOT_REARM, SPOT_RADIUS, PERCH_HIT,
  toPx, clampToGround, neighborOf,
} from '../scene/scenes.js';
import { DEFAULT_CITY, cityOf } from '../scene/cities/index.js';
import { Weather, drawWeatherBack, drawWeatherFront } from '../scene/weather.js';
import { createSparrows, updateSparrows, drawSparrows } from './sparrows.js';
import { createPickups, collectPickups, drawPickups } from './pickups.js';
import { drawHud } from './hud.js';
import {
  PRINT_MS, EGG_MS,
  drawSpots, drawPerches, drawBubble, drawHearts, drawPrints, drawDebug, drawFade,
} from './render.js';
import { emptyProfile, DEFAULT_NAME } from './save.js';
import { JUMP_MS, perchAt, jumpToPerch, jumpToGround, stepJump } from './jump.js';
import {
  AUTONOMY_MS, ORDER_HOLD_MS, BACK_VIEW_SLOPE,
  updateAutonomy, updatePose, updateShelter, pickGroundTarget,
} from './autonomy.js';
import { switchScene, placeAt, stepFade } from './scene-switch.js';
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

export const ARRIVE_DIST = 6;
// 开局出生点（归一化坐标）：Game 起来时宠物没带坐标就放这儿。
// 单独起个名，是因为数据作者要拿它量麻雀与小物件的安全距离（见 streets 用例 PET 3-11）
export const SPAWN = { x: 0.5, y: 0.88 };
export const HAPPY_MS = 1500;
const BUBBLE_MS = 3200;
const PRINT_EVERY = 40;
const PRINT_MAX = 40;
export const EGG_TEXT = '这条巷子让我走遍了。';

export { PERCH_HIT };

// 游戏只做逻辑，DOM 事件由 main.js 翻译成逻辑坐标后调进来。
export class Game {
  constructor({ ctx, W, H, pet, scenes = DEFAULT_CITY.scenes, profile = null, onSave = null, storeOk = true, rnd = Math.random }) {
    this.ctx = ctx;
    this.W = W;
    this.H = H;
    this.pet = pet;
    this.scenes = scenes;
    this.sceneIndex = 0;
    this.rnd = rnd;

    this.profile = profile ?? emptyProfile();
    // 彩蛋那句话跟着玩家所在的城走：井巷说巷子，环线说街
    this.eggText = cityOf(this.profile.city).egg ?? EGG_TEXT;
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

    // 兴趣点、落脚点、麻雀、小物件全部按场景摊平成一张表，各自带 scene 字段。
    // 存档里的到达次数按「场景id:点位id」记，跨场景同名也不会串。
    this.spots = flatten(this.scenes, 'spots').map((s) => {
      const visits = this.profile.visits[s.id] ?? 0;
      return {
        ...toPx(s), id: s.id, scene: s.scene, name: s.name,
        radius: s.radius ?? SPOT_RADIUS, texts: s.texts,
        armed: true, visits, visited: visits > 0,
      };
    });
    this.perches = flatten(this.scenes, 'perches').map((p) => ({
      ...toPx(p), id: p.id, scene: p.scene, name: p.name,
      scale: p.scale, texts: p.texts,
    }));
    this.sparrows = createSparrows(flatten(this.scenes, 'sparrows').map(withPx));
    this.pickups = createPickups(flatten(this.scenes, 'pickups').map(withPx), this.profile.picked);

    this.bubble = null;
    this.weather = new Weather({ now: 0, rnd });
    this._shelterDone = false;
    this._prints = [];
    this._printWalk = 0;
    this._eggUntil = 0;

    // 横向余量按**最宽的姿态**算：sleep 比 base 宽出约四成，只按基准姿态
    // 会在画面左右边角把睡着的猫裁掉一截
    this._widestHalf = Math.max(
      ...Object.values(pet.data.poses).map((p) => ((p.w / pet.refPose.h) * p.scale) / 2),
    );

    // 宠物没带坐标时放到出生点；带了就尊重调用方（用例要自己摆位置）
    if (!Number.isFinite(pet.x) || !Number.isFinite(pet.y)) {
      placeAt(this, SPAWN);
    }
  }

  /** 当前场景的数据 */
  get scene() {
    return this.scenes[this.sceneIndex];
  }

  /* ---------- 尺寸与命中 ---------- */

  /** 某个姿态此刻画在屏幕上的尺寸（逻辑像素）。脚底对齐绘制，身体在锚点上方 */
  drawnBox(poseKey = this.pet.pose) {
    const pet = this.pet;
    const pose = pet.data.poses[poseKey] ?? pet.refPose;
    const s = (BASE_HEIGHT / pet.refPose.h) * this.sizeMul * pose.scale;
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
    this._agePrints();
    stepFade(this, dt);

    if (this.jump) {
      stepJump(this, dt);
      moving = true;
    } else {
      updateShelter(this);
      this._updateWalk(dt);
      moving = Boolean(this.target);
      updateAutonomy(this);
    }

    if (!moving) this.idleMs += dt * 1000;

    // 先判兴趣点，再定姿态：触发那一帧就该变开心
    this._updateSpots();
    this._updateSparrows();
    this._updatePickups();
    updatePose(this, moving);

    pet.pose = this.pose;
    pet.facing = this.facing;
    pet.bobY = moving ? Math.sin(this.time / 95) * 6 * this.sizeMul : 0;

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
    drawPickups(ctx, this._scenePickups(), this.time);
    drawSparrows(ctx, this._sceneSparrows(), this.time);

    // 影子：跟着脚底，不跟姿态走
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y, BASE_HEIGHT * 0.24 * this.sizeMul, BASE_HEIGHT * 0.07 * this.sizeMul, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    pet.draw(ctx, (BASE_HEIGHT / pet.refPose.h) * this.sizeMul);
    drawWeatherFront(ctx, W, H, this.weather);
    drawHearts(this);
    drawBubble(this);
    this._drawHud();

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

  /** 走到兴趣点附近就触发一次。站在高处不触发地面点位 */
  _updateSpots() {
    const pet = this.pet;
    for (const spot of this._sceneSpots()) {
      const d = Math.hypot(pet.x - spot.x, pet.y - spot.y);
      if (spot.armed && !this.perchId && !this.jump && d <= spot.radius) {
        spot.armed = false;
        const pass = spot.visits;
        spot.visits += 1;
        spot.visited = true;
        this.profile.visits[spot.id] = spot.visits;
        this._trigger(spot.texts[pass % spot.texts.length], pass === 0 ? MOOD_FIRST_SPOT : MOOD_REPEAT_SPOT);
      } else if (!spot.armed && d > spot.radius * SPOT_REARM) {
        // 走远到 1.25 倍半径才重新武装：站在边界上蹭不会反复触发
        spot.armed = true;
      }
    }
    if (this.bubble && this.time > this.bubble.until) this.bubble = null;
  }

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

  _updateSparrows() {
    updateSparrows(this._sceneSparrows(), this.pet, this.time);
  }

  /** 踩到就叼起来。集齐全部才触发彩蛋。跳的途中 ∥ 在高处不算踩到 */
  _updatePickups() {
    if (this.jump || this.perchId) return;
    const got = collectPickups(this._scenePickups(), this.pet);
    if (!got.length) return;
    const merged = new Set(this.profile.picked);
    for (const item of got) merged.add(item.id);
    this.profile.picked = [...merged];

    if (this.pickups.every((p) => p.taken)) {
      this._eggUntil = this.time + EGG_MS;
      this.bubble = { text: this.eggText, until: this.time + BUBBLE_MS };
      this.happyUntil = this.time + HAPPY_MS;
    }
    this._persist();
  }

  _agePrints() {
    if (!this._prints.length) return;
    this._prints = this._prints.filter((p) => this.time - p.born < PRINT_MS);
  }

  /** 走动累计：每够一段距离长一点心情 */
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
