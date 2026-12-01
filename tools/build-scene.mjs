// 城市背景处理管线：去水印（裁切法）、裁成 9:16、缩放到游戏分辨率。
//
// 为什么用裁切而不是修补：生成图的水印都贴着画面四角，左上那处压在屋顶或
// 天空的斜边上，修补要把斜边重建出来，代价高且容易看出接缝。裁掉最省事。
//
// 裁切量按**源图高度的百分比**给，不写死像素：换分辨率的源图不会把带裁错位置。
// 上下裁完再左右对称裁到 9:16，裁不出来就报错——宁可不出图，
// 也不要靠 resize 把画面拉变形。
//
// 用法：
//   node tools/build-scene.mjs            处理 BATCH 里的全部
//   node tools/build-scene.mjs <源图> <输出id>
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const W = 1080;
const H = 1920;
const RATIO = W / H;

/** 上边裁多少（占源图高度）；下边裁多少 */
const TRIM_TOP = 0.053;
const TRIM_BOTTOM = 0.043;

/** 一次要处理的全部源图。id 就是游戏里引用的文件名（不带扩展名） */
const BATCH = [
  { src: 'assets/scenes/_source/jingxiang/jingxiang-01.png', id: 'jingxiang-mouth' },
  { src: 'assets/scenes/_source/jingxiang/jingxiang-02.png', id: 'jingxiang-end' },
  { src: 'assets/scenes/_source/jingxiang/jingxiang-03.png', id: 'jingxiang-mid' },
];

/**
 * 处理一张：裁掉上下水印带，左右对称裁到 9:16，缩放到游戏分辨率。
 * 返回实际裁切的读数，方便核对。
 */
async function build(src, id) {
  const out = `assets/scenes/${id}.webp`;
  const meta = await sharp(src).metadata();
  const sw = meta.width;
  const sh = meta.height;

  const top = Math.round(sh * TRIM_TOP);
  const bottom = Math.round(sh * TRIM_BOTTOM);
  const height = sh - top - bottom;

  const width = Math.round(height * RATIO);
  if (width > sw) {
    throw new Error(
      `${src}：裁掉上下后要 ${width}px 宽才能保持 9:16，但源图只有 ${sw}px 宽。` +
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

  return {
    src,
    out,
    sourceSize: `${sw}x${sh}`,
    crop: { left, top, width, height },
    outputSize: `${W}x${H}`,
    kb: Math.round(fs.statSync(out).size / 1024),
  };
}

// 单个文件模式：命令行给了就只处理那一个。输出 id 必须显式给，
// 不给默认值——拼错时会静默生成一张没人引用的孤儿图。
if (process.argv[2]) {
  if (!process.argv[3]) {
    console.error('用法：node tools/build-scene.mjs <源图> <输出 id>');
    process.exit(1);
  }
  const r = await build(process.argv[2], process.argv[3]);
  console.log(JSON.stringify(r, null, 2));
} else {
  const all = [];
  for (const { src, id } of BATCH) all.push(await build(src, id));
  console.log(JSON.stringify(all, null, 2));
}
