import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, MOOD_PER_STEP } from '../../src/game/game.js';
import {
  SCENE, toPx, clampToGround,
} from '../../src/scene/scenes.js';
import { CITIES } from '../../src/scene/cities/index.js';
import {
  readSave,
  writeSave,
  normalizeName,
  normalizeProfile,
  isAdopted,
  emptyProfile,
  adoptProfile,
  pushCity,
  SAVE_KEY,
  BROKEN_KEY,
  DEFAULT_NAME,
} from '../../src/game/save.js';

const SCENES = CITIES[0].scenes;
// 「每个场景」在四座城铺开之后就是十二个。只盯默认城等于把新三座城放养
const ALL_SCENES = CITIES.flatMap((c) => c.scenes);

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

/** 内存版 localStorage：用例不碰真实存储 */
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function newGame({ x = 540, y = 1180, profile = null, onSave = null } = {}) {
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
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet, profile, onSave });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

const WALL_ID = 'mouth:wall';
const wallSpot = SCENES[0].spots.find((s) => s.id === 'wall');
const wall = toPx(wallSpot);

test('SAVE 1-1 没有存档时当作首次：走领养流程，不是坏档', () => {
  const res = readSave(fakeStorage());
  assert.equal(res.kind, 'none');
  assert.equal(isAdopted(res.profile), false, '空档案不该被当成已经领养过');
  assert.equal(res.profile.mood, 50, '初始心情应为 50');
  assert.equal(res.profile.walked, 0);
});

test('SAVE 1-2 写进去再读出来，名字、心情、到达次数都还在', () => {
  const store = fakeStorage();
  const profile = {
    ...emptyProfile(),
    name: '团子',
    adoptedAt: '2026-12-01T00:00:00.000Z',
    visits: { noodle: 2, tree: 1 },
    mood: 73,
    walked: 4321,
  };
  assert.deepEqual(writeSave(profile, store), { ok: true });

  const res = readSave(store);
  assert.equal(res.kind, 'ok');
  assert.deepEqual(res.profile, profile);
  assert.equal(isAdopted(res.profile), true);
});

test('SAVE 1-3 存档损坏时不丢原数据：搬进 broken 键，再从头开始', () => {
  const store = fakeStorage({ [SAVE_KEY]: '{ 这不是 JSON' });
  const res = readSave(store);

  assert.equal(res.kind, 'broken');
  assert.equal(isAdopted(res.profile), false, '坏档要当作没有猫，不能带着半份数据进游戏');
  assert.equal(store.getItem(BROKEN_KEY), '{ 这不是 JSON', '原文必须留下来，还能人工捞回');
  assert.equal(store.getItem(SAVE_KEY), null, '坏档要从主键移走，否则下次还会读坏');
});

test('SAVE 1-4 版本号或字段不对，同样算坏档，不当成可用存档', () => {
  const bad = [
    { v: 99, name: '团子', adoptedAt: null, visits: {}, mood: 50, walked: 0 },
    { v: 1, name: '', adoptedAt: null, visits: {}, mood: 50, walked: 0 },
    { v: 1, name: '团子', adoptedAt: null, visits: { noodle: -1 }, mood: 50, walked: 0 },
    { v: 1, name: '团子', adoptedAt: null, visits: {}, mood: 'high', walked: 0 },
  ];
  for (const raw of bad) {
    assert.equal(normalizeProfile(raw), null, `应判为坏档：${JSON.stringify(raw)}`);
  }
});

test('SAVE 1-5 存不进去时明确说不成功，游戏继续跑而不是崩掉', () => {
  const broken = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); },
    removeItem: () => {},
  };
  const res = writeSave({ ...emptyProfile(), name: '团子' }, broken);
  assert.equal(res.ok, false, '写失败必须如实返回，不能假装存上了');

  const g = newGame({
    profile: { ...emptyProfile(), name: '团子' },
    onSave: () => res,
  });
  g.pointerDown(wall.x, wall.y);
  run(g, 2);
  assert.equal(g.storeOk, false, '游戏要记下「存不住」，好在界面上提示');
  assert.ok(g.bubble, '存不进去也不该影响玩');
});

test('SAVE 1-6 名字规则：留空用默认名，超长截断，首尾空白去掉', () => {
  assert.equal(normalizeName(''), DEFAULT_NAME);
  assert.equal(normalizeName('   '), DEFAULT_NAME);
  assert.equal(normalizeName('  团子  '), '团子');
  assert.equal(normalizeName('一二三四五六七八九十'), '一二三四五六七八', '超过 8 字截断而不是报错');
});

test('SAVE 1-7 心情只涨不跌、封顶 100，走动也能长', () => {
  const g = newGame({ profile: { ...emptyProfile(), name: '团子', mood: 50 } });
  let last = g.mood;
  g.pointerDown(wall.x, wall.y);
  for (let i = 0; i < 60 * 6; i++) {
    g.update(1 / 60);
    assert.ok(g.mood >= last, `心情不该下降：${last} → ${g.mood}`);
    last = g.mood;
  }
  assert.ok(g.mood > 50, `到过兴趣点心情该涨，实测 ${g.mood}`);

  // 走动也能涨：把宠物的走动距离直接推过几段
  const g2 = newGame({ profile: { ...emptyProfile(), name: '团子', mood: 50 } });
  g2._countWalk(MOOD_PER_STEP * 3);
  assert.equal(Math.round(g2.mood), 53, '走够三段就该长 3 点');

  // 封顶：首次到达 +8 不能把 99 推成 107
  const g3 = newGame({ profile: { ...emptyProfile(), name: '团子', mood: 99 } });
  g3.pointerDown(wall.x, wall.y);
  run(g3, 6);
  assert.equal(Math.round(g3.mood), 100, `心情该封顶 100，实测 ${g3.mood}`);
});

test('SAVE 1-8 同一个点再来，说下一句话；说完一轮回到第一句', () => {
  const g = newGame({ profile: { ...emptyProfile(), name: '团子' } });

  g.pointerDown(wall.x, wall.y);
  run(g, 2);
  assert.equal(g.bubble.text, wallSpot.texts[0], '第一次来应说第一句');
  assert.equal(g.spots.find((s) => s.id === WALL_ID).visits, 1);

  g.pointerDown(700, 1700);   // 走开，越过重新武装的距离
  run(g, 3);
  g.pointerDown(wall.x, wall.y);
  run(g, 3);
  assert.equal(g.bubble.text, wallSpot.texts[1], '第二次来应说第二句');

  // 直接把次数推到一轮之后，验证会绕回第一句
  const spot = g.spots.find((s) => s.id === WALL_ID);
  spot.visits = wallSpot.texts.length;
  spot.armed = false;
  g.pointerDown(700, 1700);
  run(g, 3);
  g.pointerDown(wall.x, wall.y);
  run(g, 3);
  assert.equal(g.bubble.text, wallSpot.texts[0], '说完一轮应回到第一句');
});

test('SAVE 1-9 同一场景内的点位互不重叠，且都在宠物走得到的地方', () => {
  const g = newGame();

  for (const sc of ALL_SCENES) {
    assert.ok(sc.spots.length >= 2 && sc.spots.length <= 3, `${sc.name} 的点位数应为 2–3`);

    for (let i = 0; i < sc.spots.length; i++) {
      const a = sc.spots[i];
      const pa = toPx(a);
      const ca = clampToGround(sc, pa.x, pa.y, g.edgeMargin());
      assert.ok(
        Math.hypot(ca.x - pa.x, ca.y - pa.y) <= (a.radius ?? 120),
        `${sc.name}/${a.name} 走不到`,
      );
      assert.ok(Array.isArray(a.texts) && a.texts.length >= 2, `${a.name} 至少要两句话才能轮换`);

      for (let j = i + 1; j < sc.spots.length; j++) {
        const b = sc.spots[j];
        const pb = toPx(b);
        const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
        assert.ok(
          d >= (a.radius ?? 120) + (b.radius ?? 120),
          `${a.name} 与 ${b.name} 相距 ${d.toFixed(0)}，会一次弹两句`,
        );
      }
    }
  }
});

test('SAVE 1-10 存档记下「去过哪几座城」：老档当空、类型不对判坏档、领养写第一座、重复追加不重复', () => {
  // 上一版存档没有 cities 字段：当「没走过任何城」，不判坏档
  const oldSave = {
    v: 1, name: '团子', adoptedAt: null, visits: {}, mood: 50, walked: 0,
  };
  const kept = normalizeProfile(oldSave);
  assert.ok(kept, '老存档不该因为多了 cities 这道校验被判坏档');
  assert.deepEqual(kept.cities, [], '老存档的行程线记录该是空的');
  assert.deepEqual(emptyProfile().cities, [], '新档案的行程线记录该是空数组');

  // 老存档 city 为 null：cities 仍是空数组——不编出一座没去过的城
  assert.equal(kept.city, null);
  assert.deepEqual(kept.cities, []);

  // 带着 cities 的存档原样读回；不认识的城 id 原样留着（删掉就毁掉唯一的还原线索）
  assert.deepEqual(normalizeProfile({ ...oldSave, cities: ['jingxiang', 'tikan'] }).cities, ['jingxiang', 'tikan']);
  assert.deepEqual(normalizeProfile({ ...oldSave, cities: ['atlantis'] }).cities, ['atlantis']);

  // 类型不对判坏档：宽容的是「缺」，不是「写错」
  assert.equal(normalizeProfile({ ...oldSave, cities: 'jingxiang' }), null);
  assert.equal(normalizeProfile({ ...oldSave, cities: ['jingxiang', 5] }), null);

  // 领养：写下的第一座城就是卡片上选的那座，行程线从这一刻起有一座亮着
  const fresh = adoptProfile(emptyProfile(), {
    name: '团子', cityId: 'hebu', petId: 'cat', now: '2026-12-02T00:00:00.000Z',
  });
  assert.deepEqual(fresh.cities, ['hebu']);

  // 换城到站：来回换城不堆重复项
  const profile = { ...emptyProfile(), name: '团子', city: 'jingxiang', cities: ['jingxiang'] };
  pushCity(profile, 'tikan');
  pushCity(profile, 'huanxian');
  pushCity(profile, 'tikan');
  assert.deepEqual(profile.cities, ['jingxiang', 'tikan', 'huanxian'], '重复追加把行程线记脏了');

  // 存进去再读出来，走过哪几座城不会在往返里丢
  const store = fakeStorage();
  assert.deepEqual(writeSave(profile, store), { ok: true });
  assert.deepEqual(readSave(store).profile.cities, ['jingxiang', 'tikan', 'huanxian']);
});
