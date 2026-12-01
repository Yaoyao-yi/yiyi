import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Game, AUTONOMY_MS, ORDER_HOLD_MS, JUMP_MS } from '../../src/game/game.js';
import { SCENE, SCENE_EDGE, groundOf } from '../../src/scene/scenes.js';
import { CITIES } from '../../src/scene/cities/index.js';

const SCENES = CITIES[0].scenes;

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

function newGame({ x = 540, y = 1690, rnd = Math.random } = {}) {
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
  return new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet, rnd });
}

function run(game, seconds) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) game.update(1 / 60);
}

test('SCENE 1 点右边缘，走进下一个场景，落在左侧', () => {
  const g = newGame();
  assert.equal(g.scene.id, 'mouth', '前置：从巷口开始');

  g.pointerDown(SCENE.w - 8, 1650);

  assert.equal(g.scene.id, 'mid', '应切到巷中');
  const a = groundOf(g.scene);
  const m = g.edgeMargin();
  assert.ok(g.pet.x <= a.x0 + m + 2, `应从左侧进场，实际 x=${g.pet.x}`);
  assert.ok(g.pet.x >= a.x0 + m - 2, `应贴住左侧可站范围，实际 x=${g.pet.x}`);
});

test('SCENE 2 点右边缘切场景时，猫回到地面上、不在半空', () => {
  const g = newGame();
  g.pointerDown(SCENE.w - 8, 1650);
  assert.equal(g.jump, null, '换场景不该留着上一张图的跳跃');
  assert.equal(g.perchId, null, '换场景后应在地面上');
  assert.equal(g.sizeMul, 1, '换场景后尺寸倍率回到 1');
});

test('SCENE 3 换场景有 0.35 秒淡入，之后自动清掉', () => {
  const g = newGame();
  g.pointerDown(SCENE.w - 8, 1650);
  assert.ok(g.fade, '切换后应有淡入');
  run(g, 0.5);
  assert.equal(g.fade, null, '淡入应自动结束');
});

test('SCENE 4 最后一站再往右点，不会切走（到头了）', () => {
  const g = newGame();
  g.sceneIndex = SCENES.length - 1;
  const before = g.scene.id;
  g.pointerDown(SCENE.w - 8, 1650);
  assert.equal(g.scene.id, before, '已经到头，不该有下一个场景');
});

test('SCENE 5 第一站往左点，不会切走（到头了）', () => {
  const g = newGame();
  g.pointerDown(8, 1650);
  assert.equal(g.scene.id, 'mouth', '已经到头，不该有上一个场景');
});

test('SCENE 6 中间点（离边缘超出判定宽度）不换场景，只是走', () => {
  const g = newGame();
  g.pointerDown(SCENE.w - SCENE_EDGE - 60, 1650);
  assert.equal(g.scene.id, 'mouth', '离边缘还远，应只是走过去');
  assert.ok(g.target, '应给了走路目标');
});

test('SCENE 7 猫的一天：没人管，闲置够久会自己跳上落脚点', () => {
  // rnd 固定成 0.1：落在「去跳落脚点」那一支，且取第一个点
  const g = newGame({ rnd: () => 0.1 });
  assert.equal(g.perchId, null, '前置：一开始在地面上');

  run(g, AUTONOMY_MS / 1000 + 1);

  assert.equal(g.perchId, 'mouth:postbox', '应自己跳上邮筒顶');
  assert.ok(g.bubble, '落地应当说了句话');

  // 自己跳上去的那一支仍走没人管的时限：待够就该下来，不会一直挂着
  run(g, AUTONOMY_MS / 1000 + JUMP_MS / 1000 + 0.5);
  assert.equal(g.perchId, null, '自己跳上去的，待够时限该下来');
});

test('SCENE 8 猫的一天：闲置够久也会自己去地面上某个点', () => {
  // rnd 固定成 0.9：不走「跳落脚点」那支，落到地面上找地方
  const g = newGame({ rnd: () => 0.9 });
  const start = { x: g.pet.x, y: g.pet.y };
  run(g, AUTONOMY_MS / 1000 + 0.5);

  assert.equal(g.perchId, null, '这一支不该上高处');
  assert.ok(g.target, '这一支应当挑了一个地面去处');

  // 目标必须落在本场景的地面带里，而不是随便一个屏幕坐标
  const gr = groundOf(SCENES[0]);
  const l = gr.x0 + g.edgeMargin();
  const r = gr.x1 - g.edgeMargin();
  assert.ok(g.target.x >= l - 0.5 && g.target.x <= r + 0.5, `目标 x 应在地面带里，实测 ${g.target.x}`);
  assert.ok(g.target.y >= gr.y0 && g.target.y <= gr.y1, `目标 y 应在地面带里，实测 ${g.target.y}`);
  assert.notDeepEqual({ x: g.pet.x, y: g.pet.y }, start, '应当已经离开原地');
});

test('SCENE 9 玩家点过去的地方，它待得比没人管的地方久', () => {
  // rnd 固定成 0.1：到点就跳邮筒顶，动没动一眼可判
  const g = newGame({ rnd: () => 0.1 });
  g.pointerDown(760, 1700);
  for (let i = 0; i < 600 && g.target; i++) g.update(1 / 60); // 走到为止，落点由夹取决定
  const rest = { x: g.pet.x, y: g.pet.y };

  // 没人管的时候 5 秒就走了；玩家点的地方这会儿还得待着
  for (let i = 0; i < 600 && g.idleMs < AUTONOMY_MS + 300; i++) g.update(1 / 60);
  assert.equal(g.perchId, null, '玩家点的位置，过了没人管的时限也不该自己跳走');
  assert.ok(Math.hypot(g.pet.x - rest.x, g.pet.y - rest.y) <= 1, '不该挪窝');

  // 到了玩家点的停留时限，它才自己动起来。这段按时间封顶，不按 idleMs：
  // 它一动手 idleMs 就归零，拿 idleMs 当循环条件会永远等不到那条线
  // g.time 是毫秒，这里的窗口也用毫秒
  const t0 = g.time;
  while (!g.perchId && g.time - t0 < ORDER_HOLD_MS) g.update(1 / 60);
  assert.notEqual(g.perchId, null, '待够了该自己动起来');
});
