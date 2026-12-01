import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, EGG_TEXT, SPAWN } from '../../src/game/game.js';
import { PICK_RADIUS } from '../../src/game/pickups.js';
import { SPARROW_SCARE } from '../../src/game/sparrows.js';
import {
  SCENE, clampToGround, toPx,
} from '../../src/scene/scenes.js';
import { CITIES } from '../../src/scene/cities/index.js';
import {
  readSave, emptyProfile, normalizeProfile, SAVE_KEY,
} from '../../src/game/save.js';

const SCENES = CITIES[0].scenes;
// 「每个场景」在四座城铺开之后就是十二个。只盯默认城等于把新三座城放养
const ALL_SCENES = CITIES.flatMap((c) => c.scenes);

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

/** rnd 恒为 0：天气自动换天的时长取最短，抽签也取第一个，用例才确定性 */
const rnd0 = () => 0;

function newGame({ x = 540, y = 1690, picked = [], rnd = rnd0 } = {}) {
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

// 避雨点不是兴趣点，是场景数据里单独一项；没有半径，走到就停
const shelter = toPx(SCENES[0].shelter);

/** 开局这张图里的一件拾取物：位置离出生点够远，也不会跟猫的身体重叠 */
const CAP_ID = 'mouth:bottlecap';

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
  const d = Math.hypot(g.pet.x - shelter.x, g.pet.y - shelter.y);
  assert.ok(d <= 8, `应该躲到避雨点，实测还差 ${d.toFixed(0)} 像素`);
  assert.equal(g.target, null, '走到了就该停下');
  assert.ok(g._shelterDone, '这一场雨已经避过，不该反复往回跑');

  // 雨没停就一直待着：没人管超过时限也不能自己走开，不然避雨只剩五秒钟
  run(g, 6);
  const d2 = Math.hypot(g.pet.x - shelter.x, g.pet.y - shelter.y);
  assert.ok(d2 <= 8, `雨停之前不该离开避雨点，实测偏 ${d2.toFixed(0)} 像素`);
});

test('PET 3-4 下雨时玩家一点，控制权立刻抢回', () => {
  const g = newGame();
  cycleTo(g, 'rain');

  g.pointerDown(760, 1700);
  const aim = { ...g.target };
  run(g, 3);

  const nearAim = Math.hypot(g.pet.x - aim.x, g.pet.y - aim.y);
  const nearShelter = Math.hypot(g.pet.x - shelter.x, g.pet.y - shelter.y);
  assert.ok(nearAim <= 12, `应当走到玩家点的位置，实测偏 ${nearAim.toFixed(0)}`);
  assert.ok(nearShelter > 150, '不该被自动避雨拽回避雨点');
  assert.equal(g.target, null, '到达后停下');
});

test('PET 3-5 雪天走动留下爪印，8 秒后消失', () => {
  const g = newGame();
  cycleTo(g, 'snow');
  assert.equal(g.weather.kind, 'snow');

  g.pointerDown(760, 1700);
  run(g, 2);
  assert.ok(g._prints.length > 0, '雪地里走过应当留下爪印');

  // 记下这一趟的爪印逐个比对：闲置够久它会自己再走一趟、留下新的印子，
  // 断言「一条不剩」会把它的动静算进来，那不是这条要验的规矩
  const walkPrints = [...g._prints];
  run(g, 9);
  assert.ok(walkPrints.every((p) => !g._prints.includes(p)), '这一趟的爪印该在 8 秒内淡出干净');
});

test('PET 3-6 猫走近麻雀，麻雀飞走，过几秒落回原处', () => {
  const g = newGame();
  const road = g.sparrows.find((s) => s.scene === g.scene.id);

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
  const cap = g.pickups.find((p) => p.id === CAP_ID);

  g.pointerDown(cap.x, cap.y);
  run(g, 2.5);

  assert.ok(cap.taken, '走到跟前应当叼起来');
  assert.equal(g.profile.picked.filter((id) => id === CAP_ID).length, 1, '存档里记下捡到的 id');
});

test('PET 3-8 捡过的物件不再出现，重走一遍不重复计数', () => {
  const g = newGame({ picked: [CAP_ID] });
  const cap = g.pickups.find((p) => p.id === CAP_ID);
  assert.ok(cap.taken, '存档里有的，开局就该是已捡');

  g.pointerDown(cap.x, cap.y);
  run(g, 2.5);

  assert.equal(g.profile.picked.filter((id) => id === CAP_ID).length, 1, '不该重复计数');
});

test('PET 3-9 集齐全部小物件触发一次彩蛋', () => {
  const g0 = newGame();
  const all = g0.pickups.map((p) => p.id);
  // 留最后一件在开局这张图里，猫才不用先换场景
  const g = newGame({ picked: all.filter((id) => id !== CAP_ID) });
  const cap = g.pickups.find((p) => p.id === CAP_ID);

  assert.equal(g._eggUntil, 0, '前置：还没集齐');

  g.pointerDown(cap.x, cap.y);
  // 走到捡起为止（最多 6 秒），同时盯住气泡：捡到那一帧就弹彩蛋
  let sawEgg = false;
  const arrived = waitFor(g, () => {
    if (g.bubble && g.bubble.text === EGG_TEXT) sawEgg = true;
    return cap.taken;
  }, 6);
  assert.ok(arrived, '走到跟前应当叼起来');
  for (let i = 0; i < 6; i += 1) {
    g.update(1 / 60);
    if (g.bubble && g.bubble.text === EGG_TEXT) sawEgg = true;
  }

  assert.equal(g.profile.picked.length, all.length, '全部到手');
  assert.ok(sawEgg, `该弹出「${EGG_TEXT}」`);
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

test('PET 3-11 每个场景的拾取物与麻雀都够得着，开局不惊鸟', () => {
  const g = newGame();
  const m = g.edgeMargin();

  for (const sc of ALL_SCENES) {
    for (const p of sc.pickups) {
      const at = toPx(p);
      const c = clampToGround(sc, at.x, at.y, m);
      const d = Math.hypot(c.x - at.x, c.y - at.y);
      assert.ok(d <= PICK_RADIUS, `${sc.name}/${p.id} 够不着：最近只能到 ${d.toFixed(0)} 像素`);
    }

    for (const s of sc.sparrows) {
      const at = toPx(s);
      const c = clampToGround(sc, at.x, at.y, m);
      const d = Math.hypot(c.x - at.x, c.y - at.y);
      assert.ok(d <= SPARROW_SCARE, `${sc.name}/${s.id} 这只麻雀够不着，惊不起来`);
    }

    // 进场也算一次落地：从左边／右边走进来都落在 entry 上，不能一落地就把麻雀惊飞
    for (const side of ['left', 'right']) {
      const e = toPx(sc.entry[side]);
      const c = clampToGround(sc, e.x, e.y, m);
      for (const s of sc.sparrows) {
        const at = toPx(s);
        const d = Math.hypot(c.x - at.x, c.y - at.y);
        assert.ok(
          d > SPARROW_SCARE,
          `${sc.name} 从 ${side} 进场，落点离 ${s.id} 只有 ${d.toFixed(0)} 像素，一进图麻雀就飞`,
        );
      }
    }
  }

  // 开局的出生点也算一次落地：Game 一起来就把猫放在 SPAWN，而每座城的进门那张图
  // 就是这张。麻雀或小物件贴着它，玩家一开局就看见鸟全飞、或还没看见就先叼走一件
  const sp = toPx(SPAWN);
  for (const city of CITIES) {
    const sc = city.scenes[0];
    const at = clampToGround(sc, sp.x, sp.y, m);
    for (const s of sc.sparrows) {
      const d = Math.hypot(at.x - toPx(s).x, at.y - toPx(s).y);
      assert.ok(
        d > SPARROW_SCARE,
        `${city.name}·${sc.name} 离开局出生点 ${d.toFixed(0)} 像素就有一只麻雀，一开局就飞`,
      );
    }
    for (const p of sc.pickups) {
      const d = Math.hypot(at.x - toPx(p).x, at.y - toPx(p).y);
      assert.ok(
        d > PICK_RADIUS,
        `${city.name}·${sc.name} 的${p.name}离开局出生点只有 ${d.toFixed(0)} 像素，开局第一帧就自动叼走了`,
      );
    }
  }
});
