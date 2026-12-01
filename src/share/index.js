// 分享图：把此刻的街、它、名字与心情合成一张 1080×1920 的竖图（设计档十一节）。
//
// 只在客户端合成：场景图与精灵同源，一块离屏 canvas 画完 toBlob 就是 PNG，不需要服务端。
//
// 这里吃一个 ctx 与一份数据，画完就走——不读 game 全局、不碰 DOM、不碰 Event。
// 这样入口（main.js）能拿它画离屏画布，用例能拿替身 ctx 断言画序与几何（SHARE 1–7）。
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

/**
 * 行程线（设计档 11.7）：四站横排在三行文字下面，点与连线同一行，城名居中在点上。
 * 横坐标两端各让出半个标签宽：城名都是两字，34 像素字号下半宽 34，首尾落在 96–984 之内。
 */
const STOP_XS = [156, 412, 668, 924];
const STOP_Y = 1786;
const STOP_LABEL_BASELINE = 1826;
const STOP_R = 7;
const STOP_R_CURRENT = 9;
const STOP_COLOR_VISITED = '#e8eef6';
const STOP_COLOR_CURRENT = '#f4f8fc';
const STOP_COLOR_EMPTY = '#7c8b9c';

/** 城的三种状态各一种颜色：去过亮、没去过压暗、当前最亮，标签色同该点 */
function stopColorOf(stop) {
  if (stop.current) return STOP_COLOR_CURRENT;
  return stop.visited ? STOP_COLOR_VISITED : STOP_COLOR_EMPTY;
}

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
 *   stops       算好的四站数组（`{ id, name, visited, current }`，见设计档 11.7）。
 *               分享模块不认识城市注册表，站序与三态都由调用方算好递进来
 *
 * 不传 Pet 实例：它照 this.x／this.y 画，为导出一次图去改宠物坐标，等于让存图挪动游戏状态。
 */
export function composeShare(ctx, {
  sceneImage, petImage, pose, poseKey, refH, facing, baseScale, name, cityName, mood, stops,
}) {
  // 先验齐再落笔：缺一块就抛，不画半张。一张缺了主角的图比一次报错坏得多。
  // 前两条在产品里到不了（启动期场景图已加载完、入口只在进城后出现），留的是模块边界的断言。
  if (!sceneImage) throw new Error('分享图缺场景图：手头没有这张街的照片，画不出背景。');
  if (!petImage) throw new Error('分享图缺宠物图：手头没有这只宠物此刻的姿态图，画不出主角。');
  // 行程线也不许半张：版式把四个点的横坐标钉死了，少一站就没有第四个点；
  // 只判「有没有传」不够——两站时不越界、也不报错，只是画出两个点、后两站凭空缺席，
  // 照样是一条整宽的线。半张行程线比一次报错坏得多。
  // 四站是版式常量：STOP_XS 几格就要求几站，而 stopsOf 的长度取自城市注册表，
  // 往注册表里加第五座城，这里会开始拒绝——两处必须同改。
  if (!Array.isArray(stops) || stops.length !== STOP_XS.length) {
    throw new Error('分享图缺行程线：stops 应为四站数组');
  }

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

  // ⑦ 行程线：四站横排在三行文字下面。连线先画、点压在线上面；去过的实心，
  //    没去过的空心压暗，当前那座最大最亮。城名居中于点上，色同该点（与文字行的左起 96 不同）
  ctx.save();
  ctx.strokeStyle = 'rgba(185,199,214,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(STOP_XS[0], STOP_Y);
  ctx.lineTo(STOP_XS[STOP_XS.length - 1], STOP_Y);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  for (const [i, stop] of stops.entries()) {
    const filled = stop.current || stop.visited;
    if (filled) ctx.fillStyle = stopColorOf(stop);
    else {
      ctx.strokeStyle = stopColorOf(stop);
      ctx.lineWidth = 2;
    }
    ctx.beginPath();
    ctx.arc(STOP_XS[i], STOP_Y, stop.current ? STOP_R_CURRENT : STOP_R, 0, Math.PI * 2);
    if (filled) ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 34px ${FONT_STACK}`;
  for (const [i, stop] of stops.entries()) {
    ctx.fillStyle = stopColorOf(stop);
    ctx.fillText(stop.name, STOP_XS[i], STOP_LABEL_BASELINE);
  }
  ctx.restore();
}
