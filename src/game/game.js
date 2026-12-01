import { depthScale, clampToWalkArea, walkPolygon, SPOTS, SPOT_REARM } from '../scene/street.js';

const SPEED = 250;        // 逻辑像素/秒
const BASE_HEIGHT = 320;  // 基准姿态在最近处的高度（逻辑像素）
export const ARRIVE_DIST = 6;       // 距目标这么近就算到达
export const BACK_VIEW_SLOPE = 0.7;  // 向上分量超过横向分量的这个倍数才用背视图
export const HAPPY_MS = 1500;        // 摸一下 ∥ 触发兴趣点后保持开心的时长
const BUBBLE_MS = 3200;             // 头顶气泡停留时长（最后 0.5 秒淡出）

// 游戏只做逻辑，DOM 事件由 main.js 翻译成逻辑坐标后调进来。
// 这样换城市美术、写测试都不用碰浏览器。
export class Game {
  constructor({ ctx, W, H, pet, scene = null }) {
    this.ctx = ctx;
    this.W = W;
    this.H = H;
    this.pet = pet;
    this.scene = scene;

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

    // 兴趣点状态跟着游戏实例走，不写回场景数据
    this.spots = SPOTS.map((s) => ({ ...s, armed: true, visited: false }));
    this.bubble = null;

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
    this.target = clampToWalkArea(x, y, (yy) => this.edgeMargin(yy));
    this.idleMs = 0;
  }

  handleKey(key) {
    const order = ['base', 'back', 'sit', 'sleep', 'happy'];
    if (key >= '1' && key <= '5') this.forcedPose = order[Number(key) - 1];
    else if (key === '0') this.forcedPose = null;
    else if (key === 'd' || key === 'D') this.debug = !this.debug;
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
      }
    }

    if (!moving) this.idleMs += dt * 1000;

    // 先判兴趣点，再定姿态：触发那一帧就该变开心
    this._updateSpots();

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
  }

  draw() {
    const { ctx, W, H, pet } = this;
    if (!ctx) return;

    const depth = depthScale(pet.y);
    const baseScale = (BASE_HEIGHT / pet.refPose.h) * depth;

    ctx.clearRect(0, 0, W, H);
    if (this.scene) this.scene.drawBackdrop(ctx, W, H);
    this._drawSpots();

    // 影子：跟着脚底，随纵深变大小，不跟姿态走
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y, BASE_HEIGHT * 0.24 * depth, BASE_HEIGHT * 0.07 * depth, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    pet.draw(ctx, baseScale);
    this._drawBubble();

    if (this.debug) this._drawDebug();
  }

  /** 走到兴趣点附近就触发一次：开心一下 + 头顶一句话 */
  _updateSpots() {
    const pet = this.pet;
    for (const spot of this.spots) {
      const d = Math.hypot(pet.x - spot.x, pet.y - spot.y);
      if (spot.armed && d <= spot.radius) {
        spot.armed = false;
        spot.visited = true;
        this.happyUntil = this.time + HAPPY_MS;
        this.bubble = { text: spot.text, until: this.time + BUBBLE_MS };
      } else if (!spot.armed && d > spot.radius * SPOT_REARM) {
        // 走远到 1.25 倍半径才重新武装：站在边界上蹭不会反复触发
        spot.armed = true;
      }
    }
    if (this.bubble && this.time > this.bubble.until) this.bubble = null;
  }

  /** 地面光环 + 浮标：告诉玩家这里有个点可以走 */
  _drawSpots() {
    const { ctx } = this;
    for (const spot of this.spots) {
      const d = depthScale(spot.y);
      const rx = spot.radius * d;
      const ry = rx * 0.34;
      const ring = () => {
        ctx.beginPath();
        ctx.ellipse(spot.x, spot.y, rx, ry, 0, 0, Math.PI * 2);
      };

      // 先铺一层暖色光晕：浅色石板路上，只有一圈细虚线是看不见的
      ctx.save();
      ctx.strokeStyle = spot.visited ? 'rgba(190,140,70,0.10)' : 'rgba(255,160,50,0.22)';
      ctx.lineWidth = 16 * d;
      ring();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = spot.visited ? 'rgba(170,120,60,0.45)' : 'rgba(214,116,32,0.95)';
      ctx.lineWidth = Math.max(2.5, 4 * d);
      ctx.setLineDash([12 * d, 10 * d]);
      ring();
      ctx.stroke();
      ctx.restore();

      const bob = Math.sin(this.time / 320 + spot.x) * 5 * d;
      this._drawHint(spot.x, spot.y - ry - 30 * d + bob, d, spot.visited);
    }
  }

  /** 浮在地面上方的小气泡图标：半透明 UI 风格，不伪装成手绘美术 */
  _drawHint(x, y, d, visited) {
    const { ctx } = this;
    const w = 42 * d;
    const h = 30 * d;
    const tail = 8 * d;

    ctx.save();
    ctx.globalAlpha = visited ? 0.4 : 0.95;
    ctx.fillStyle = 'rgba(255,252,246,0.94)';
    ctx.strokeStyle = 'rgba(96,72,40,0.85)';
    ctx.lineWidth = Math.max(1.5, 2.5 * d);

    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 8 * d);
    ctx.moveTo(x - 5 * d, y + h / 2);
    ctx.lineTo(x, y + h / 2 + tail);
    ctx.lineTo(x + 5 * d, y + h / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(120,92,50,0.9)';
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(x + k * 10 * d, y, 3.2 * d, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 头顶气泡：说一句话，到时消失，最后 0.5 秒淡出 */
  _drawBubble() {
    const { ctx, pet } = this;
    if (!this.bubble) return;

    const left = this.bubble.until - this.time;
    const alpha = left < 500 ? Math.max(0, left / 500) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '28px "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
    const lines = wrapText(ctx, this.bubble.text, 600);
    const lineH = 38;
    const padX = 24;
    const padY = 16;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
    const h = lines.length * lineH + padY * 2;

    const { cy, ry } = this.bodyBox();
    const x = Math.min(this.W - w / 2 - 16, Math.max(w / 2 + 16, pet.x));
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

  _drawDebug() {
    const { ctx, pet } = this;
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
    ctx.beginPath();
    walkPolygon().forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // 兴趣点半径，看触发范围跟光环对不对得上
    ctx.strokeStyle = 'rgba(80,180,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    for (const spot of this.spots) {
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, spot.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const pose = pet.data.poses[this.pose];
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(24, 24, 560, 160);
    ctx.fillStyle = '#9ef0b8';
    ctx.font = '26px ui-monospace, Consolas, monospace';
    ctx.fillText(`pose   ${this.pose}  (${pose.w}x${pose.h})`, 44, 68);
    ctx.fillText(`anchor ${pose.anchorX}, ${pose.anchorY}  scale ${pose.scale}`, 44, 104);
    ctx.fillText(`pos    ${pet.x.toFixed(0)}, ${pet.y.toFixed(0)}  idle ${(this.idleMs / 1000).toFixed(1)}s`, 44, 140);

    ctx.restore();
  }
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
