import { loadPet } from './game/pet.js';
import { Game } from './game/game.js';

const W = 1080;
const H = 1920;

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

const pet = await loadPet('assets/pets/cat/pet.json', 'assets/pets/cat/');
const game = new Game({ ctx, W, H, pet });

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
