import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, EGG_TEXT } from '../../src/game/game.js';
import { PICK_RADIUS } from '../../src/game/pickups.js';
import { SPARROW_SCARE } from '../../src/game/sparrows.js';
import {
  SCENE, WALK_AREA, clampToWalkArea, SPOTS, PICKUPS, SPARROW_PERCHES,
} from '../../src/scene/street.js';
import {
  readSave, emptyProfile, normalizeProfile, SAVE_KEY,
} from '../../src/game/save.js';

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

/** rnd 恒为 0：天气自动换天的时长取最短，抽签也取第一个，用例才确定性 */
const rnd0 = () => 0;

function newGame({ x = 540, y = 1180, picked = [], rnd = rnd0 } = {}) {
  const pet = {
    data: petData,
    images: {},
    x,
    y,
    pose: 'base',
    facing: 1,
    bobY: 0,
    get refPose() {
      return this.data.poses[this.data.reference || 'base'];
    },
  };
  const profile = { ...emptyProfile(), name: '阿团', picked: [...picked] };
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet, profile, rnd });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

/**
 * 一帧一帧推进，直到条件成立。用例不假设「走多久能到」——那是速度参数的事，
 * 写死帧数就会在调参时翻红，而失败信息又指向功能。
 */
function waitFor(game, pred, maxSeconds) {
  const frames = Math.round(maxSeconds * 60);
  for (let i = 0; i < frames; i++) {
    if (pred()) return true;
    game.update(1 / 60);
  }
  return pred();
}

/** 一路按 T 切到指定天气（固定顺序：晴 → 阴 → 雨 → 雪） */
function cycleTo(game, kind) {
  for (let i = 0; i < 4; i++) {
    if (game.weather.kind === kind) return;
    game.cycleWeather();
  }
  throw new Error(`切不到 ${kind}`);
}

const eave = SPOTS.find((s) => s.id === 'eave');

test('PET 3-1 按 T 键，天气按固定顺序晴→阴→雨→雪→晴', () => {
  const g = newGame();
  assert.equal(g.weather.kind, 'sunny', '前置：开局是晴天');

  const seen = [];
  for (let i = 0; i < 4; i++) {
    g.handleKey('t');
    seen.push(g.weather.kind);
  }
  assert.deepEqual(seen, ['overcast', 'rain', 'snow', 'sunny'], 'T 键走固定顺序，不走随机');
});

test('PET 3-2 到时间会自己变天，且不会抽到当前这一种', () => {
  const g = newGame();
  assert.equal(g.weather.kind, 'sunny');

  // rnd 恒 0 ⇒ 每次的持续时长都取最短 150 秒，抽签取列表里第一个别的天气
  run(g, 140);
  assert.equal(g.weather.kind, 'sunny', '还没到时候，不该变');

  run(g, 12);
  assert.equal(g.weather.kind, 'overcast', `到时该换成晴天以外的天气，实测 ${g.weather.kind}`);

  run(g, 151);
  assert.equal(g.weather.kind, 'sunny', '再过一轮又换回来，说明会一直轮着变');
});

test('PET 3-3 下雨时猫自己走到屋檐下避雨', () => {
  const g = newGame();
  cycleTo(g, 'rain');

  run(g, 3);
  const d = Math.hypot(g.pet.x - eave.x, g.pet.y - eave.y);
  assert.ok(d <= eave.radius, `应当躲进屋檐范围，实测还差 ${d.toFixed(0)} 像素`);
  assert.equal(g.target, null, '走到了就该停下');
  assert.ok(g._shelterDone, '这一场雨已经避过，不该反复往回跑');
});

test('PET 3-4 下雨时玩家一点，控制权立刻抢回', () => {
  const g = newGame();
  cycleTo(g, 'rain');

  g.pointerDown(760, 1700);
  const aim = { ...g.target };
  run(g, 3);

  const nearAim = Math.hypot(g.pet.x - aim.x, g.pet.y - aim.y);
  const nearEave = Math.hypot(g.pet.x - eave.x, g.pet.y - eave.y);
  assert.ok(nearAim <= 12, `应当走到玩家点的位置，实测偏 ${nearAim.toFixed(0)}`);
  assert.ok(nearEave > eave.radius, '不该被自动避雨拽回屋檐');
  assert.equal(g.target, null, '到达后停下');
});

test('PET 3-5 雪天走动留下爪印，8 秒后消失', () => {
  const g = newGame();
  cycleTo(g, 'snow');
  assert.equal(g.weather.kind, 'snow');

  g.pointerDown(760, 1700);
  run(g, 2);
  assert.ok(g._prints.length > 0, '雪地里走过应当留下爪印');

  run(g, 9);
  assert.equal(g._prints.length, 0, '爪印该在 8 秒内淡出干净');
});

test('PET 3-6 猫走近麻雀，麻雀飞走，过几秒落回原处', () => {
  const g = newGame();
  const road = g.sparrows.find((s) => s.id === 'road');

  run(g, 0.2);
  assert.equal(road.state, 'perch', '开局离得远，麻雀该好好停着');

  g.pointerDown(road.x, road.y);
  // 按状态推进，不等固定时长：进 150 像素内那一帧就起飞，走多久是速度参数的事
  assert.ok(waitFor(g, () => road.state === 'fly', 3), '走到近处后应当起飞');

  run(g, 0.5);
  assert.equal(road.state, 'fly', '起飞后 0.5 秒还在飞（离场在 0.7 秒）');

  run(g, 0.4);
  assert.equal(road.state, 'gone', '起飞 0.9 秒后已经离场');

  run(g, 4);
  assert.equal(road.state, 'gone', '猫还站在旁边，麻雀不该落在猫头上');

  g.pointerDown(300, 1700); // 走开
  assert.ok(waitFor(g, () => road.state === 'perch', 8), '猫走开之后落回原处');
});

test('PET 3-7 走过小物件就叼起来，计数增加', () => {
  const g = newGame();
  const feather = g.pickups.find((p) => p.id === 'feather');

  g.pointerDown(feather.x, feather.y);
  run(g, 1.5);

  assert.ok(feather.taken, '走到跟前应当叼起来');
  assert.deepEqual(g.profile.picked, ['feather'], '存档里记下捡到的 id');
});

test('PET 3-8 捡过的物件不再出现，重走一遍不重复计数', () => {
  const g = newGame({ picked: ['feather'] });
  const feather = g.pickups.find((p) => p.id === 'feather');
  assert.ok(feather.taken, '存档里有的，开局就该是已捡');

  g.pointerDown(feather.x, feather.y);
  run(g, 2);

  assert.equal(g.profile.picked.length, 1, '不该重复计数');
  assert.deepEqual(g.profile.picked, ['feather']);
});

test('PET 3-9 集齐八件触发一次彩蛋', () => {
  const all = PICKUPS.map((p) => p.id);
  const g = newGame({ picked: all.slice(0, all.length - 1) });
  const bell = g.pickups.find((p) => p.id === all[all.length - 1]);

  assert.equal(g._eggUntil, 0, '前置：还没集齐');

  g.pointerDown(bell.x, bell.y);
  // 走到捡起为止（最多 6 秒），同时盯住气泡：捡到那一帧就弹彩蛋，
  // 之后走到巷口还会再说一句，事后再查就看不着了
  let sawEgg = false;
  const arrived = waitFor(g, () => {
    if (g.bubble && g.bubble.text === EGG_TEXT) sawEgg = true;
    return bell.taken;
  }, 6);
  assert.ok(arrived, '走到铃铛跟前应当叼起来');
  for (let i = 0; i < 6; i += 1) {
    g.update(1 / 60);
    if (g.bubble && g.bubble.text === EGG_TEXT) sawEgg = true;
  }

  assert.equal(g.profile.picked.length, all.length, '八件都到手');
  assert.ok(sawEgg, '该弹出「这条街你走遍了」');
  assert.ok(g._eggUntil > 0, '该起一阵心形');
});

test('PET 3-10 老存档没有 picked 字段，仍能读出来，不判坏档', () => {
  const old = JSON.stringify({
    v: 1, name: '阿团', adoptedAt: '2026-12-01T00:00:00.000Z',
    visits: { noodle: 2 }, mood: 66, walked: 1200,
  });
  const box = { [SAVE_KEY]: old };
  const storage = {
    getItem: (k) => (k in box ? box[k] : null),
    setItem: (k, v) => { box[k] = v; },
    removeItem: (k) => { delete box[k]; },
  };

  const loaded = readSave(storage);
  assert.equal(loaded.kind, 'ok', '老存档是能读的，不是坏档');
  assert.equal(loaded.profile.name, '阿团');
  assert.deepEqual(loaded.profile.picked, [], '缺字段按「都没捡」读');

  // 反过来：字段在但类型不对，仍要判坏档，不能拿它当空数组糊过去
  assert.equal(normalizeProfile({ ...JSON.parse(old), picked: 'feather' }), null);
});

test('PET 3-11 八件物件与三个麻雀点都够得着，开局不惊鸟', () => {
  const g = newGame();

  for (const p of PICKUPS) {
    const c = clampToWalkArea(p.x, p.y, (y) => g.edgeMargin(y));
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    assert.ok(d <= PICK_RADIUS, `${p.id} 够不着：最近只能到 ${d.toFixed(0)} 像素`);
  }

  for (const s of SPARROW_PERCHES) {
    const c = clampToWalkArea(s.x, s.y, (y) => g.edgeMargin(y));
    const d = Math.hypot(c.x - s.x, c.y - s.y);
    assert.ok(d <= SPARROW_SCARE, `${s.id} 这只麻雀够不着，惊不起来`);
    assert.ok(
      Math.hypot(540 - s.x, 1180 - s.y) > SPARROW_SCARE,
      `${s.id} 离出生点太近，一打开页面麻雀就飞了`,
    );
  }

  assert.ok(
    PICKUPS.every((p) => p.y >= WALK_AREA.y0 && p.y <= WALK_AREA.y1),
    '物件的纵向位置都要落在可行走范围内',
  );
});
