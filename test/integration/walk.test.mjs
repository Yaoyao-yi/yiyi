import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, ARRIVE_DIST } from '../../src/game/game.js';
import { WALK_AREA, leftAt, rightAt, depthScale, SCENE } from '../../src/scene/street.js';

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

/** 该点是否落在可行走梯形内（含 1 像素容差） */
function insideWalkArea(x, y) {
  return (
    y >= WALK_AREA.y0 - 1 &&
    y <= WALK_AREA.y1 + 1 &&
    x >= leftAt(y) - 1 &&
    x <= rightAt(y) + 1
  );
}

test('PET 1-1 点地面，宠物走到点击位置', () => {
  const g = newGame();
  g.pointerDown(700, 1520);
  run(g, 4);
  assert.ok(Math.abs(g.pet.x - 700) <= ARRIVE_DIST + 1, `x=${g.pet.x}`);
  assert.ok(Math.abs(g.pet.y - 1520) <= ARRIVE_DIST + 1, `y=${g.pet.y}`);
  assert.equal(g.target, null);
});

test('PET 1-2 点击落在可行走区外，被夹到边界', () => {
  const g = newGame();
  g.pointerDown(-400, 5000);
  run(g, 14);
  assert.ok(insideWalkArea(g.pet.x, g.pet.y), `落点 ${g.pet.x},${g.pet.y}`);
  // 走到距目标 ARRIVE_DIST 以内就停，所以不会正好压在边界上
  assert.ok(Math.abs(g.pet.y - WALK_AREA.y1) <= ARRIVE_DIST + 1, `y=${g.pet.y}`);
});

test('PET 1-3 向画面上方移动时切换成背视图', () => {
  // 起点避开所有兴趣点：站在光环里会先触发「开心」，把背视图盖掉
  const g = newGame({ x: 540, y: 1250 });
  g.pointerDown(540, 700);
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
    assert.ok(insideWalkArea(g.pet.x, g.pet.y), `第${i}帧 ${g.pet.x},${g.pet.y}`);
  }
});

test('PET 1-8 点到路面外侧，被夹回该高度的路缘内', () => {
  const g = newGame({ x: 540, y: 1150 });
  const margin = g.edgeMargin(1150);
  g.pointerDown(0, 1150);   // 画面左侧，那里是店铺不是路
  run(g, 2);
  assert.ok(
    Math.abs(g.pet.x - (leftAt(1150) + margin)) <= ARRIVE_DIST + 1,
    `x=${g.pet.x} 期望 ${leftAt(1150) + margin}`,
  );
  assert.ok(Math.abs(g.pet.y - 1150) <= 2, `y=${g.pet.y}`);
});

test('PET 1-9 纵深缩放随高度单调递增，最下沿为 1', () => {
  const far = depthScale(WALK_AREA.y0);
  const mid = depthScale((WALK_AREA.y0 + WALK_AREA.y1) / 2);
  const near = depthScale(WALK_AREA.y1);
  assert.ok(far < mid && mid < near, `${far} / ${mid} / ${near}`);
  assert.ok(Math.abs(near - 1) < 1e-9, `最近处应为 1，实测 ${near}`);
  assert.ok(Math.abs(far - 0.38) < 0.01, `最远处应为 0.38，实测 ${far}`);
});

test('PET 1-10 走动中点中宠物，停下来变开心', () => {
  const g = newGame();
  g.pointerDown(540, 1700);
  run(g, 0.2);
  assert.notEqual(g.target, null, '前置：应当正在向下走');
  g.pointerDown(g.pet.x, g.pet.y - 60);   // 脚边，椭圆判定内
  assert.equal(g.target, null, '命中后不应继续滑向旧目标');
  run(g, 0.1);
  assert.equal(g.pose, 'happy');
});

test('PET 1-11 画面下半部点宠物头部，同样命中（不再按脚底锚点判定）', () => {
  const g = newGame({ x: 540, y: 1700 });
  g.pointerDown(540, 1750);   // 先给一个目标，验证命中会把它滑掉
  run(g, 0.1);
  assert.notEqual(g.target, null, '前置：应当正在走');
  const headY = g.pet.y - g.drawnBox().h * 0.9;   // 头顶附近，旧的 140 圆圈不到
  g.pointerDown(g.pet.x, headY);
  assert.equal(g.target, null, '点头部应命中，不该继续走向旧目标');
  run(g, 0.1);
  assert.equal(g.pose, 'happy');
});

test('PET 1-12 最宽姿态的半个身宽不超出横向余量', () => {
  const g = newGame({ x: 540, y: WALK_AREA.y1 });
  const halfSleep = g.drawnBox('sleep', WALK_AREA.y1).w / 2;
  const margin = g.edgeMargin(WALK_AREA.y1);
  assert.ok(halfSleep <= margin + 1e-9, `sleep 半宽 ${halfSleep.toFixed(1)} > 余量 ${margin.toFixed(1)}`);
});

test('PET 1-13 最宽姿态贴着身体左缘点击仍算命中（圆心取身体中心，不是脚底锚点）', () => {
  const g = newGame({ x: 540, y: WALK_AREA.y1 });
  const pose = petData.poses.sleep;
  const s = g.drawnBox('sleep', WALK_AREA.y1).w / pose.w;
  // 精灵以脚底锚点对齐绘制，向左伸出 anchorX*s —— 这就是身体左缘
  const leftEdge = 540 - pose.anchorX * s;
  const bodyCenterY = WALK_AREA.y1 + (pose.h / 2 - pose.anchorY) * s;
  g.pet.pose = 'sleep';
  g.pet.facing = 1;
  g.pet.bobY = 0;
  assert.ok(g.hitPet(leftEdge + 10, bodyCenterY), `身体左缘 ${leftEdge.toFixed(1)} 处应命中`);
  assert.ok(!g.hitPet(leftEdge - 20, bodyCenterY), '身体之外不应命中');
});
