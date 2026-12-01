// 左上角面板：名字、心情条、捡到的件数。存不住进度时多一行说明。
//
// 单独一个模块是为了让 game.js 只留逻辑：面板改版不该动到走动与判定。

const BOX_X = 20;
const BOX_Y = 20;
const BOX_W = 250;
const BAR_H = 12;
const BAR_Y = 78;

const NAME_SIZE = 30;
const NAME_X = 38;
const NAME_ROOM = BOX_X + BOX_W - 18 - NAME_X; // 名字可用的宽度

const nameFont = (size) => `${size}px "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif`;

/**
 * mood 传 0–100 的原始值，happyAt 是变色的阈值；
 * ratio 在这里算，调用方不用关心夹边。
 */
export function drawHud(ctx, { name, mood, happyAt, storeOk, picked, total }) {
  const happy = mood >= happyAt;
  const height = storeOk ? 122 : 148;

  ctx.save();
  ctx.fillStyle = 'rgba(24,20,16,0.42)';
  ctx.beginPath();
  ctx.roundRect(BOX_X, BOX_Y, BOX_W, height, 16);
  ctx.fill();

  // 名字规则最多 8 个字；30px 排下来会超出面板右缘，放不下就等比缩字号，
  // 缩到底也还在 18px 以上，比截断名字好读
  ctx.fillStyle = '#fff8ec';
  ctx.font = nameFont(NAME_SIZE);
  const nameW = ctx.measureText(name).width;
  const fit = Math.min(1, NAME_ROOM / Math.max(1, nameW));
  if (fit < 1) ctx.font = nameFont(Math.max(18, Math.floor(NAME_SIZE * fit)));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(name, NAME_X, 62);

  // 心情条
  const barW = BOX_W - 36;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(38, BAR_Y, barW, BAR_H, BAR_H / 2);
  ctx.fill();

  const ratio = Math.min(1, Math.max(0, mood / 100));
  if (ratio > 0) {
    ctx.fillStyle = happy ? '#ff8fa8' : '#ffc861';
    ctx.beginPath();
    ctx.roundRect(38, BAR_Y, Math.max(BAR_H, barW * ratio), BAR_H, BAR_H / 2);
    ctx.fill();
  }

  // 捡到几件：有个能看进度的目标，才会多走几步
  ctx.fillStyle = 'rgba(255,248,236,0.88)';
  ctx.font = '20px "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
  ctx.fillText(`捡到 ${picked}/${total}`, 38, 118);

  if (!storeOk) {
    ctx.fillStyle = 'rgba(255,214,150,0.92)';
    ctx.font = '19px "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
    ctx.fillText('这台浏览器存不住进度', 38, 144);
  }
  ctx.restore();
}
