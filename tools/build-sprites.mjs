// 把 AI 出的白底贴图处理成可直接进游戏的素材：
//   1. 去白底（从四边灌水，只吃掉与边界连通的白色 —— 猫身上的白毛是封闭的，不会被吃掉）
//   2. 边缘去白混合（消除白边光晕）
//   3. 裁掉四周空白，留固定边距
//   4. 量出脚底锚点、脚底中心、宽度轮廓
//   5. 输出 pet.json，并按脚底线对齐拼一张对照图（到临时目录，不进项目）
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PET_ID = process.argv[2] || 'cat'; // 宠物目录名；第二只开始传参
const SRC_DIR = path.join(ROOT, 'assets', 'pets', PET_ID);
const POSES = ['base', 'back', 'sit', 'sleep', 'happy'];

// 已存在的 pet.json：比例修正与 id/name 是手工校准的，重跑管线必须原样保留
const petPath = path.join(SRC_DIR, 'pet.json');
const prev = fs.existsSync(petPath) ? JSON.parse(fs.readFileSync(petPath, 'utf8')) : null;

const MARGIN = 16; // 裁切后四周保留的透明边距
const BG_TOL = 200; // 白色判定阈值（取 min(r,g,b)）：>= 视为背景
const MASTER_MAX = 1280; // 源图最长边上限：游戏里最高画到 390px，再大只是占仓库体积
const EDGE_ALPHA_MIN = 0.12; // 边缘像素低于此不透明度直接并进背景
const SHEET_SCALE = 0.62; // 对照图统一缩放：所有姿态同一比例，才比得出谁画大了
const DIAG_DIR = path.join(os.tmpdir(), 'pettools');

/** 从四边灌水，标记与边界连通的白色像素 */
function floodBackground(data, W, H, tol) {
  const total = W * H;
  const bg = new Uint8Array(total);
  const stack = new Int32Array(total);
  let sp = 0;

  const push = (i) => {
    if (bg[i]) return;
    const o = i * 4;
    const r = data[o], g = data[o + 1], b = data[o + 2];
    if (Math.min(r, g, b) < tol) return;
    bg[i] = 1;
    stack[sp++] = i;
  };

  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }

  while (sp > 0) {
    const i = stack[--sp];
    const x = i % W;
    const y = (i - x) / W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (y > 0) push(i - W);
    if (y < H - 1) push(i + W);
  }
  return bg;
}

/** 白底去混合：p = a*C + (1-a)*255，用 a = 1 - min(r,g,b)/255 反推原色 */
function cutout(data, W, H) {
  const bg = floodBackground(data, W, H, BG_TOL);
  const out = Buffer.alloc(W * H * 4);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4;
      if (bg[i]) continue; // 全透明

      const r = data[o], g = data[o + 1], b = data[o + 2];
      const edge =
        (x > 0 && bg[i - 1]) || (x < W - 1 && bg[i + 1]) ||
        (y > 0 && bg[i - W]) || (y < H - 1 && bg[i + W]);

      if (!edge) {
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
        continue;
      }

      const a = 1 - Math.min(r, g, b) / 255;
      if (a < EDGE_ALPHA_MIN) continue;
      const back = (1 - a) * 255;
      const un = (v) => Math.max(0, Math.min(255, Math.round((v - back) / a)));
      out[o] = un(r); out[o + 1] = un(g); out[o + 2] = un(b);
      out[o + 3] = Math.round(a * 255);
    }
  }
  return out;
}

function keepLargestBlob(buf, W, H) {
  const label = new Int32Array(W * H).fill(-1);
  const stack = new Int32Array(W * H);
  let bestLabel = -1;
  let bestArea = 0;
  let next = 0;
  for (let i = 0; i < W * H; i++) {
    if (label[i] !== -1 || buf[i * 4 + 3] <= 8) continue;
    const id = next++;
    let sp = 0;
    let area = 0;
    label[i] = id;
    stack[sp++] = i;
    while (sp > 0) {
      const p = stack[--sp];
      area++;
      const x = p % W;
      const y = (p - x) / W;
      if (x > 0) { const q = p - 1; if (label[q] === -1 && buf[q * 4 + 3] > 8) { label[q] = id; stack[sp++] = q; } }
      if (x < W - 1) { const q = p + 1; if (label[q] === -1 && buf[q * 4 + 3] > 8) { label[q] = id; stack[sp++] = q; } }
      if (y > 0) { const q = p - W; if (label[q] === -1 && buf[q * 4 + 3] > 8) { label[q] = id; stack[sp++] = q; } }
      if (y < H - 1) { const q = p + W; if (label[q] === -1 && buf[q * 4 + 3] > 8) { label[q] = id; stack[sp++] = q; } }
    }
    if (area > bestArea) { bestArea = area; bestLabel = id; }
  }
  if (bestLabel < 0) return buf;
  for (let i = 0; i < W * H; i++) {
    if (label[i] !== bestLabel) buf[i * 4 + 3] = 0;
  }
  return buf;
}

function alphaBBox(buf, W, H, threshold = 8) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (buf[(y * W + x) * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** 每一行的不透明跨度，用来看头宽 / 身形轮廓 */
function rowWidths(buf, W, H) {
  const widths = [];
  for (let y = 0; y < H; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < W; x++) {
      if (buf[(y * W + x) * 4 + 3] > 8) { if (l < 0) l = x; r = x; }
    }
    widths.push(l < 0 ? 0 : r - l + 1);
  }
  return widths;
}

async function main() {
  fs.mkdirSync(DIAG_DIR, { recursive: true });
  const poses = {};
  const report = [];

  for (const pose of POSES) {
    const srcPath = path.join(SRC_DIR, `${pose}.webp`);
    if (!fs.existsSync(srcPath)) throw new Error(`缺图：${srcPath}`);

    const { data, info } = await sharp(srcPath)
      .resize({ width: MASTER_MAX, height: MASTER_MAX, fit: 'inside', withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const cut = keepLargestBlob(cutout(data, info.width, info.height), info.width, info.height);
    const box = alphaBBox(cut, info.width, info.height);
    if (box.x1 < 0) throw new Error(`${pose} 去背后整张都空了`);

    const left = Math.max(0, box.x0 - MARGIN);
    const top = Math.max(0, box.y0 - MARGIN);
    const width = Math.min(info.width - left, box.w + MARGIN * 2);
    const height = Math.min(info.height - top, box.h + MARGIN * 2);

    const pngPath = path.join(SRC_DIR, `${pose}.png`);
    await sharp(cut, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extract({ left, top, width, height })
      .png({ compressionLevel: 9 })
      .toFile(pngPath);

    // 在裁切后的坐标里量锚点与轮廓
    const { data: rgba } = await sharp(pngPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const W = width;
    const H = height;
    const bbox = alphaBBox(rgba, W, H);
    const widths = rowWidths(rgba, W, H);

    // 脚底行 = 最下面一行有内容的行；脚底中心 = 该行不透明跨度的中点
    const groundY = bbox.y1;
    let footL = -1, footR = -1;
    for (let x = 0; x < W; x++) {
      if (rgba[(groundY * W + x) * 4 + 3] > 8) { if (footL < 0) footL = x; footR = x; }
    }
    const footX = Math.round((footL + footR) / 2);

    // 头宽估计：上半身里最宽的一行（chibi 角色头是上半身最宽处）
    let headW = 0, headY = -1;
    const limit = Math.floor(H * 0.55);
    for (let y = 0; y < limit; y++) {
      if (widths[y] > headW) { headW = widths[y]; headY = y; }
    }

    const profile = [];
    for (let f = 0; f <= 20; f++) {
      const y = Math.min(H - 1, Math.round((H - 1) * (f / 20)));
      profile.push(widths[y]);
    }

    poses[pose] = {
      file: `${pose}.png`,
      w: W,
      h: H,
      anchorX: footX,
      anchorY: groundY,
      scale: prev?.poses?.[pose]?.scale ?? 1,
    };

    report.push({
      pose,
      src: `${info.width}x${info.height}`,
      content: { x: box.x0, y: box.y0, w: box.w, h: box.h, bottom: box.y1 },
      out: `${W}x${H}`,
      groundY,
      footX,
      headW,
      headY,
      bytes: fs.statSync(pngPath).size,
      profile,
    });
  }

  // 对照图：按脚底线对齐并排，检查比例是否一致
  const CELL_W = 460;
  const CELL_H = 760;
  const sheetW = CELL_W * POSES.length;
  const chk = Buffer.alloc(sheetW * CELL_H * 4);
  for (let y = 0; y < CELL_H; y++) {
    for (let x = 0; x < sheetW; x++) {
      const c = ((x >> 4) + (y >> 4)) & 1 ? 88 : 128;
      const o = (y * sheetW + x) * 4;
      chk[o] = c; chk[o + 1] = c; chk[o + 2] = c; chk[o + 3] = 255;
    }
  }
  // 对照图统一比例：先按最大的一张算出能塞进格子的比例，所有姿态共用同一个数。
  // 逐张按 h*SHEET_SCALE 缩会在图大时撑爆格子（composite 要求贴图不大于底版），直接失败。
  const maxH = Math.max(...POSES.map((q) => poses[q].h));
  const maxW = Math.max(...POSES.map((q) => poses[q].w));
  const sheetScale = Math.min(SHEET_SCALE, (CELL_H - 60) / maxH, (CELL_W - 20) / maxW);
  const composites = [];
  for (let k = 0; k < POSES.length; k++) {
    const pose = POSES[k];
    const p = poses[pose];
    const img = await sharp(path.join(SRC_DIR, p.file))
      .resize({ height: Math.max(1, Math.round(p.h * sheetScale)) })
      .toBuffer({ resolveWithObject: true });
    composites.push({
      input: img.data,
      left: k * CELL_W + Math.round((CELL_W - img.info.width) / 2),
      top: CELL_H - 40 - img.info.height,
    });
  }
  const sheetPath = path.join(DIAG_DIR, 'sheet.png');
  await sharp(chk, { raw: { width: sheetW, height: CELL_H, channels: 4 } })
    .composite(composites)
    .png()
    .toFile(sheetPath);

  const out = {
    id: prev?.id ?? PET_ID,
    name: prev?.name ?? PET_ID,
    reference: prev?.reference ?? 'base',
    poses,
    // size 是手工校准的体型系数，重跑管线必须原样带回去：丢了它游戏直接拒绝启动
    // （新宠物第一次跑时没有这个字段，得人工补一个，闸不会替它猜）
    size: prev?.size,
  };
  fs.writeFileSync(petPath, JSON.stringify(out, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({ report, sheet: sheetPath, petJson: petPath }, null, 2));
}

main().catch((e) => {
  console.error('失败：', e.message);
  process.exit(1);
});
