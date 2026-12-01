// 分享图：把此刻的街、它、名字与心情合成一张 1080×1920 的竖图（设计档十一节）。
//
// 只在客户端合成：场景图与精灵同源，一块离屏 canvas 画完 toBlob 就是 PNG，不需要服务端。
//
// 这里吃一个 ctx 与一份数据，画完就走——不读 game 全局、不碰 DOM、不碰 Event。
// 这样入口（main.js）能拿它画离屏画布，用例能拿替身 ctx 断言画序与几何（SHARE 1–5）。
//
// 画幅只有一份：baseScale 由调用方给 drawBaseScaleOf(pet, 1)，影子系数也用 game.js 的
// SHADOW_RX／SHADOW_RY——游戏与分享图各推一套的话，size 一改就有一张图会静默画错。

import { SCENE } from '../scene/scenes.js';
import { SHADOW_RX, SHADOW_RY } from '../game/game.js';
import { clampMood } from '../game/mood.js';

/** 分享图里的宠物比游戏大一号：画幅是地面尺寸（sizeMul 归 1）的 1.6 倍 */
export const SHARE_PET_SCALE = 1.6;

/** 脚底锚点：固定贴在画面下三分之一处，跟它此刻站在哪没有透视关系 */
export const SHARE_FOOT = { x: 540, y: 1520 };

/** 文字左起与三条基线：名字距脚底 90，末行距底边 190 */
const TEXT_X = 96;
const BASELINE_NAME = 1610;
const BASELINE_CITY = 1672;
const BASELINE_LINE = 1730;

/** 遮罩从这一行透明渐变到底部：照片再亮，下面三行字也读得出来 */
const MASK_TOP = 1150;
const MASK_ALPHA = 0.86;

/** 与界面同一条字体栈 */
const FONT_STACK = 'system-ui, "Microsoft YaHei", sans-serif';

/** 一句话的分档线：≥80 与 50–79 两句各说各的心情 */
export const SHARE_MOOD_HIGH = 80;
export const SHARE_MOOD_MID = 50;

/**
 * 图下那句话（设计档 11.3）。第一人称、只说此刻与所在地——
 * 不写「今天」：存档没有按天的数据，写了就是编一个不存在的读数。
 */
export function shareLine(cityName, mood) {
  const m = clampMood(mood);
  if (m >= SHARE_MOOD_HIGH) return `${cityName}的风刚好，我哪儿都不想去。`;
  if (m >= SHARE_MOOD_MID) return `在${cityName}慢慢走，走累了就坐一会儿。`;
  return '这会儿有点闷，陪我走两步吧。';
}

/** 能当路径的字符：不换掉的话浏览器会截断下载名，或者干脆不用它 */
const PATH_CHARS = /[/\\:*?"<>|]/g;
const safePart = (s) => String(s ?? '').replace(PATH_CHARS, '-');

/**
 * 下载的文件名：`<城名>-<名字>.png`。
 * 两半走同一条规矩——城名也是数据里来的字符串，不能只防名字那一半。
 *
 * 名字非空由调用方保证：这里不兜底。默认名只在存档那边定义一次
 * （`save.js` 的 `DEFAULT_NAME`），模块里再写一个就成了第二处来源，
 * 以后改名必漏一处。空名字在这儿会拼出 `井巷-.png`。
 */
export function shareFileName({ cityName, name }) {
  return `${safePart(cityName)}-${safePart(name)}.png`;
}

/**
 * 把分享图画进 ctx。ctx 可以是一块 1080×1920 的离屏画布，也可以是用例的替身。
 *
 * 入参（设计档 11.1）：
 *   sceneImage  当前场景的照片，本身就是 1080×1920，原样铺满
 *   petImage    此刻那张姿态图
 *   pose        `pet.data.poses[姿态]` 那份，带 anchorX／anchorY／w／h／scale
 *   poseKey     姿态名（'base'／'back'／…）。pose 本身不带自己的键，而「背视图不翻转」
 *               这条要看它；调用方手里就是 pet.pose
 *   refH        基准姿态的高度，只用来算影子的地面高度（与游戏同一条：影子不跟姿态走）
 *   facing      +1 朝右、-1 朝左；朝左且不是背视图时横向镜像
 *   baseScale   地面尺寸的基准缩放，调用方给 drawBaseScaleOf(pet, 1)
 *   name        存档里的名字
 *   cityName    玩家所在城的名字
 *   mood        心情读数
 *
 * 不传 Pet 实例：它照 this.x／this.y 画，为导出一次图去改宠物坐标，等于让存图挪动游戏状态。
 */
export function composeShare(ctx, {
  sceneImage, petImage, pose, poseKey, refH, facing, baseScale, name, cityName, mood,
}) {
  // 先验齐再落笔：缺一块就抛，不画半张。一张缺了主角的图比一次报错坏得多。
  // 这两条在产品里到不了（启动期场景图已加载完、入口只在进城后出现），留的是模块边界的断言。
  if (!sceneImage) throw new Error('分享图缺场景图：手头没有这张街的照片，画不出背景。');
  if (!petImage) throw new Error('分享图缺宠物图：手头没有这只宠物此刻的姿态图，画不出主角。');

  // ① 背景：场景照片与分享图同尺寸，原样铺满，不缩放不裁切
  ctx.drawImage(sceneImage, 0, 0, SCENE.w, SCENE.h);

  // ② 遮罩：从 y=1150 透明渐变到底部。写实照片上直接压白字读不出来
  const mask = ctx.createLinearGradient(0, MASK_TOP, 0, SCENE.h);
  mask.addColorStop(0, 'rgba(8,12,16,0)');
  mask.addColorStop(1, `rgba(8,12,16,${MASK_ALPHA})`);
  ctx.save();
  ctx.fillStyle = mask;
  ctx.fillRect(0, MASK_TOP, SCENE.w, SCENE.h - MASK_TOP);
  ctx.restore();

  // ③ 画幅：按 pet.js 同一条式子算，脚底落在 (540, 1520)
  const s = baseScale * SHARE_PET_SCALE * pose.scale;

  // ④ 影子：与游戏同一条——半径乘在「地面高度」上，不跟姿态走。
  //    游戏里是 BASE_HEIGHT × 系数 × sizeMul × size，任何姿态都一样大；这里的地面高度是
  //    baseScale × SHARE_PET_SCALE × 基准姿态高，所以猫坐下、躺下，影子都不跟着长。
  const groundH = baseScale * SHARE_PET_SCALE * refH;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath();
  ctx.ellipse(
    SHARE_FOOT.x, SHARE_FOOT.y,
    groundH * SHADOW_RX, groundH * SHADOW_RY,
    0, 0, Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  // ⑤ 宠物：姿态就是此刻的姿态（睡着就是睡姿），朝向照旧；
  //    背视图不翻转，翻了会看到反的项圈扣——与 pet.js 同一条
  ctx.save();
  ctx.translate(SHARE_FOOT.x, SHARE_FOOT.y);
  if (poseKey !== 'back' && facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(petImage, -pose.anchorX * s, -pose.anchorY * s, pose.w * s, pose.h * s);
  ctx.restore();

  // ⑥ 文字：名字、城与心情、一句话。三行都落在遮罩渐变过的下半幅里；
  //    名字最多 8 字（84px），最长的句子也就十几个 40px 字，进不了 984 那条右界，不必折行。
  const lines = [
    { text: name, font: `600 84px ${FONT_STACK}`, color: '#f4f8fc', y: BASELINE_NAME },
    {
      text: `${cityName} · 心情 ${Math.round(clampMood(mood))}`,
      font: `400 40px ${FONT_STACK}`,
      color: '#b9c7d6',
      y: BASELINE_CITY,
    },
    { text: shareLine(cityName, mood), font: `400 40px ${FONT_STACK}`, color: '#e8eef6', y: BASELINE_LINE },
  ];

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const line of lines) {
    ctx.font = line.font;
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, TEXT_X, line.y);
  }
  ctx.restore();
}
