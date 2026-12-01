import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync } from 'node:fs';
import {
  PETS, PET_POSES, DEFAULT_PET, SIZE_MIN, SIZE_MAX,
  petOf, petCardOf, loadPetTable, assertPetPoses,
} from '../../src/pets/index.js';
import { Game, BASE_HEIGHT, ARRIVE_DIST, edgeMarginOf } from '../../src/game/game.js';
import {
  emptyProfile, normalizeProfile, readSave, writeSave, adoptProfile,
} from '../../src/game/save.js';
import { CITIES } from '../../src/scene/cities/index.js';
import { assertStations } from '../../src/game/transit.js';
import { SCENE, groundOf } from '../../src/scene/scenes.js';

const ROOT = new URL('../../', import.meta.url);
const assetUrl = (path) => new URL(path, ROOT);

// 用例的读盘替身：与 main.js 传给 loadPetTable / assertPetPoses 的探针同一个签名
// （一个返回 JSON，一个异步返回 true/false）。真盘才是这三条用例的被测对象，
// 闸报错时点名的也是真盘上的路径。
const readJson = (url) => JSON.parse(fs.readFileSync(assetUrl(url), 'utf8'));
const exists = async (path) => existsSync(assetUrl(path));

const loadTable = () => loadPetTable(readJson);
const petDataOf = (id) => readJson(`${petOf(id).dir}pet.json`);

// 只当数据用的宠物：不画真图，draw 只把「这一帧按多大画」记下来
function newPet(data) {
  return {
    data,
    images: {},
    x: NaN,
    y: NaN,
    pose: 'base',
    facing: 1,
    bobY: 0,
    drawnScales: [],
    get refPose() {
      return this.data.poses[this.data.reference || 'base'];
    },
    draw(ctx, baseScale) {
      this.drawnScales.push(baseScale);
    },
  };
}

function newGame(data) {
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet: newPet(data) });
}

function run(g, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) g.update(1 / 60);
}

/** 画布替身：记下每个 ellipse 的参数与画它时的不透明度，其余方法一律空转 */
function stubCtx() {
  const ellipses = [];
  const noop = () => {};
  const state = { globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get(t, k) {
      if (k === 'ellipse') return (...args) => ellipses.push({ args, alpha: t.globalAlpha });
      if (k === 'measureText') return (s) => ({ width: String(s).length * 10 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') {
        return () => ({ addColorStop: noop });
      }
      if (k in t) return t[k];
      return noop;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
  return { ctx, ellipses };
}

/** 跑一帧真 draw()：拿到「宠物按多大画」与「影子椭圆的两个半径」 */
function drawnOnce(data) {
  const { ctx, ellipses } = stubCtx();
  const pet = newPet(data);
  const g = new Game({ ctx, W: SCENE.w, H: SCENE.h, pet });
  g.draw();
  // 影子是这一帧里唯一用 0.22 画在地上的椭圆（车站 0.26、麻雀更淡、光环不设透明度）：
  // 按透明度认它，再拿脚底锚点兜一层。半径口径以后改了也不会静默挑错
  const shadow = ellipses.find((e) => e.alpha === 0.22 && e.args[0] === pet.x && e.args[1] === pet.y);
  return { pet, baseScale: pet.drawnScales.at(-1), shadow };
}

/** 走动时律动幅度的实测最大值 */
function maxBob(data, seconds = 1.2) {
  const pet = newPet(data);
  const g = new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet });
  g.pointerDown(700, 1390);
  let max = 0;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    g.update(1 / 60);
    max = Math.max(max, Math.abs(pet.bobY));
  }
  return max;
}

test('PET 4-1 注册表与三份 pet.json：五姿态图都在盘、名字两处一致、size 与 reference 合规', async () => {
  const table = await loadTable();
  assert.equal(table.length, PETS.length, '注册表里几只，就该读到几份 pet.json');
  assert.equal(table[0].id, DEFAULT_PET.id, '注册表第一只是默认宠物');

  for (const entry of table) {
    for (const key of PET_POSES) {
      const pose = entry.json.poses?.[key];
      assert.ok(pose, `${entry.id} 的 pet.json 缺 ${key} 姿态`);
      assert.ok(
        existsSync(assetUrl(`${entry.dir}${pose.file}`)),
        `${entry.id} 的 ${key} 姿态图不在盘：${entry.dir}${pose.file}`,
      );
    }
    assert.equal(entry.json.name, entry.name, `${entry.id} 的注册表名字与 pet.json 的名字不一致`);
  }

  // 真盘上闸放行
  await assertPetPoses(table, exists);

  // 闸真会拦：探针对鸽子的 sit 说不在，消息点名宠物 + 姿态 + 路径
  await assert.rejects(
    () => assertPetPoses(table, async (path) => (path !== 'assets/pets/bird/sit.png' && existsSync(assetUrl(path)))),
    (err) => {
      assert.match(err.message, /bird/, '要点名是哪只宠物');
      assert.match(err.message, /sit/, '要点名是哪个姿态');
      assert.match(err.message, /assets\/pets\/bird\/sit\.png/, '要给出路径');
      return true;
    },
  );

  // 名字两处漂了也拦：卡片上是它，进游戏是另一个，玩家会以为选错了
  const drifted = table.map((e) => (e.id === 'dog' ? { ...e, name: '柴犬' } : e));
  await assert.rejects(() => assertPetPoses(drifted, exists), /柴犬/);

  // pet.json 整个读成 null 也要点名到文件和这一只：?. 只保护键、不保护底
  await assert.rejects(
    () => assertPetPoses([{ ...table[0], json: null }], exists),
    /「橘白猫」\(#cat\) 的 assets\/pets\/cat\/pet\.json 不是一个对象/,
  );

  // 启动第 2 步的站点闸对三只各跑一次：站点是场景数据，与玩家养哪只无关。
  // 逐只跑才不会出现「猫走得到、狗走不到」的站点
  for (const entry of table) {
    assert.doesNotThrow(
      () => assertStations(CITIES, edgeMarginOf(entry.json)),
      `${entry.id} 走不到某座城的站点`,
    );
  }
});

test('PET 4-2 体型系数：画多大、命中框、影子、律动、余量都按 size 同比；缺了或越界直接抛', async () => {
  const table = await loadTable();
  // 闸先跑：size 缺失/越界在这里抛，不按 1 兜底
  await assertPetPoses(table, exists);

  const cat = petDataOf('cat');
  const dog = petDataOf('dog');
  const bird = petDataOf('bird');
  const all = [['cat', cat], ['dog', dog], ['bird', bird]];

  for (const [id, data] of all) {
    assert.ok(
      data.size >= SIZE_MIN && data.size <= SIZE_MAX,
      `${id} 的 size=${data.size} 不在 ${SIZE_MIN}–${SIZE_MAX}`,
    );

    // ① 画多大：同一套比例尺下 base 姿态的显示高度 = BASE_HEIGHT × size
    const { baseScale, shadow } = drawnOnce(data);
    const ref = data.poses[data.reference || 'base'];
    assert.ok(
      Math.abs(baseScale - (BASE_HEIGHT / ref.h) * data.size) < 1e-9,
      `${id} 画的时候按 ${baseScale} 倍，应 ${(BASE_HEIGHT / ref.h) * data.size}`,
    );

    // ② 命中框（drawnBox）与画多大同一把尺：base 姿态的显示高度就是 BASE_HEIGHT × size
    const g = newGame(data);
    assert.ok(
      Math.abs(g.drawnBox('base').h - BASE_HEIGHT * data.size) < 1e-9,
      `${id} base 显示高度 ${g.drawnBox('base').h}，应 ${BASE_HEIGHT * data.size}`,
    );

    // ③ 影子同比：不然鸽子底下拖一个猫的影子
    assert.ok(shadow, `${id} 没画出影子`);
    const [, , rx, ry] = shadow.args;
    assert.ok(
      Math.abs(rx - BASE_HEIGHT * 0.24 * data.size) < 1e-9,
      `${id} 影子横半径 ${rx}，应 ${BASE_HEIGHT * 0.24 * data.size}`,
    );
    assert.ok(
      Math.abs(ry - BASE_HEIGHT * 0.07 * data.size) < 1e-9,
      `${id} 影子纵半径 ${ry}，应 ${BASE_HEIGHT * 0.07 * data.size}`,
    );

    // ④ 律动同比：幅度是 6 × size
    const bob = maxBob(data);
    assert.ok(
      Math.abs(bob - 6 * data.size) < 6 * data.size * 0.01,
      `${id} 律动幅度实测 ${bob.toFixed(2)}，应 6 × ${data.size} = ${6 * data.size}`,
    );

    // ⑤ 余量同比：widestHalfOf 里乘了 size，edgeMargin 不再乘第二遍
    assert.ok(
      Math.abs(g.edgeMargin() - edgeMarginOf(data)) < 1e-9,
      `${id} Game.edgeMargin 与 edgeMarginOf 不是同一份算术`,
    );
  }

  // 三只实测余量（设计给的数）：猫最严、鸽子最松
  assert.ok(Math.abs(edgeMarginOf(cat) - 214.6) < 0.1, `猫余量 ${edgeMarginOf(cat)}`);
  assert.ok(Math.abs(edgeMarginOf(dog) - 202.4) < 0.1, `柯基余量 ${edgeMarginOf(dog)}`);
  assert.ok(Math.abs(edgeMarginOf(bird) - 109.1) < 0.1, `鸽子余量 ${edgeMarginOf(bird)}`);

  // 鸽子明显比猫矮，不是齐头
  const birdH = newGame(bird).drawnBox('base').h;
  const catH = newGame(cat).drawnBox('base').h;
  assert.ok(birdH < catH * 0.6, `鸽子 ${birdH.toFixed(0)} 高、猫 ${catH.toFixed(0)} 高，没有拉开`);

  // size 缺失：闸直接抛、点名是哪只。不许出现「静默按 1 通过」——
  // 下面这条同时钉住「算式里也没有 ?? 1 兜底」：缺了算出来是 NaN，不是猫的余量
  const birdNoSize = { ...bird };
  delete birdNoSize.size;
  const noSizeTable = table.map((e) => (e.id === 'bird' ? { ...e, json: birdNoSize } : e));
  await assert.rejects(
    () => assertPetPoses(noSizeTable, exists),
    (err) => {
      assert.match(err.message, /bird/, '要点名是哪只宠物');
      assert.match(err.message, /size/, '要点名缺的是 size');
      return true;
    },
  );
  assert.ok(
    Number.isNaN(edgeMarginOf(birdNoSize)),
    'size 缺失时余量应算不出来（NaN），算出一个像猫的数就说明有人按 1 兜底了',
  );

  // size 越界：量错或写错都得停在闸上
  const tooBig = table.map((e) => (e.id === 'bird' ? { ...e, json: { ...bird, size: 2.4 } } : e));
  await assert.rejects(() => assertPetPoses(tooBig, exists), /bird[\s\S]*2\.4/);
});

test('PET 4-3 领养卡的预览与标题跟着选中的那只变', () => {
  // 三只各有一张自己的大图、自己的名字；名字重了卡片上就分不清
  assert.equal(new Set(PETS.map((p) => p.name)).size, PETS.length, '宠物名重了，卡片上分不清');

  const cards = new Map(PETS.map((p) => [p.id, petCardOf(p)]));
  for (const pet of PETS) {
    const card = cards.get(pet.id);
    assert.ok(existsSync(assetUrl(card.src)), `${pet.id} 的大图 ${card.src} 不在盘`);
    assert.ok(card.title.includes(pet.name), `标题没写这只的名字：${card.title}`);
    assert.ok(card.alt.includes(pet.name), `alt 没写这只的名字：${card.alt}`);
  }

  // 选了鸽子，标题写的就是鸽子，不是猫
  const bird = cards.get('bird');
  assert.equal(bird.title, '有只胖鸽子在街上等你');
  assert.ok(!bird.title.includes('猫'), '选了鸽子，标题还写着猫');
  assert.notEqual(bird.src, cards.get(DEFAULT_PET.id).src, '三只共用一张大图');

  // 卡上的 DOM：一行三张缩略图、一张会换的大图
  const html = fs.readFileSync(assetUrl('index.html'), 'utf8');
  assert.match(html, /id="pet-row"/, '卡上没有选宠物那一行');
  assert.match(html, /id="pet-preview"/, '卡上没有那只会换的大图');
  assert.match(html, /#pet-row\s*\{[^}]*repeat\(3,\s*1fr\)/, '#pet-row 该是三列');
  // 大图的初始文案就是默认宠物那只：换成别的时不改它就成了一句错话
  const first = petCardOf(DEFAULT_PET);
  assert.ok(html.includes(`alt="${first.alt}"`), `大图初始 alt 应是「${first.alt}」`);
  assert.ok(html.includes(first.title), `标题初始应是「${first.title}」`);
});

test('PET 4-4 选中的宠物 id 写进档案、读回来还是它、刷新还在；不认识的 id 落默认', () => {
  const mem = new Map();
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, v); },
    removeItem: (k) => { mem.delete(k); },
  };

  // 卡片上点的那一步：写进档案的必须是 id，不是显示名（写「胖鸽子」刷新时认不出来）
  const fresh = adoptProfile(emptyProfile(), {
    name: '阿鸽', cityId: 'jingxiang', petId: 'bird', now: '2026-12-01T00:00:00.000Z',
  });
  assert.equal(fresh.pet, 'bird', '领养时写进档案的应是选中那只的 id');
  assert.equal(fresh.city, 'jingxiang', '城照样记下');
  assert.equal(emptyProfile().pet, null, '档案是整份替换的，不是就地改');

  // 落盘再读回来：刷新之后还是鸽子，不会变回猫
  assert.deepEqual(writeSave(fresh, store), { ok: true });
  const back = readSave(store);
  assert.equal(back.kind, 'ok', '领养后写进去的存档读不回来');
  assert.equal(back.profile.pet, 'bird', '存档往返把宠物弄丢了');
  assert.equal(petOf(back.profile.pet).id, 'bird', '刷新时按这个值取宠物，要取回鸽子');
  assert.equal(petOf(back.profile.pet).name, '胖鸽子');
  assert.equal(petOf('bird').dir, 'assets/pets/bird/', '按 id 取到的目录要能直接拼素材路径');

  // 不认识的 id（宠物改名、数据写错）：落默认宠物，不抛、不判坏档
  assert.equal(petOf('dragon').id, DEFAULT_PET.id);
  assert.equal(petOf(null).id, DEFAULT_PET.id);
  assert.equal(petOf(undefined).id, DEFAULT_PET.id);
  assert.equal(petOf('').id, DEFAULT_PET.id);
});

test('PET 4-5 老存档没有 pet 字段：不判坏档、是猫；pet 类型不对仍判坏档', () => {
  // 上一版存档：有名字、到访次数、城，就是没有 pet
  const oldSave = {
    v: 1,
    name: '团子',
    adoptedAt: '2026-11-20T10:00:00.000Z',
    visits: { 'mouth:wall': 3, 'mid:door': 1 },
    mood: 72,
    walked: 1234,
    picked: ['feather'],
    city: 'jingxiang',
  };

  const kept = normalizeProfile(oldSave);
  assert.ok(kept, '老存档不该因为多了 pet 这道校验被判坏档');
  assert.equal(kept.pet, null, '没记过的宠物存成 null');
  assert.equal(petOf(kept.pet).id, 'cat', '老档打开是猫');
  assert.equal(kept.name, '团子');
  assert.equal(kept.visits['mouth:wall'], 3, '到访次数原样留着，猫的进度还在原位');
  assert.equal(kept.city, 'jingxiang');

  // 写了就得是字符串：类型不对仍算坏档——宽容的是「缺」，不是「写错」
  assert.equal(normalizeProfile({ ...oldSave, pet: 5 }), null);
  assert.equal(normalizeProfile({ ...oldSave, pet: {} }), null);
  assert.equal(normalizeProfile({ ...oldSave, pet: ['bird'] }), null);
  assert.equal(normalizeProfile({ ...oldSave, pet: 'bird' }).pet, 'bird');
  assert.equal(emptyProfile().pet, null);
});

test('PET 4-6 每只宠物用自己的余量：鸽子比猫多站近 105 像素，身子仍出不了地面带', () => {
  const cat = newGame(petDataOf('cat'));
  const bird = newGame(petDataOf('bird'));
  const ground = groundOf(cat.scene);

  // 最宽姿态的半个身宽都不超出自己的余量（贴边时不被画布裁掉）
  for (const [id, data] of [['cat', petDataOf('cat')], ['dog', petDataOf('dog')], ['bird', petDataOf('bird')]]) {
    const g = newGame(data);
    const widest = Math.max(...PET_POSES.map((k) => g.drawnBox(k).w / 2));
    assert.ok(
      widest <= g.edgeMargin() + 1e-9,
      `${id} 最宽姿态半宽 ${widest.toFixed(1)} 超出余量 ${g.edgeMargin().toFixed(1)}`,
    );
  }

  // 两个都点右边缘：各停在自己那只的可站边界上，不是三只共用最严的那个
  cat.pointerDown(1000, 1500);
  bird.pointerDown(1000, 1500);
  run(cat, 4);
  run(bird, 4);

  const catLimit = ground.x1 - cat.edgeMargin();
  const birdLimit = ground.x1 - bird.edgeMargin();
  assert.ok(Math.abs(cat.pet.x - catLimit) <= ARRIVE_DIST + 0.01, `猫停在 ${cat.pet.x}，应 ${catLimit}`);
  assert.ok(Math.abs(bird.pet.x - birdLimit) <= ARRIVE_DIST + 0.01, `鸽子停在 ${bird.pet.x}，应 ${birdLimit}`);
  assert.ok(
    cat.edgeMargin() - bird.edgeMargin() > 100,
    `鸽子余量 ${bird.edgeMargin().toFixed(1)}、猫 ${cat.edgeMargin().toFixed(1)}，没差出近 105 像素`,
  );
  assert.ok(bird.pet.x > cat.pet.x + 100, '鸽子没能比猫更靠近右缘站住');

  // 贴边时身子仍在地面带里：各自按自己的余量夹的
  for (const g of [cat, bird]) {
    assert.ok(g.pet.x + g.edgeMargin() <= ground.x1 + 1e-9, `x=${g.pet.x} 贴边时身子出界`);
    assert.ok(g.pet.y >= ground.y0 - 1 && g.pet.y <= ground.y1 + 1, `y=${g.pet.y} 出了地面带`);
  }
});
