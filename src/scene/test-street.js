// 试验场：先用程序画的占位街景验证"猫踩在地上稳不稳"，
// 真实城市美术到了只需替换这个文件的绘制内容，接口不变。
//
// 场景分两层：
//   drawBackdrop  底面（天空、楼、地面、路）——永远在猫后面
//   PROPS         立在地上的物件（树、长椅）——按脚底 y 排序，比猫靠前的挡住猫
export const WALK_AREA = { x0: 90, x1: 990, y0: 900, y1: 1800 };

const HORIZON = 660;

/** 斜俯视纵深缩放：越靠画面上方（远）越小，越靠下（近）越大 */
export function depthScale(y) {
  const t = Math.max(0, Math.min(1, (y - WALK_AREA.y0) / (WALK_AREA.y1 - WALK_AREA.y0)));
  return 0.72 + t * 0.42;
}

export function drawBackdrop(ctx, W, H, time) {
  // 天空
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#8ec9f0');
  sky.addColorStop(1, '#e2f1fd');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON);

  // 云
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 360 + time * 0.01) % (W + 500)) - 250;
    cloud(ctx, cx, 90 + i * 70, 1 - i * 0.13);
  }

  // 远景楼房：底部贴住地平线
  const blocks = [
    [20, 150, 150, 510], [190, 90, 130, 570], [340, 210, 170, 450],
    [530, 60, 150, 600], [700, 170, 160, 490], [880, 110, 180, 550],
  ];
  for (const [x, y, w, h] of blocks) {
    ctx.fillStyle = '#a8c2d8';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let wy = y + 26; wy < y + h - 30; wy += 52) {
      for (let wx = x + 16; wx < x + w - 26; wx += 42) ctx.fillRect(wx, wy, 22, 26);
    }
  }

  // 地面
  const ground = ctx.createLinearGradient(0, HORIZON, 0, H);
  ground.addColorStop(0, '#a9c98c');
  ground.addColorStop(1, '#cde0ae');
  ctx.fillStyle = ground;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // 池塘（平贴地面，不参与前后遮挡）
  ctx.fillStyle = '#8ec6cc';
  ctx.beginPath();
  ctx.ellipse(190, 1210, 118, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(190, 1210, 86, 30, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 中央石板路（上窄下宽，制造透视）
  ctx.fillStyle = '#e6dfcd';
  ctx.beginPath();
  ctx.moveTo(392, HORIZON);
  ctx.lineTo(688, HORIZON);
  ctx.lineTo(790, H);
  ctx.lineTo(290, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(150,140,120,0.3)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    const y = HORIZON + (H - HORIZON) * (t * t);
    const hw = 148 + ((y - HORIZON) / (H - HORIZON)) * 102;
    ctx.beginPath();
    ctx.moveTo(540 - hw, y);
    ctx.lineTo(540 + hw, y);
    ctx.stroke();
  }
}

const TREES = [[150, 950], [930, 980], [90, 1330], [980, 1180], [210, 1690], [860, 1720]];
const BENCHES = [[880, 1250]];

export const PROPS = [
  ...TREES.map(([x, y]) => ({ y, draw: (ctx) => tree(ctx, x, y, depthScale(y)) })),
  ...BENCHES.map(([x, y]) => ({ y, draw: (ctx) => bench(ctx, x, y, depthScale(y)) })),
].sort((a, b) => a.y - b.y);

function cloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.ellipse(x, y, 78 * scale, 36 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 62 * scale, y + 10 * scale, 54 * scale, 27 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 60 * scale, y + 12 * scale, 48 * scale, 24 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function tree(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = '#8a6242';
  ctx.fillRect(-10, -62, 20, 68);

  ctx.fillStyle = '#6faa58';
  ctx.beginPath();
  ctx.ellipse(0, -128, 92, 82, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#85be6a';
  ctx.beginPath();
  ctx.ellipse(-38, -158, 58, 52, 0, 0, Math.PI * 2);
  ctx.ellipse(42, -146, 50, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function bench(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = '#a97c50';
  ctx.fillRect(-78, -30, 156, 20);
  ctx.fillRect(-78, -62, 156, 18);
  ctx.fillStyle = '#8a6242';
  ctx.fillRect(-68, -8, 16, 34);
  ctx.fillRect(52, -8, 16, 34);

  ctx.restore();
}
