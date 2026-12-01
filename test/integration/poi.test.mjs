import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game } from '../../src/game/game.js';
import { WALK_AREA, leftAt, rightAt, SPOTS, SPOT_REARM, SCENE } from '../../src/scene/street.js';

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

function newGame({ x = 540, y = 1180 } = {}) {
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
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

const noodle = SPOTS.find((s) => s.id === 'noodle');

test('PET 2-1 走进兴趣点范围，弹出气泡并变开心', () => {
  const g = newGame();
  assert.equal(g.bubble, null, '前置：起始位置不该有气泡');

  g.pointerDown(noodle.x, noodle.y);   // 点光环，走过去
  run(g, 0.6);                          // 触发点约在 0.3 秒

  assert.ok(g.bubble, '走进范围后应有气泡');
  assert.equal(g.bubble.text, noodle.texts[0], '第一次到达说第一句');
  assert.equal(g.pose, 'happy', `触发后应为开心，实测 ${g.pose}`);
  assert.ok(g.spots.find((s) => s.id === 'noodle').visited, '触发过的点应标记为去过');
});

test('PET 2-2 停在范围内只触发一次，气泡到点消失且不再弹', () => {
  const g = newGame();
  g.pointerDown(noodle.x, noodle.y);
  run(g, 0.6);
  assert.ok(g.bubble, '前置：应已触发');
  const until = g.bubble.until;

  run(g, 1.0);                          // 还站在范围内，气泡还没到期
  assert.ok(g.bubble, '气泡不该提前消失');
  assert.equal(g.bubble.until, until, '停留在范围内不该重新计时');

  run(g, 2.5);                          // 越过 3.2 秒的气泡时长
  assert.equal(g.bubble, null, '气泡到点应消失，且不因站在原地再弹');
});

test('PET 2-3 走出范围再回来，能再次触发', () => {
  const g = newGame();
  g.pointerDown(noodle.x, noodle.y);
  run(g, 0.6);
  assert.ok(g.bubble, '前置：应已触发');
  const firstUntil = g.bubble.until;

  g.pointerDown(700, 1700);             // 走到远处，越过重新武装的距离
  run(g, 3);
  const spot = g.spots.find((s) => s.id === 'noodle');
  assert.ok(spot.armed, '走远到 1.25 倍半径之外应重新武装');

  g.pointerDown(noodle.x, noodle.y);    // 再走回来
  run(g, 3);
  assert.ok(g.bubble, '回到范围内应再次触发');
  assert.ok(g.bubble.until > firstUntil, '第二次触发是新的计时');
});

test('PET 2-4 打开页面时不会自动触发任何兴趣点', () => {
  const g = newGame();
  run(g, 2);
  assert.equal(g.bubble, null, '起始位置不在任何兴趣点半径内');
  for (const spot of g.spots) {
    assert.equal(spot.visited, false, `${spot.name} 不该一开局就算去过`);
  }
});

test('PET 2-5 七个兴趣点都落在宠物走得到的地方', () => {
  const g = newGame();
  for (const spot of SPOTS) {
    assert.ok(spot.y >= WALK_AREA.y0 && spot.y <= WALK_AREA.y1, `${spot.name} 的 y 越界`);
    const l = leftAt(spot.y) + g.edgeMargin(spot.y);
    const r = rightAt(spot.y) - g.edgeMargin(spot.y);
    assert.ok(
      spot.x >= l && spot.x <= r,
      `${spot.name} 的 x=${spot.x} 不在可达范围 [${l.toFixed(1)}, ${r.toFixed(1)}]`,
    );
  }
});

test('PET 2-6 触发后只开心 1.5 秒，随后回到常态', () => {
  const g = newGame();
  g.pointerDown(noodle.x, noodle.y);
  run(g, 0.6);
  assert.equal(g.pose, 'happy', '触发当帧就该是开心');

  const happyUntil = g.happyUntil;
  assert.ok(happyUntil - g.time > 0 && happyUntil - g.time <= 1500, '开心截止应在 1.5 秒内');

  run(g, 1.6);                          // 总计越过 1.5 秒
  assert.ok(g.time > happyUntil, '前置：应已过开心时长');
  assert.notEqual(g.pose, 'happy', '1.5 秒后应回到常态');
});
