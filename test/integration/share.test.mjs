import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { composeShare, shareLine, shareFileName } from '../../src/share/index.js';
import { BASE_HEIGHT, drawBaseScaleOf } from '../../src/game/game.js';
import { stopsOf } from '../../src/scene/cities/index.js';

// 分享图是只吃入参、画完就走的纯函数（设计档十一节）：不读 game、不读 DOM。
// 所以这几条用例喂替身 ctx 就能断言画序与几何，不需要浏览器，也不碰任何数据目录——
// 素材只按路径读 pet.json（只读），图片本身在用例里只是两枚标签。

const ROOT = new URL('../../', import.meta.url);
const readPet = (id) => JSON.parse(
  fs.readFileSync(new URL(`assets/pets/${id}/pet.json`, ROOT), 'utf8'),
);

/** 只当数据用的宠物：baseScale 由调用方按 drawBaseScaleOf(pet, 1) 算出，与主程序同一条路 */
function petLike(data) {
  return {
    data,
    get refPose() {
      return this.data.poses[this.data.reference || 'base'];
    },
  };
}

const SCENE_IMAGE = { tag: 'scene' };
const PET_IMAGE = { tag: 'pet' };

/**
 * 画布替身：按调用顺序记下每一笔，渐变单独留一份（createLinearGradient 返回对象，
 * 不是一笔画）。分享图的全部产出就是这串调用，画序与坐标都从里面读。
 *
 * 设样式（fillStyle 之类）同样不是一笔画，不进 log（否则「第一笔是背景」会被插队），
 * 单独记进 styles，带上当时 log 的长度——按位置查「这一笔之前最后一次设的是什么」。
 */
function recordCtx() {
  const log = [];
  const gradients = [];
  const styles = [];
  const STYLE_KEYS = new Set(['fillStyle', 'strokeStyle', 'lineWidth', 'textAlign', 'textBaseline', 'globalAlpha']);
  const target = { globalAlpha: 1 };
  const ctx = new Proxy(target, {
    get(t, k) {
      if (k === 'createLinearGradient') {
        return (...args) => {
          const g = { args, stops: [] };
          gradients.push(g);
          return { addColorStop: (...stop) => g.stops.push(stop) };
        };
      }
      if (k === 'measureText') return (s) => ({ width: String(s).length * 10 });
      if (k in t) return t[k];
      return (...args) => { log.push({ op: k, args }); };
    },
    set(t, k, v) {
      if (STYLE_KEYS.has(k)) styles.push({ k, v, at: log.length });
      t[k] = v;
      return true;
    },
  });
  return { ctx, log, gradients, styles };
}

/** 第 at 笔之前最后一次设的样式值 */
function styleAt(styles, at, key) {
  let value;
  for (const s of styles) {
    if (s.at > at) break;
    if (s.k === key) value = s.v;
  }
  return value;
}

/** 一条用例的完整入参：与 main.js 点击时交给 composeShare 的那一份同形 */
function inputFor(data, poseKey = 'base') {
  return {
    sceneImage: SCENE_IMAGE,
    petImage: PET_IMAGE,
    pose: data.poses[poseKey],
    poseKey,
    refH: data.poses[data.reference || 'base'].h,
    facing: 1,
    baseScale: drawBaseScaleOf(petLike(data), 1),
    name: '团子',
    cityName: '井巷',
    mood: 82,
    // 行程线的四站由调用方算好：这里给老存档那一份（cities 空，当前井巷）
    stops: stopsOf([], 'jingxiang'),
  };
}

const textsOf = (log) => log.filter((e) => e.op === 'fillText').map((e) => String(e.args[0]));

test('SHARE 1 一句话按心情三档：80 与 79 说的不是同一句，越界值也落在某一档', () => {
  const HIGH = '井巷的风刚好，我哪儿都不想去。';
  const MID = '在井巷慢慢走，走累了就坐一会儿。';
  const LOW = '这会儿有点闷，陪我走两步吧。';

  // 三档的边界：≥80 / 50–79 / <50。先钉「80 与 79 不是同一句」，
  // 分档线错成 >80 时能直接从这条消息看出 80 悄悄落进了中档
  assert.notEqual(shareLine('井巷', 80), shareLine('井巷', 79), '心情 80 与 79 落在同一句，分档线没钉住');
  assert.equal(shareLine('井巷', 100), HIGH);
  assert.equal(shareLine('井巷', 80), HIGH);
  assert.equal(shareLine('井巷', 79), MID);
  assert.equal(shareLine('井巷', 50), MID);
  assert.equal(shareLine('井巷', 49), LOW);
  assert.equal(shareLine('井巷', 0), LOW);

  // 越界不是空白：负数与超过 100 的读数仍说得出话
  assert.equal(shareLine('井巷', -20), LOW);
  assert.equal(shareLine('井巷', 120), HIGH);
  assert.equal(shareLine('井巷', 940), HIGH);

  // 城名跟着玩家所在的城走
  assert.ok(shareLine('环线', 85).includes('环线'), '换了城，句子里还是井巷');

  // 三句都不写「今天」：存档没有按天的数据，写了就是编一个不存在的读数
  for (const mood of [95, 60, 10]) {
    assert.ok(!shareLine('井巷', mood).includes('今天'), `心情 ${mood} 那句写了「今天」`);
  }
});

test('SHARE 2 安全文件名：名字里的路径字符全换成 -，城名照写', () => {
  // 带斜杠的名字：不换的话浏览器会截断，或者干脆忽略下载名
  assert.equal(shareFileName({ cityName: '井巷', name: 'a/b' }), '井巷-a-b.png');
  assert.equal(shareFileName({ cityName: '井巷', name: '团子' }), '井巷-团子.png');

  // 九个路径字符一个都不放过
  assert.equal(
    shareFileName({ cityName: '井巷', name: 'a\\b:c*d?e"f<g>h|i' }),
    '井巷-a-b-c-d-e-f-g-h-i.png',
  );

  // 城名走同一条规矩：它也是数据里来的字符串
  assert.equal(shareFileName({ cityName: '井/巷', name: '团子' }), '井-巷-团子.png');
});

test('SHARE 3 画序与几何：背景→遮罩→影子→宠物→文字，脚底 (540,1520)，按体型系数落地', () => {
  const cat = readPet('cat');
  const shot = recordCtx();
  const input = inputFor(cat);
  composeShare(shot.ctx, input);
  const { log, gradients } = shot;

  // ① 画序：背景在最下、文字在最上，中间遮罩→影子→宠物
  const sceneAt = log.findIndex((e) => e.op === 'drawImage' && e.args[0] === input.sceneImage);
  const maskAt = log.findIndex((e) => e.op === 'fillRect');
  const shadowAt = log.findIndex((e) => e.op === 'ellipse');
  const petAt = log.findIndex((e) => e.op === 'drawImage' && e.args[0] === input.petImage);
  const textAt = log.findIndex((e) => e.op === 'fillText');

  assert.equal(sceneAt, 0, '第一笔必须是背景');
  assert.ok(maskAt > sceneAt, '遮罩压在背景之上');
  assert.ok(shadowAt > maskAt, '影子压在遮罩之上');
  assert.ok(petAt > shadowAt, '宠物压在影子之上');
  assert.ok(textAt > petAt, '文字压在宠物之上');

  // ② 背景原样铺满 1080×1920：不缩放不裁切，场景照片本身就是这个尺寸
  assert.deepEqual(log[sceneAt].args.slice(1), [0, 0, 1080, 1920]);

  // ③ 遮罩：从 y=1150 透明渐变到底部的 rgba(8,12,16,0.86)
  assert.equal(gradients.length, 1, '遮罩该是一条纵向渐变');
  assert.deepEqual(gradients[0].args, [0, 1150, 0, 1920]);
  assert.deepEqual(
    gradients[0].stops.map(([pos]) => pos), [0, 1],
    '渐变要两个色标：上透明、下深色',
  );
  assert.match(String(gradients[0].stops[1][1]), /8,\s*12,\s*16,\s*0\.86/, '底部色是 rgba(8,12,16,0.86)');
  assert.deepEqual(log[maskAt].args, [0, 1150, 1080, 770]);

  // ④ 脚底落在 (540,1520)：translate 与 drawImage 按锚点还原
  const pose = cat.poses.base;
  const [, dx, dy, dw, dh] = log[petAt].args;
  const move = [...log.slice(0, petAt)].reverse().find((e) => e.op === 'translate');
  const [tx, ty] = move.args;
  const footX = tx + dx + pose.anchorX * (dw / pose.w);
  const footY = ty + dy + pose.anchorY * (dh / pose.h);
  assert.ok(Math.abs(footX - 540) < 1e-6, `脚底横坐标 ${footX}，应 540`);
  assert.ok(Math.abs(footY - 1520) < 1e-6, `脚底纵坐标 ${footY}，应 1520`);

  // ⑤ 影子落在脚底，半径乘在「地面高度」上（624），不是这一姿态画出来的高度——
  //    与游戏同一条：猫坐下、躺下，影子都不该跟着长大
  const shadow = log[shadowAt].args;
  assert.ok(Math.abs(shadow[0] - 540) < 1e-6 && Math.abs(shadow[1] - 1520) < 1e-6, '影子没落在脚底');
  assert.ok(Math.abs(shadow[2] - 624 * 0.24) < 0.01, `影子横半径 ${shadow[2]}，应是地面高度 624 的 0.24 倍`);
  assert.ok(Math.abs(shadow[3] - 624 * 0.07) < 0.01, `影子纵半径 ${shadow[3]}，应是地面高度 624 的 0.07 倍`);

  // ⑥ 猫的落地高度 = 基准高度 × 1.6（设计档 11.1：约 624 像素、占屏高三分之一）
  assert.ok(Math.abs(dh - BASE_HEIGHT * 1.6) < 0.5, `猫的落地高度 ${dh.toFixed(1)}，应是 ${BASE_HEIGHT * 1.6}`);
  assert.ok(Math.abs(dh - 624) < 0.5, `猫的落地高度 ${dh.toFixed(1)}，设计档写的是约 624`);

  // ⑦ 鸽子按自己的体型系数落地，不是齐头：0.55 倍的猫高
  const bird = readPet('bird');
  const birdShot = recordCtx();
  const birdInput = inputFor(bird);
  composeShare(birdShot.ctx, birdInput);
  const birdPetAt = birdShot.log.findIndex((e) => e.op === 'drawImage' && e.args[0] === birdInput.petImage);
  const birdH = birdShot.log[birdPetAt].args[4];
  assert.ok(Math.abs(birdH - 624 * 0.55) < 0.5, `鸽子的落地高度 ${birdH.toFixed(1)}，应是猫的 0.55 倍`);
  assert.ok(birdH < dh * 0.6, '鸽子跟猫一样高，体型系数没进画幅');

  // ⑧ 文字：前三笔是那三行字——左起 96，基线 1610 / 1672 / 1730；
  //    行程线的四个城名接在后面，基线 1826（版式细节见 SHARE 7）
  const texts = log.filter((e) => e.op === 'fillText');
  assert.ok(texts.length >= 3, `图上至少该有三行字，实际 ${texts.length} 笔`);
  for (const [i, y] of [1610, 1672, 1730].entries()) {
    assert.equal(texts[i].args[1], 96, `第 ${i + 1} 行的左起不是 96`);
    assert.equal(texts[i].args[2], y, `第 ${i + 1} 行的基线不是 ${y}`);
  }
  const stopLabels = texts.slice(3);
  assert.equal(stopLabels.length, 4, '行程线该在文字后面接四个城名');
  for (const t of stopLabels) {
    assert.equal(t.args[2], 1826, `行程线城名的基线是 1826，实际 ${t.args[2]}`);
  }

  // ⑨ 朝向：朝左时横向镜像；背视图不翻（翻了会看到反的项圈扣）
  const flipped = recordCtx();
  composeShare(flipped.ctx, { ...input, facing: -1 });
  const flipAt = flipped.log.findIndex((e) => e.op === 'scale');
  const flipPetAt = flipped.log.findIndex((e) => e.op === 'drawImage' && e.args[0] === input.petImage);
  assert.ok(flipAt > 0 && flipAt < flipPetAt, '朝左时没有先镜像再画');
  assert.deepEqual(flipped.log[flipAt].args, [-1, 1]);

  const back = recordCtx();
  composeShare(back.ctx, { ...inputFor(cat, 'back'), facing: -1 });
  assert.equal(back.log.filter((e) => e.op === 'scale').length, 0, '背视图被翻转了，项圈扣会反');

  // ⑩ 姿态只改画幅，不改影子：猫坐下画出来更高，影子仍是地面高度算出来的那个
  const sit = recordCtx();
  composeShare(sit.ctx, inputFor(cat, 'sit'));
  const sitPetAt = sit.log.findIndex((e) => e.op === 'drawImage' && e.args[0] === PET_IMAGE);
  const sitH = sit.log[sitPetAt].args[4];
  const sitShadow = sit.log.find((e) => e.op === 'ellipse').args;
  assert.ok(
    Math.abs(sitH - 663.8) < 0.5,
    `猫坐下的画幅 ${sitH.toFixed(1)}，应是 663.8（姿态比例 0.916 进了画幅）`,
  );
  assert.ok(sitH > dh + 1, '坐姿画出来没有比站姿高，姿态比例没进画幅');
  assert.ok(Math.abs(sitShadow[2] - shadow[2]) < 1e-6, '猫坐下影子就变大了：影子不该跟姿态走');
});

test('SHARE 4 缺场景图、缺宠物图或缺行程线直接抛：一笔都不许先画', () => {
  const cat = readPet('cat');

  const noScene = recordCtx();
  assert.throws(
    () => composeShare(noScene.ctx, { ...inputFor(cat), sceneImage: null }),
    /场景图/,
    '缺场景图该抛，且消息点名缺的是场景图',
  );
  assert.equal(noScene.log.length, 0, '抛之前先画了东西——半张图比一次报错坏得多');

  const noPet = recordCtx();
  const noPetInput = inputFor(cat);
  delete noPetInput.petImage;
  assert.throws(
    () => composeShare(noPet.ctx, noPetInput),
    /宠物图/,
    '缺宠物图该抛，且消息点名缺的是宠物图',
  );
  assert.equal(noPet.log.length, 0, '抛之前先画了东西——半张图比一次报错坏得多');

  // 新加的必填项：少给 stops 也抛、点名缺行程线——版式把四个横坐标钉死了，没有它画不出来
  const noStops = recordCtx();
  const noStopsInput = inputFor(cat);
  delete noStopsInput.stops;
  assert.throws(
    () => composeShare(noStops.ctx, noStopsInput),
    /行程线/,
    '缺行程线该抛，且消息点名缺的是行程线',
  );
  assert.equal(noStops.log.length, 0, '抛之前先画了东西——半张图比一次报错坏得多');

  // 长度不对同样抛：只判「有没有传」的话，两站时不会越界、也不报错，
  // 只是画出两个点、后两站缺席，线却是整宽的——这种半张行程线比一次报错坏得多
  const twoStops = recordCtx();
  assert.throws(
    () => composeShare(twoStops.ctx, { ...inputFor(cat), stops: stopsOf([], 'jingxiang').slice(2) }),
    /行程线/,
    '只给两站该抛，且消息点名缺的是行程线',
  );
  assert.equal(twoStops.log.length, 0, '抛之前先画了东西——半张图比一次报错坏得多');
});

test('SHARE 5 图上文字带名字、城名与心情读数；换一只、换座城跟着换', () => {
  const cat = readPet('cat');
  const shot = recordCtx();
  composeShare(shot.ctx, { ...inputFor(cat), name: '团子', cityName: '井巷', mood: 82 });
  const texts = textsOf(shot.log);

  assert.ok(texts.includes('团子'), `图上没写名字：${texts.join(' | ')}`);
  assert.ok(
    texts.some((t) => t.includes('井巷') && t.includes('82')),
    `城名与心情读数没画上去：${texts.join(' | ')}`,
  );
  assert.ok(
    texts.some((t) => t.includes('井巷') && t.includes('风刚好')),
    '心情 82 该说 ≥80 那一句',
  );

  // 换一只、换座城、心情掉下来：名字、城名、句子都跟着换
  const swapped = recordCtx();
  composeShare(swapped.ctx, {
    ...inputFor(cat),
    name: '阿鸽',
    cityName: '环线',
    mood: 40,
    stops: stopsOf(['jingxiang', 'huanxian'], 'huanxian'),
  });
  const texts2 = textsOf(swapped.log);
  assert.ok(texts2.includes('阿鸽'), `图上还是上一只的名字：${texts2.join(' | ')}`);
  assert.ok(
    texts2.some((t) => t.includes('环线') && t.includes('40')),
    `城名与心情读数没跟着换：${texts2.join(' | ')}`,
  );
  assert.ok(texts2.some((t) => t.includes('有点闷')), '心情 40 该说 <50 那一句');
  // 换了城，要改的是「城与心情」那行与那句心情话：行程线上的井巷本来就是去过的一站，
  // 还在图上——写死「整张图不许出现井巷」会把这个功能判成 bug
  const cityLine = swapped.log
    .filter((e) => e.op === 'fillText' && e.args[2] === 1672)
    .map((e) => String(e.args[0]));
  const sentence = swapped.log
    .filter((e) => e.op === 'fillText' && e.args[2] === 1730)
    .map((e) => String(e.args[0]));
  assert.ok(
    !cityLine.some((t) => t.includes('井巷')) && !sentence.some((t) => t.includes('井巷')),
    `换了城，「城与心情」或心情话里还留着井巷：${texts2.join(' | ')}`,
  );
  assert.ok(
    cityLine.some((t) => t.includes('环线')),
    `换了城，「城与心情」那行还是上一座：${cityLine.join(' | ')}`,
  );
});

test('SHARE 6 行程线三态：去过的实心、没去过的空心压暗、当前那座最大最亮', () => {
  const cat = readPet('cat');

  /**
   * 把画出来的四个点读成读数：实心还是空心看紧跟 arc 的那笔 fill / stroke，
   * 颜色读那一笔之前最后一次设的样式。
   */
  const dotsOf = (shot) => {
    const out = [];
    shot.log.forEach((e, i) => {
      if (e.op !== 'arc') return;
      const paint = shot.log.slice(i + 1).find((p) => p.op === 'fill' || p.op === 'stroke');
      const colorKey = paint.op === 'fill' ? 'fillStyle' : 'strokeStyle';
      out.push({
        x: e.args[0],
        y: e.args[1],
        r: e.args[2],
        filled: paint.op === 'fill',
        color: styleAt(shot.styles, i, colorKey),
        lineWidth: styleAt(shot.styles, i, 'lineWidth'),
      });
    });
    return out;
  };

  // 出发前：只在井巷，行程线上只有它亮着
  const before = recordCtx();
  composeShare(before.ctx, { ...inputFor(cat), stops: stopsOf(['jingxiang'], 'jingxiang') });
  // 换过城之后再去存图：去过井巷与梯坎，当前在梯坎
  const after = recordCtx();
  composeShare(after.ctx, { ...inputFor(cat), stops: stopsOf(['jingxiang', 'tikan'], 'tikan') });

  const b = dotsOf(before);
  const a = dotsOf(after);
  assert.equal(b.length, 4, '行程线该有四个点');
  assert.equal(a.length, 4);
  assert.equal(b.filter((d) => d.filled).length, 1, '还没换城时只该亮一站');
  assert.deepEqual(a.map((d) => d.filled), [true, true, false, false], '换过城之后行程线没多亮一站');

  // 三态各自落成什么画法：去过实心 #e8eef6、没去过空心描边 2px #7c8b9c、当前半径更大且 #f4f8fc
  assert.equal(a[0].filled, true, '去过的那座该画成实心');
  assert.equal(a[0].r, 7);
  assert.equal(a[0].color, '#e8eef6');
  assert.equal(a[1].filled, true, '当前那座也该是实心');
  assert.equal(a[1].r, 9, '当前那座该比别的大：9 对 7');
  assert.equal(a[1].color, '#f4f8fc', '当前那座该最亮');
  assert.equal(a[2].filled, false, '没去过的画成了实心，看不出走没走过');
  assert.equal(a[2].r, 7);
  assert.equal(a[2].color, '#7c8b9c', '没去过的那座该压暗');
  assert.equal(a[2].lineWidth, 2, '没去过的是一个 2 像素描边的空心点');
  assert.equal(a[3].filled, false);
  assert.equal(a[0].x, 156);
  assert.equal(a[3].x, 924);
});

test('SHARE 7 行程线版式：三行文字下面一排四站，等距居中，底边留得下', () => {
  const cat = readPet('cat');
  const shot = recordCtx();
  composeShare(shot.ctx, { ...inputFor(cat), stops: stopsOf([], 'jingxiang') });
  const { log, styles } = shot;

  const dots = log.filter((e) => e.op === 'arc');
  const labels = log.filter((e) => e.op === 'fillText' && e.args[2] === 1826);
  assert.equal(dots.length, 4, '行程线该有四个点');
  assert.equal(labels.length, 4, '图底该有一排四个城名');
  assert.deepEqual(
    labels.map((e) => String(e.args[0])),
    ['井巷', '梯坎', '河埠', '环线'],
    '四个城名该按注册顺序排',
  );

  // 在三行文字下面：最后一句话在 1730，点与城名都排在它下面
  for (const d of dots) {
    assert.ok(d.args[1] > 1730, `行程线的点画到了 y=${d.args[1]}，压在文字上`);
    assert.equal(d.args[1], 1786, `点与连线的 y 该是 1786，实际 ${d.args[1]}`);
  }
  for (const l of labels) {
    assert.ok(l.args[2] > 1730, `城名画到了 y=${l.args[2]}，压在文字上`);
  }

  // 横坐标等距：156 / 412 / 668 / 924，间距一律 256
  const xs = dots.map((e) => e.args[0]);
  assert.deepEqual(xs, [156, 412, 668, 924]);
  const gaps = xs.slice(1).map((x, i) => x - xs[i]);
  assert.deepEqual(gaps, [256, 256, 256], `四站不等距：${gaps.join(' / ')}`);

  // 城名居中于点上：靠 textAlign=center 定位，x 就是点的横坐标
  for (const [i, l] of labels.entries()) {
    assert.equal(l.args[1], xs[i], `第 ${i + 1} 个城名不在点正上方`);
    assert.equal(styleAt(styles, log.indexOf(l), 'textAlign'), 'center', `第 ${i + 1} 个城名没有居中`);
  }

  // 底边留白：基线 1826 加上下伸约 9 像素，距 1920 还有 85，不少于 70
  const bottom = 1920 - (labels[0].args[2] + 9);
  assert.ok(bottom >= 70, `底边只剩 ${bottom} 像素，最后一个城名快被裁掉了`);
  // 最后一个城名整字都在画幅里：字体 34px，半宽也按 34 算（城名都是两字）
  assert.ok(xs[3] + 34 <= 1080, `最右的城名右沿 ${xs[3] + 34} 越出画幅`);
  assert.ok(xs[0] - 34 >= 0, `最左的城名左沿 ${xs[0] - 34} 出了画幅`);
  assert.ok(labels[0].args[2] + 34 <= 1920, '城名基线下伸被画幅裁掉');
});
