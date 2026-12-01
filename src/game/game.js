import { depthScale, clampToWalkArea, walkPolygon } from '../scene/street.js';

const SPEED = 250;        // 逻辑像素/秒
const BASE_HEIGHT = 320;  // 基准姿态在最近处的高度（逻辑像素）
export const ARRIVE_DIST = 6;       // 距目标这么近就算到达
export const PET_HIT_RADIUS = 140;   // 点中宠物的判定半径（逻辑像素）
export const BACK_VIEW_SLOPE = 0.7;  // 向上分量超过横向分量的这个倍数才用背视图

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
  }

  /**
   * 该高度上宠物体宽的半径。脚底锚点离可行走边界至少这么远，
   * 身体才不会被画面边缘裁掉（越靠下宠物越大，余量也跟着变大）。
   */
  edgeMargin(y) {
    const r = this.pet.refPose;
    return (r.w / r.h) * BASE_HEIGHT * depthScale(y) * 0.5;
  }

  /** 逻辑坐标下的一次点击 */
  pointerDown(x, y) {
    const dx = x - this.pet.x;
    const dy = y - this.pet.y;
    if (dx * dx + dy * dy < PET_HIT_RADIUS * PET_HIT_RADIUS) {
      // 命中只触发开心：把原有目标滑掉，否则猫会保持开心姿态继续滑向旧目标
      this.target = null;
      this.happyUntil = this.time + 1500;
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

    // 影子：跟着脚底，随纵深变大小，不跟姿态走
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.ellipse(pet.x, pet.y, BASE_HEIGHT * 0.24 * depth, BASE_HEIGHT * 0.07 * depth, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    pet.draw(ctx, baseScale);

    if (this.debug) this._drawDebug();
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
