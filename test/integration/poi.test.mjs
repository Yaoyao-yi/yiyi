import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game } from '../../src/game/game.js';
import {
  SCENE, SPOT_REARM, SPOT_RADIUS, toPx, clampToGround,
} from '../../src/scene/scenes.js';
import { CITIES } from '../../src/scene/cities/index.js';

const SCENES = CITIES[0].scenes;
// 「每个场景」在四座城铺开之后就是十二个。只盯默认城等于把新三座城放养
const ALL_SCENES = CITIES.flatMap((c) => c.scenes);

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

function newGame({ x = 540, y = 1690 } = {}) {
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

// 开局这张图里、离出生点够远的一个点位：编号带场景前缀，跨场景同名不会串。
// 选墙根而不是巷子深处：后者就在猫的正上方，点它会被当成「摸一下」。
const WALL_ID = 'mouth:wall';
const wallSpot = SCENES[0].spots.find((s) => s.id === 'wall');
const wall = toPx(wallSpot);

test('PET 2-1 走进兴趣点范围，弹出气泡并变开心', () => {
  const g = newGame();
  assert.equal(g.bubble, null, '前置：起始位置不该有气泡');

  g.pointerDown(wall.x, wall.y); // 点光环，走过去
  run(g, 0.8);

  assert.ok(g.bubble, '走进范围后应有气泡');
  assert.equal(g.bubble.text, wallSpot.texts[0], '第一次到达说第一句');
  assert.equal(g.pose, 'happy', `触发后应为开心，实测 ${g.pose}`);
  assert.ok(g.spots.find((s) => s.id === WALL_ID).visited, '触发过的点应标记为去过');
});

test('PET 2-2 停在范围内只触发一次，气泡到点消失且不再弹', () => {
  const g = newGame();
  g.pointerDown(wall.x, wall.y);
  run(g, 0.8);
  assert.ok(g.bubble, '前置：应已触发');
  const until = g.bubble.until;

  run(g, 1.0);
  assert.ok(g.bubble, '气泡不该提前消失');
  assert.equal(g.bubble.until, until, '停留在范围内不该重新计时');

  run(g, 2.5);
  assert.equal(g.bubble, null, '气泡到点应消失，且不因站在原地再弹');
});

test('PET 2-3 走出范围再回来，能再次触发', () => {
  const g = newGame();
  g.pointerDown(wall.x, wall.y);
  run(g, 0.8);
  assert.ok(g.bubble, '前置：应已触发');
  const firstUntil = g.bubble.until;

  g.pointerDown(760, 1750); // 走到远处，越过重新武装的距离
  run(g, 3);
  const spot = g.spots.find((s) => s.id === WALL_ID);
  assert.ok(spot.armed, `走远到 ${SPOT_REARM} 倍半径之外应重新武装`);

  g.pointerDown(wall.x, wall.y);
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

test('PET 2-5 每个场景的兴趣点，宠物都走得到', () => {
  const g = newGame();
  for (const sc of ALL_SCENES) {
    for (const s of sc.spots) {
      const p = toPx(s);
      // 按游戏里的夹取规则算真实能站到的地方，再看它在不在触发半径内
      const c = clampToGround(sc, p.x, p.y, g.edgeMargin());
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      assert.ok(d <= SPOT_RADIUS, `${sc.name}/${s.name} 差 ${d.toFixed(1)}，走不到`);
    }
  }
});

test('PET 2-6 触发后只开心 1.5 秒，随后回到常态', () => {
  const g = newGame();
  g.pointerDown(wall.x, wall.y);
  run(g, 0.8);
  assert.equal(g.pose, 'happy', '触发当帧就该是开心');

  const happyUntil = g.happyUntil;
  assert.ok(happyUntil - g.time > 0 && happyUntil - g.time <= 1500, '开心截止应在 1.5 秒内');

  run(g, 1.6);
  assert.ok(g.time > happyUntil, '前置：应已过开心时长');
  assert.notEqual(g.pose, 'happy', '1.5 秒后应回到常态');
});
