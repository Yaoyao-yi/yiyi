import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, ARRIVE_DIST, AUTONOMY_MS, ORDER_HOLD_MS, BASE_HEIGHT, JUMP_MS } from '../../src/game/game.js';
import { SCENE, groundOf, toPx } from '../../src/scene/scenes.js';
import { CITIES } from '../../src/scene/cities/index.js';

const SCENES = CITIES[0].scenes;

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

function newGame({ x = 540, y = 1690, scenes = SCENES } = {}) {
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
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet, scenes });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

/** 该点是否落在地面带内（含横向余量与 1 像素容差） */
function insideGround(g, x, y) {
  const a = groundOf(g.scene);
  const m = g.edgeMargin();
  return y >= a.y0 - 1 && y <= a.y1 + 1 && x >= a.x0 + m - 1 && x <= a.x1 - m + 1;
}

test('PET 1-1 点地面，宠物走到点击位置', () => {
  const g = newGame();
  g.pointerDown(700, 1390);
  run(g, 4);
  assert.ok(Math.abs(g.pet.x - 700) <= ARRIVE_DIST + 1, `x=${g.pet.x}`);
  assert.ok(Math.abs(g.pet.y - 1390) <= ARRIVE_DIST + 1, `y=${g.pet.y}`);
  assert.equal(g.target, null);
});

test('PET 1-2 点击落在地面带外，被夹到边界', () => {
  const g = newGame();
  g.pointerDown(-400, 5000);
  // 按到达判据推进，不等固定时长：闲置够久它会自己走开，固定时长会把落点改成别处
  for (let i = 0; i < 900 && g.target; i++) g.update(1 / 60);
  assert.equal(g.target, null, '应当已经走到落点');
  assert.ok(insideGround(g, g.pet.x, g.pet.y), `落点 ${g.pet.x},${g.pet.y}`);
  // 走到距目标 ARRIVE_DIST 以内就停，所以不会正好压在边界上
  const a = groundOf(SCENES[0]);
  assert.ok(Math.abs(g.pet.y - a.y1) <= ARRIVE_DIST + 1, `y=${g.pet.y}`);
});

test('PET 1-3 向画面上方移动时切换成背视图', () => {
  const g = newGame();
  g.pointerDown(700, 1390);
  run(g, 0.2);
  assert.equal(g.pose, 'back');
});

test('PET 1-4 横向或向下移动仍是正面视图', () => {
  const g = newGame({ x: 420, y: 1780 });
  g.pointerDown(700, 1800);
  run(g, 0.2);
  assert.equal(g.pose, 'base');
  assert.equal(g.facing, 1);
});

test('PET 1-5 停下 1.5 秒变坐姿，3 秒变睡姿', () => {
  const g = newGame();
  run(g, 1);
  assert.equal(g.pose, 'base');
  run(g, 1);
  assert.equal(g.pose, 'sit');
  run(g, 2);
  assert.equal(g.pose, 'sleep');
});

test('PET 1-6 点中宠物变开心，1.5 秒后不再是开心', () => {
  const g = newGame();
  const { cx, cy } = g.bodyBox();
  g.pointerDown(cx, cy);
  run(g, 0.3);
  assert.equal(g.pose, 'happy');
  run(g, 1.3);
  assert.notEqual(g.pose, 'happy', `开心该已结束，实测 ${g.pose}`);
});

test('PET 1-7 走动过程中不会跑出地面带', () => {
  const g = newGame();
  g.pointerDown(990, 1800);
  for (let i = 0; i < 240; i++) {
    g.update(1 / 60);
    assert.ok(insideGround(g, g.pet.x, g.pet.y), `第${i}帧 ${g.pet.x},${g.pet.y}`);
  }
});

test('PET 1-8 点到地面带外侧，被夹回该侧的横向余量内', () => {
  const g = newGame();
  const a = groundOf(SCENES[0]);
  const margin = g.edgeMargin();
  g.pointerDown(0, 1400);
  run(g, 2);
  assert.ok(
    Math.abs(g.pet.x - (a.x0 + margin)) <= ARRIVE_DIST + 1,
    `x=${g.pet.x} 期望 ${(a.x0 + margin).toFixed(1)}`,
  );
  assert.ok(Math.abs(g.pet.y - 1400) <= ARRIVE_DIST + 1, `y=${g.pet.y}`);
});

test('PET 1-9 平面移动：宠物尺寸不随高度变化', () => {
  const g = newGame();
  const a = groundOf(SCENES[0]);
  g.pet.y = a.y0;
  const top = g.drawnBox('base');
  g.pet.y = (a.y0 + a.y1) / 2;
  const mid = g.drawnBox('base');
  g.pet.y = a.y1;
  const bottom = g.drawnBox('base');
  assert.equal(top.h, mid.h, '上沿与中段应一样大');
  assert.equal(mid.h, bottom.h, '中段与下沿应一样大');
  assert.equal(g.sizeMul, 1, '地面上尺寸倍率恒为 1');
  assert.ok(Math.abs(top.h - BASE_HEIGHT) < 1, `基准姿态应为 ${BASE_HEIGHT}，实测 ${top.h}`);
});

test('PET 1-10 走动中点中宠物，停下来变开心', () => {
  const g = newGame();
  g.pointerDown(700, 1390);
  run(g, 0.2);
  assert.notEqual(g.target, null, '前置：应当正在走');
  g.pointerDown(g.pet.x, g.pet.y - 60); // 脚边，椭圆判定内
  assert.equal(g.target, null, '命中后不应继续滑向旧目标');
  run(g, 0.1);
  assert.equal(g.pose, 'happy');
});

test('PET 1-11 点头顶附近同样命中（不按脚底锚点判定）', () => {
  const g = newGame();
  g.pointerDown(700, 1390);
  run(g, 0.1);
  assert.notEqual(g.target, null, '前置：应当正在走');
  const headY = g.pet.y - g.drawnBox().h * 0.9;
  g.pointerDown(g.pet.x, headY);
  assert.equal(g.target, null, '点头部应命中，不该继续走向旧目标');
  run(g, 0.1);
  assert.equal(g.pose, 'happy');
});

test('PET 1-12 最宽姿态的半个身宽不超出横向余量', () => {
  const g = newGame();
  const halfSleep = g.drawnBox('sleep').w / 2;
  const margin = g.edgeMargin();
  assert.ok(halfSleep <= margin + 1e-9, `sleep 半宽 ${halfSleep.toFixed(1)} > 余量 ${margin.toFixed(1)}`);
});

test('PET 1-13 最宽姿态贴着身体左缘点击仍算命中（圆心取身体中心）', () => {
  const g = newGame();
  const pose = petData.poses.sleep;
  const s = g.drawnBox('sleep').w / pose.w;
  // 精灵以脚底锚点对齐绘制，向左伸出 anchorX*s —— 这就是身体左缘
  const leftEdge = g.pet.x - pose.anchorX * s;
  const bodyCenterY = g.pet.y + (pose.h / 2 - pose.anchorY) * s;
  g.pet.pose = 'sleep';
  g.pet.facing = 1;
  g.pet.bobY = 0;
  assert.ok(g.hitPet(leftEdge + 10, bodyCenterY), `身体左缘 ${leftEdge.toFixed(1)} 处应命中`);
  assert.ok(!g.hitPet(leftEdge - 20, bodyCenterY), '身体之外不应命中');
});

test('PET 1-14 点落脚点，猫跳上去并按那个点缩小', () => {
  const g = newGame();
  const perch = SCENES[0].perches.find((p) => p.id === 'postbox');
  const at = toPx(perch);
  g.pointerDown(at.x, at.y);

  assert.ok(g.jump, '点下去应当起跳');
  run(g, JUMP_MS / 1000 + 0.1);

  assert.equal(g.jump, null, '跳完应落地');
  assert.equal(g.perchId, 'mouth:postbox', '应停在邮筒顶上');
  assert.ok(Math.abs(g.sizeMul - perch.scale) < 1e-9, `高位尺寸应缩到 ${perch.scale}，实测 ${g.sizeMul}`);
  assert.ok(Math.abs(g.pet.y - at.y) < 1, `落点 y=${g.pet.y} 期望 ${at.y}`);

  run(g, 2);
  assert.equal(g.pose, 'sit', '落在高处待着应是坐姿');
});

test('PET 1-15 在高处点地面，先跳下来再走', () => {
  const g = newGame();
  const perch = SCENES[0].perches.find((p) => p.id === 'postbox');
  const at = toPx(perch);
  g.pointerDown(at.x, at.y);
  run(g, JUMP_MS / 1000 + 0.1);
  assert.equal(g.perchId, 'mouth:postbox', '前置：应已在邮筒顶上');

  g.pointerDown(540, 1700);
  assert.ok(g.jump, '在高处点地面应当先跳下来');
  run(g, JUMP_MS / 1000 + 0.1);

  assert.equal(g.perchId, null, '应已回到地面');
  assert.equal(g.sizeMul, 1, '回到地面尺寸倍率回到 1');
});

test('PET 1-16 跳的途中再点别处，落点不变', () => {
  const g = newGame();
  const perch = SCENES[0].perches.find((p) => p.id === 'postbox');
  const at = toPx(perch);
  g.pointerDown(at.x, at.y);
  const aim = { ...g.jump.to };

  run(g, JUMP_MS / 2000);
  assert.ok(g.jump, '前置：应当还在空中');
  g.pointerDown(200, 1800); // 半路点地面
  assert.deepEqual({ ...g.jump.to }, aim, '落点不该被半路改掉');

  run(g, JUMP_MS / 1000);
  assert.equal(g.perchId, 'mouth:postbox', '仍然落在邮筒顶上');
});

test('PET 1-17 站在高处，脚下的光环不触发、地上的东西也不捡', () => {
  // 真图里没有「落脚点正压在点位与物件上」的场景，这条规则得自己造一个：
  // 把巷口的邮筒挪到第一个点位与第一件物件正上方，再直接摆到高处。
  // 不走起跳动画——这条测的是「站在高处时」这一条状态规则，不是跳本身。
  const sc = structuredClone(SCENES[0]);
  const spot = sc.spots[0];
  Object.assign(sc.perches[0], { x: spot.x, y: spot.y });
  Object.assign(sc.pickups[0], { x: spot.x, y: spot.y });

  const g = newGame({ scenes: [sc] });
  const at = toPx(spot);
  g.perchId = 'mouth:postbox';
  g.pet.x = at.x;
  g.pet.y = at.y;

  run(g, 3);

  assert.equal(g.profile.visits['mouth:alley'] ?? 0, 0, '站在高处不该触发脚下的地面光环');
  assert.equal(g.profile.picked.length, 0, '站在高处不该捡起地上的东西');
});

test('PET 1-18 在高处待到没人理，自己跳下来', () => {
  const g = newGame();
  const perch = SCENES[0].perches.find((p) => p.id === 'postbox');
  const at = toPx(perch);
  g.pointerDown(at.x, at.y);
  run(g, JUMP_MS / 1000 + 0.1);
  assert.equal(g.perchId, 'mouth:postbox', '前置：应已在邮筒顶上');

  // 玩家点上去的，按玩家点的停留时限算；离时限还差一秒半时该稳稳待着
  run(g, ORDER_HOLD_MS / 1000 - 1.5);
  assert.equal(g.perchId, 'mouth:postbox', '还没到点，不该自己下来');

  // 一帧一帧往前推，卡在它刚起跳那一帧上
  let dropped = false;
  for (let i = 0; i < 240 && !dropped; i++) {
    g.update(1 / 60);
    if (g.jump) dropped = true;
  }
  assert.ok(dropped, '越过没人理的时限应当自己跳下来');

  run(g, JUMP_MS / 1000 + 0.1);
  assert.equal(g.perchId, null, '应当已回到地面');
  assert.equal(g.sizeMul, 1, '回到地面尺寸倍率回到 1');
});
