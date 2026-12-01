import { loadPet } from './game/pet.js';
import { Game } from './game/game.js';
import { loadStreetScene, SCENE } from './scene/street.js';

const { w: W, h: H } = SCENE;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fit() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`;
  canvas.style.height = `${Math.floor(H * s)}px`;
}

fit();
window.addEventListener('resize', fit);

// 素材加载失败要停在加载阶段并报错，不能黑着屏继续跑
function fail(err) {
  console.error(err);
  document.body.innerHTML =
    `<pre style="color:#ff8a8a;font:16px/1.6 ui-monospace,Consolas,monospace;padding:24px;white-space:pre-wrap">` +
    `素材加载失败，游戏没有启动。\n\n${String(err && err.message ? err.message : err)}</pre>`;
}

let game;
try {
  const [pet, scene] = await Promise.all([
    loadPet('assets/pets/cat/pet.json', 'assets/pets/cat/'),
    loadStreetScene('assets/scenes/street-01.webp'),
  ]);
  game = new Game({ ctx, W, H, pet, scene });
} catch (err) {
  fail(err);
}

if (game) {
  // 浏览器事件在这里翻译成逻辑坐标，游戏本身不碰 DOM
  canvas.addEventListener('pointerdown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    game.pointerDown(
      ((ev.clientX - rect.left) / rect.width) * W,
      ((ev.clientY - rect.top) / rect.height) * H,
    );
  });

  window.addEventListener('keydown', (ev) => game.handleKey(ev.key));

  game.start();

  // 调试入口
  window.game = game;
}
