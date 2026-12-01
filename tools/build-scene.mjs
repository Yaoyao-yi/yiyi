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

// 两处水印的裁切量，按 1440x2560 的源图实测，再按源图高度等比缩放，
// 换分辨率的源图不会把带裁错位置。
const MEASURED_SRC_HEIGHT = 2560;
const TRIM_TOP_PX = 120;    // 左上「AI 生成」：实测占 y 25..105，取 120 含余量
const TRIM_BOTTOM_PX = 200; // 右下「即梦AI」：落在最底边一带，取 200 含余量

const src = process.argv[2] ?? 'assets/scenes/_source/street-01.png';
const id = process.argv[3] ?? 'street-01';
const out = `assets/scenes/${id}.webp`;

const meta = await sharp(src).metadata();
const sw = meta.width;
const sh = meta.height;

const k = sh / MEASURED_SRC_HEIGHT;
const top = Math.round(TRIM_TOP_PX * k);
const bottom = Math.round(TRIM_BOTTOM_PX * k);
const height = sh - top - bottom;

// 裁掉上下之后，从左右对称裁到 9:16。裁不出来就报错——宁可不出图，
// 也不要靠 resize 把画面拉变形（缩放的 fit:'fill' 会静默拉伸）。
const width = Math.round(height * RATIO);
if (width > sw) {
  throw new Error(
    `裁掉上下后要 ${width}px 宽才能保持 9:16，但源图只有 ${sw}px 宽。` +
      `换一张更接近 9:16 的源图，不要拉伸。`,
  );
}

const left = Math.round((sw - width) / 2);

fs.mkdirSync(path.dirname(out), { recursive: true });

await sharp(src)
  .extract({ left, top, width, height })
  .resize(W, H, { fit: 'cover' })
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
