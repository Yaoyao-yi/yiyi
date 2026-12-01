// 城市背景处理管线：去水印（裁切法）、裁成 9:16、缩放到游戏分辨率。
//
// 为什么用裁切而不是修补：AI 出的图两处水印，左上那处压在屋顶斜边上，
// 修补要把斜边重建出来，代价高且容易看出接缝；右下那处在最底边的路面上。
// 两处都贴着画面边缘，裁掉最省事，也最不容易出破绽。
//
// 输入：assets/scenes/_source/<源图>
// 输出：assets/scenes/<场景id>.webp（游戏用，1080x1920）
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const W = 1080;
const H = 1920;
const RATIO = W / H;

const src = process.argv[2] ?? 'assets/scenes/_source/street-01.png';
const id = process.argv[3] ?? 'street-01';
const out = `assets/scenes/${id}.webp`;

// 两处水印的实测范围（源图像素），各留一点余量
const TRIM_TOP = 120;   // 左上「AI 生成」：y 25..105
const TRIM_BOTTOM = 200; // 右下「即梦AI」：落在最底边一带

const meta = await sharp(src).metadata();
const sw = meta.width;
const sh = meta.height;

const top = TRIM_TOP;
const height = sh - TRIM_TOP - TRIM_BOTTOM;
// 裁掉上下之后画面通常比 9:16 更"宽"，从左右对称再裁到 9:16
let width = Math.round(height * RATIO);
if (width > sw) width = sw;

const left = Math.round((sw - width) / 2);

fs.mkdirSync(path.dirname(out), { recursive: true });

const info = await sharp(src)
  .extract({ left, top, width, height })
  .resize(W, H, { fit: 'fill' })
  .webp({ quality: 82 })
  .toFile(out);

const bytes = fs.statSync(out).size;
console.log(JSON.stringify({
  src, out,
  sourceSize: `${sw}x${sh}`,
  crop: { left, top, width, height },
  outputSize: `${W}x${H}`,
  bytes,
  kb: Math.round(bytes / 1024),
}, null, 2));
