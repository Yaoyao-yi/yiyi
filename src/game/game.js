import {
  depthScale, clampToWalkArea,
  SPOTS, SPOT_REARM, PICKUPS, SPARROW_PERCHES,
} from '../scene/street.js';
import { Weather, drawWeatherBack, drawWeatherFront } from '../scene/weather.js';
import { createSparrows, updateSparrows, drawSparrows } from './sparrows.js';
import { createPickups, collectPickups, drawPickups } from './pickups.js';
import { drawHud } from './hud.js';
import {
  HEART_MS, PRINT_MS, EGG_MS,
  drawSpots, drawBubble, drawHearts, drawPrints, drawDebug,
} from './render.js';
import { emptyProfile, DEFAULT_NAME } from './save.js';

const SPEED = 250;        // 逻辑像素/秒
const BASE_HEIGHT = 320;  // 基准姿态在最近处的高度（逻辑像素）
export const ARRIVE_DIST = 6;       // 距目标这么近就算到达
export const BACK_VIEW_SLOPE = 0.7;  // 向上分量超过横向分量的这个倍数才用背视图
export const HAPPY_MS = 1500;        // 摸一下 ∥ 触发兴趣点后保持开心的时长
const BUBBLE_MS = 3200;             // 头顶气泡停留时长（最后 0.5 秒淡出）
const MOOD_MIN = 0;
const MOOD_MAX = 100;
const MOOD_START = 50;
export const MOOD_PER_STEP = 1200;   // 走这么多逻辑像素长 1 点心情
export const MOOD_FIRST_SPOT = 8;    // 第一次到某个点
export const MOOD_REPEAT_SPOT = 2;   // 重复到达同一个点
export const MOOD_HAPPY_AT = 80;     // 心情到这个值，停下时会冒爱心
const HEART_GAP_MS = 4000;
const PRINT_EVERY = 40;   // 雪天每走这么多像素落一个爪印
const PRINT_MAX = 40;     // 爪印数量上限：封顶才不会越积越多
export const EGG_TEXT = '这条街你走遍了。';

// 游戏只做逻辑，DOM 事件由 main.js 翻译成逻辑坐标后调进来。
// 这样换城市美术、写测试都不用碰浏览器。
export class Game {
  constructor({ ctx, W, H, pet, scene = null, profile = null, onSave = null, rnd = Math.random }) {
    this.ctx = ctx;
    this.W = W;
    this.H = H;
    this.pet = pet;
    this.scene = scene;

    // 存档由外部进出：Game 不碰 localStorage，用例才能用内存假档驱动
    this.profile = profile ?? emptyProfile();
    this.onSave = onSave;
    this.mood = clampMood(this.profile.mood);
    this.storeOk = true;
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
    this.happyUntil = 0;
    this.forcedPose = null;
    this.debug = false;

    // 兴趣点状态跟着游戏实例走，不写回场景数据；到达次数从存档接上，
    // 于是「说到第几句」和「光环是否变暗」都跟着存档走
    this.spots = SPOTS.map((s) => {
      const visits = this.profile.visits[s.id] ?? 0;
      return { ...s, armed: true, visits, visited: visits > 0 };
    });
    this.bubble = null;

    // 天气、麻雀、拾取物：都靠同一条时间线和同一份存档，不写回地图数据。
    // rnd 可注入：天气自动换天要走随机，用例不能靠真随机碰运气。
    this.weather = new Weather({ now: 0, rnd });
    this.sparrows = createSparrows(SPARROW_PERCHES);
    this.pickups = createPickups(PICKUPS, this.profile.picked);
    this._shelterDone = false;
    this._prints = [];
    this._printWalk = 0;
    this._eggUntil = 0;

    // 横向余量按**最宽的姿态**算：sleep 比 base 宽出约四成，只按基准姿态
    // 会在画面左右边角把睡着的猫裁掉一截
    this._widestHalf = Math.max(
      ...Object.values(pet.data.poses).map((p) => ((p.w / pet.refPose.h) * p.scale) / 2),
    );
  }

  /**
   * 某个姿态此刻画在屏幕上的尺寸（逻辑像素）。
   * 脚底对齐绘制，所以身体整个在锚点上方。
   */
  drawnBox(poseKey = this.pet.pose, y = this.pet.y) {
    const pet = this.pet;
    const pose = pet.data.poses[poseKey] ?? pet.refPose;
    const s = (BASE_HEIGHT / pet.refPose.h) * depthScale(y) * pose.scale;
    return { w: pose.w * s, h: pose.h * s };
  }

  /**
   * 该高度上宠物体宽的半径。脚底锚点离可行走边界至少这么远，
   * 身体才不会被画面边缘裁掉（越靠下宠物越大，余量也跟着变大）。
   */
  edgeMargin(y) {
    return this._widestHalf * BASE_HEIGHT * depthScale(y);
  }

  /**
   * 宠物此刻画在屏幕上的身体包围盒（中心 + 半轴）。
   * 脚底锚点不在身体中心：横向偏 (w/2 - anchorX)、纵向偏 (h/2 - anchorY)；
   * 朝左时精灵整体镜像，横向偏移跟着翻号；上下律动同理。
   */
  bodyBox(poseKey = this.pet.pose, y = this.pet.y) {
    const pet = this.pet;
    const pose = pet.data.poses[poseKey] ?? pet.refPose;
    const { w, h } = this.drawnBox(poseKey, y);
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

  /**
   * 是否点中宠物：以身体中心为心、半个显示尺寸为半轴的椭圆。
   * 不能用脚底锚点画圆——身体整个在锚点上方，头部会落在圆外，
   * 点脸就变成「走到指下」，而不是「摸一下变开心」。
   */
  hitPet(x, y) {
    const { cx, cy, rx, ry } = this.bodyBox();
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }

  /** 逻辑坐标下的一次点击 */
  pointerDown(x, y) {
    if (this.hitPet(x, y)) {
      // 命中只触发开心：把原有目标滑掉，否则猫会保持开心姿态继续滑向旧目标
      this.target = null;
      this.happyUntil = this.time + HAPPY_MS;
      return;
    }
    // 玩家一点就由玩家说了算：这场雨里不再自动往屋檐跑
    this._shelterDone = true;
    this.target = clampToWalkArea(x, y, (yy) => this.edgeMargin(yy));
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

  update(dt) {
    this.time += dt * 1000;
    const pet = this.pet;
    let moving = false;

    this._updateWeather(dt);
    this._updateShelter();
    this._agePrints();

    if (this.target) {
      const dx = this.target.x - pet.x;
      const dy = this.target.y - pet.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= ARRIVE_DIST) {
        this.target = null;
      } else {
        const step = Math.min(dist, SPEED * dt);
        pet.x += (dx / dist) * step;
        pet.y += (dy / dist) * step;
        moving = true;
        this.idleMs = 0;
        this.moveDir = { dx, dy };
        if (Math.abs(dx) > 10) this.facing = dx > 0 ? 1 : -1;
        this._countWalk(step);
      }
    }

    if (!moving) this.idleMs += dt * 1000;

    // 先判兴趣点，再定姿态：触发那一帧就该变开心
    this._updateSpots();
    this._updateSparrows();
    this._updatePickups();

    if (this.forcedPose) {
      this.pose = this.forcedPose;
    } else if (this.time < this.happyUntil) {
      this.pose = 'happy';
    } else if (moving) {
      this.pose = this.moveDir.dy < -Math.abs(this.moveDir.dx) * BACK_VIEW_SLOPE ? 'back' : 'base';
    } else if (this.idleMs > 12000) {
      this.pose = 'sleep';
    } else if (this.idleMs > 3000) {
      this.pose = 'sit';
    } else {
      this.pose = 'base';
    }

    pet.pose = this.pose;
    pet.facing = this.facing;
    // 走路时轻微上下律动；站在原地则归零
    pet.bobY = moving ? Math.sin(this.time / 95) * 6 * depthScale(pet.y) : 0;

    this._updateHearts(moving);
  }

  draw() {
    const { ctx, W, H, pet } = this;
    if (!ctx) return;

    const depth = depthScale(pet.y);
    const baseScale = (BASE_HEIGHT / pet.refPose.h) * depth;

    ctx.clearRect(0, 0, W, H);
    if (this.scene) this.scene.drawBackdrop(ctx, W, H);
    drawWeatherBack(ctx, W, H, this.weather);
    drawPrints(this);
    drawSpots(this);
    drawPickups(ctx, this.pickups, this.time);
    drawSparrows(ctx, this.sparrows, this.time);

    // 影子：跟着脚底，随纵深变大小，不跟姿态走
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y, BASE_HEIGHT * 0.24 * depth, BASE_HEIGHT * 0.07 * depth, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    pet.draw(ctx, baseScale);
    drawWeatherFront(ctx, W, H, this.weather);
    drawHearts(this);
    drawBubble(this);
    this._drawHud();

    if (this.debug) drawDebug(this);
  }

  /** 走到兴趣点附近就触发一次：开心一下 + 头顶一句话 + 长一点心情 */
  _updateSpots() {
    const pet = this.pet;
    for (const spot of this.spots) {
      const d = Math.hypot(pet.x - spot.x, pet.y - spot.y);
      if (spot.armed && d <= spot.radius) {
        spot.armed = false;
        // 说第几句由「来过几次」决定：第二次来就说第二句，说完一轮回头
        const pass = spot.visits;
        spot.visits += 1;
        spot.visited = true;
        this.profile.visits[spot.id] = spot.visits;

        this.happyUntil = this.time + HAPPY_MS;
        this.bubble = {
          text: spot.texts[pass % spot.texts.length],
          until: this.time + BUBBLE_MS,
        };
        this._addMood(pass === 0 ? MOOD_FIRST_SPOT : MOOD_REPEAT_SPOT);
        this._persist();
      } else if (!spot.armed && d > spot.radius * SPOT_REARM) {
        // 走远到 1.25 倍半径才重新武装：站在边界上蹭不会反复触发
        spot.armed = true;
      }
    }
    if (this.bubble && this.time > this.bubble.until) this.bubble = null;
  }

  /** 天气推进：到时自动换天 + 推进粒子。换进雨天时重新允许一次自动避雨 */
  _updateWeather(dt) {
    const before = this.weather.kind;
    this.weather.update(this.time);
    if (this.weather.kind !== before) this._onWeatherChanged(before);
    this.weather.step(dt, this.W, this.H);
  }

  /** 进雨天就重置「这一场雨避过没有」；离开雨天不用管，下次进雨会再置一次 */
  _onWeatherChanged(before) {
    if (this.weather.kind === 'rain' && before !== 'rain') this._shelterDone = false;
  }

  /** T 键：按固定顺序切。与自动换天走同一套「进雨天重置」逻辑 */
  cycleWeather() {
    const before = this.weather.kind;
    const next = this.weather.cycle(this.time);
    this._onWeatherChanged(before);
    return next;
  }

  /**
   * 下雨时猫自己找屋檐。只在玩家没指挥的时候接管，且一场雨只接管一次：
   * 接管多了会变成「玩家点哪猫都不去」，看起来像坏了。
   */
  _updateShelter() {
    if (this.weather.kind !== 'rain' || this._shelterDone) return;
    if (this.target) return;
    const eave = this.spots.find((s) => s.id === 'eave');
    if (!eave) return;
    this._shelterDone = true;
    this.target = clampToWalkArea(eave.x, eave.y, (y) => this.edgeMargin(y));
    this.idleMs = 0;
  }

  _updateSparrows() {
    updateSparrows(this.sparrows, this.pet, this.time);
  }

  /** 踩到就叼起来。集齐全部才触发彩蛋，不需额外的存档字段 */
  _updatePickups() {
    const got = collectPickups(this.pickups, this.pet);
    if (!got.length) return;
    // 往存档里追加，不按物件表重建：表删过一项时，旧档里那个 id 不会凭空消失
    const merged = new Set(this.profile.picked);
    for (const item of got) merged.add(item.id);
    this.profile.picked = [...merged];

    // 集齐按物件的实际状态判，不看存档数组长度（数组里可能有表外的 id）
    if (this.pickups.every((p) => p.taken)) {
      this._eggUntil = this.time + EGG_MS;
      this.bubble = { text: EGG_TEXT, until: this.time + BUBBLE_MS };
      this.happyUntil = this.time + HAPPY_MS;
    }
    this._persist();
  }

  /** 雪天爪印老化：过了时限就从列表里去掉，数量也有上限 */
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
      this._addMood(1);
    }

    // 雪天留爪印。用 while 同理：一步跨得远也要把路上的印子补上
    if (this.weather.kind !== 'snow') return;
    this._printWalk += step;
    while (this._printWalk >= PRINT_EVERY) {
      this._printWalk -= PRINT_EVERY;
      this._prints.push({ x: this.pet.x, y: this.pet.y, born: this.time });
      if (this._prints.length > PRINT_MAX) this._prints.shift();
    }
  }

  /** 心情只涨不跌：没有下降机制，也没有离线上线惩罚（设计档 9.4） */
  _addMood(delta) {
    const before = Math.round(this.mood);
    this.mood = clampMood(this.mood + delta);
    this.profile.mood = this.mood;
    if (Math.round(this.mood) !== before) this._persist();
  }

  /** 写存档交给外部回调；写失败只记下来，面板上提示，游戏照常跑 */
  _persist() {
    if (!this.onSave) return;
    const res = this.onSave(this.profile);
    if (res && res.ok === false) this.storeOk = false;
  }

  /** 心情够高、又站着不动时，隔一会儿冒一颗爱心 */
  _updateHearts(moving) {
    if (moving || this.mood < MOOD_HAPPY_AT) {
      // 走起来就把下一颗心推到现在，停下时才重新起算
      this._nextHeartAt = Math.max(this._nextHeartAt, this.time);
      this.heartUntil = 0;
      return;
    }
    if (this.time >= this._nextHeartAt) {
      this.heartUntil = this.time + HEART_MS;
      this._nextHeartAt = this.time + HEART_GAP_MS;
    }
    if (this.heartUntil && this.time > this.heartUntil) this.heartUntil = 0;
  }


  /** 左上角：名字 + 心情条 + 捡到几件。画法在 hud.js */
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

/** 心情夹到 0–100；拿不到数字时用初始值，不让一个坏值把整条心情条画歪 */
function clampMood(v) {
  const n = Number.isFinite(v) ? v : MOOD_START;
  return Math.min(MOOD_MAX, Math.max(MOOD_MIN, n));
}
