import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game } from '../../src/game/game.js';
import { WALK_AREA } from '../../src/scene/test-street.js';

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
  return new Game({ ctx: null, W: 1080, H: 1920, pet });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

test('PET 1-1 点地面，宠物走到点击位置', () => {
  const g = newGame();
  g.pointerDown(820, 1520);
  run(g, 4);
  assert.ok(Math.abs(g.pet.x - 820) <= 6, `x=${g.pet.x}`);
  assert.ok(Math.abs(g.pet.y - 1520) <= 6, `y=${g.pet.y}`);
  assert.equal(g.target, null);
});

test('PET 1-2 点击落在可行走区外，被夹到边界', () => {
  const g = newGame();
  g.pointerDown(-400, 5000);
  run(g, 12);
  assert.ok(g.pet.x >= WALK_AREA.x0 && g.pet.x <= WALK_AREA.x1, `x=${g.pet.x}`);
  assert.ok(g.pet.y >= WALK_AREA.y0 && g.pet.y <= WALK_AREA.y1, `y=${g.pet.y}`);
});

test('PET 1-3 向画面上方移动时切换成背视图', () => {
  const g = newGame({ x: 540, y: 1700 });
  g.pointerDown(540, 950);
  run(g, 0.2);
  assert.equal(g.pose, 'back');
});

test('PET 1-4 横向或向下移动仍是正面视图', () => {
  const g = newGame({ x: 540, y: 1200 });
  g.pointerDown(900, 1400);
  run(g, 0.2);
  assert.equal(g.pose, 'base');
  assert.equal(g.facing, 1);
});

test('PET 1-5 停下 3 秒变坐姿，12 秒变睡姿', () => {
  const g = newGame();
  run(g, 2.5);
  assert.equal(g.pose, 'base');
  run(g, 1);
  assert.equal(g.pose, 'sit');
  run(g, 9);
  assert.equal(g.pose, 'sleep');
});

test('PET 1-6 点中宠物变开心，1.5 秒后回到常态', () => {
  const g = newGame();
  g.pointerDown(560, 1160);
  run(g, 0.3);
  assert.equal(g.pose, 'happy');
  run(g, 2);
  assert.equal(g.pose, 'base');
});

test('PET 1-7 走动过程中不会跑出可行走区', () => {
  const g = newGame();
  g.pointerDown(990, 1800);
  for (let i = 0; i < 240; i++) {
    g.update(1 / 60);
    assert.ok(
      g.pet.x >= WALK_AREA.x0 - 1 && g.pet.x <= WALK_AREA.x1 + 1,
      `第${i}帧 x=${g.pet.x}`,
    );
    assert.ok(
      g.pet.y >= WALK_AREA.y0 - 1 && g.pet.y <= WALK_AREA.y1 + 1,
      `第${i}帧 y=${g.pet.y}`,
    );
  }
});
