// 天气：四种，自动按权重换，T 键按固定顺序切。
//
// 画面分前后两层画：远景层（压暗、地面湿润）压在宠物之下，前景层（雨丝、雪花）
// 压在宠物之上。只画一层的话，雨看起来贴在猫脸上，读不出「在雨里」。
//
// 自动变化走权重、手动切换走固定顺序：手动时玩家在对比效果，随机顺序会让人
// 分不清自己按了几次。

import { SCENE } from './street.js';

export const WEATHER_KINDS = ['sunny', 'overcast', 'rain', 'snow'];

/** 自动换天时的权重，合计 100 */
export const WEATHER_WEIGHT = { sunny: 40, overcast: 25, rain: 20, snow: 15 };

export const WEATHER_MIN_MS = 150000;
export const WEATHER_MAX_MS = 240000;

export const RAIN_DROPS = 90;
export const SNOW_FLAKES = 70;

const DROP_SPEED = 1500; // 逻辑像素/秒
const FLAKE_SPEED = 190;

/**
 * 当前天气与它的粒子。
 * rnd 可注入：用例要能确定性地推进，不能靠真随机碰运气。
 */
export class Weather {
  constructor({ kind = 'sunny', now = 0, rnd = Math.random } = {}) {
    this.rnd = rnd;
    this.kind = WEATHER_KINDS.includes(kind) ? kind : 'sunny';
    this.until = now + this._span();
    this.particles = [];
    this._seed();
  }

  _span() {
    return WEATHER_MIN_MS + this.rnd() * (WEATHER_MAX_MS - WEATHER_MIN_MS);
  }

  /** 下雨或下雪：只有这两种有下落的东西 */
  get falls() {
    return this.kind === 'rain' || this.kind === 'snow';
  }

  /** T 键：按固定顺序换下一个，与权重无关 */
  cycle(now = 0) {
    const i = WEATHER_KINDS.indexOf(this.kind);
    this.set(WEATHER_KINDS[(i + 1) % WEATHER_KINDS.length], now);
    return this.kind;
  }

  set(kind, now = 0) {
    const next = WEATHER_KINDS.includes(kind) ? kind : 'sunny';
    if (next !== this.kind) this._seed(next);
    this.kind = next;
    this.until = now + this._span();
  }

  /** 到时自动换；换过返回 true。当前天气不进候选池，所以不会「白换」 */
  update(now) {
    if (now < this.until) return false;
    this.set(this._roll(), now);
    return true;
  }

  _roll() {
    const others = WEATHER_KINDS.filter((k) => k !== this.kind);
    let total = 0;
    for (const k of others) total += WEATHER_WEIGHT[k];
    let r = this.rnd() * total;
    for (const k of others) {
      r -= WEATHER_WEIGHT[k];
      if (r <= 0) return k;
    }
    return others[others.length - 1];
  }

  _seed(kind = this.kind) {
    this.particles = [];
    if (kind === 'rain') {
      for (let i = 0; i < RAIN_DROPS; i += 1) {
        this.particles.push({
          x: this.rnd() * SCENE.w,
          y: this.rnd() * SCENE.h,
          v: 0.7 + this.rnd() * 0.6,
        });
      }
    } else if (kind === 'snow') {
      for (let i = 0; i < SNOW_FLAKES; i += 1) {
        this.particles.push({
          x: this.rnd() * SCENE.w,
          y: this.rnd() * SCENE.h,
          v: 0.6 + this.rnd() * 0.8,
          sway: this.rnd() * Math.PI * 2,
        });
      }
    }
  }

  /** 推进粒子。落到画面下方就回到顶上，久了不会全挤在底部 */
  step(dt, W = SCENE.w, H = SCENE.h) {
    if (!this.falls) return;
    const speed = this.kind === 'rain' ? DROP_SPEED : FLAKE_SPEED;
    for (const p of this.particles) {
      p.y += speed * p.v * dt;
      if (this.kind === 'snow') {
        p.sway += dt * 2.2;
        p.x += Math.sin(p.sway) * 22 * dt;
      }
      if (p.y > H + 40) {
        p.y = -40;
        p.x = this.rnd() * W;
      }
      if (p.x < -20) p.x = W + 20;
      if (p.x > W + 20) p.x = -20;
    }
  }
}

/** 远景层：压在宠物之下。压暗、地面湿润/积雪 */
export function drawWeatherBack(ctx, W, H, weather) {
  const { kind } = weather;
  if (kind === 'sunny') return;

  ctx.save();
  if (kind === 'overcast') {
    ctx.fillStyle = 'rgba(74,86,104,0.26)';
    ctx.fillRect(0, 0, W, H);
  } else if (kind === 'rain') {
    ctx.fillStyle = 'rgba(58,76,98,0.30)';
    ctx.fillRect(0, 0, W, H);
    const wet = ctx.createLinearGradient(0, H * 0.42, 0, H);
    wet.addColorStop(0, 'rgba(40,58,78,0)');
    wet.addColorStop(1, 'rgba(40,58,78,0.32)');
    ctx.fillStyle = wet;
    ctx.fillRect(0, 0, W, H);
  } else if (kind === 'snow') {
    ctx.fillStyle = 'rgba(226,238,250,0.20)';
    ctx.fillRect(0, 0, W, H);
    const drift = ctx.createLinearGradient(0, H * 0.42, 0, H);
    drift.addColorStop(0, 'rgba(240,247,255,0)');
    drift.addColorStop(1, 'rgba(240,247,255,0.36)');
    ctx.fillStyle = drift;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** 前景层：压在宠物之上。雨丝打在猫身上，才读得出「它在雨里」 */
export function drawWeatherFront(ctx, W, H, weather) {
  if (!weather.falls) return;

  ctx.save();
  if (weather.kind === 'rain') {
    ctx.strokeStyle = 'rgba(198,222,246,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const p of weather.particles) {
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 6, p.y + 26 * p.v);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    for (const p of weather.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + 2 * p.v, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
