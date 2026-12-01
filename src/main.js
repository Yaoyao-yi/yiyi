import { loadPet } from './game/pet.js';
import { Game } from './game/game.js';
import { SCENE, loadSceneImage } from './scene/scenes.js';
import { CITIES, cityOf, assertUniqueSceneIds } from './scene/cities/index.js';
import { readSave, writeSave, clearSave, normalizeName, isAdopted } from './game/save.js';

const { w: W, h: H } = SCENE;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const adoptCard = document.getElementById('adopt');
const nameInput = document.getElementById('pet-name');
const storeNote = document.getElementById('store-note');
const readoptBtn = document.getElementById('readopt');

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

// 启动阶段出错（素材加载或场景数据自检）要停在这里报错，不能黑着屏继续跑
function fail(err) {
  console.error(err);
  document.body.innerHTML =
    `<pre style="color:#ff8a8a;font:16px/1.6 ui-monospace,Consolas,monospace;padding:24px;white-space:pre-wrap">` +
    `游戏没有启动。\n\n${String(err && err.message ? err.message : err)}</pre>`;
}

function noteStorage(text) {
  storeNote.textContent = text;
  storeNote.hidden = false;
}

// 读一次存档：有猫就直接进游戏，没有（或坏档）就走领养
const loaded = readSave();
let profile = loaded.profile;
let game = null;

function startGame({ pet, scenes }) {
  game = new Game({
    ctx, W, H, pet, scenes, profile,
    onSave: (p) => {
      const res = writeSave(p);
      // 写不进去不打断游戏：画布左上角会一直挂着提示，别让人白玩一场
      if (!res.ok) noteStorage('这台浏览器存不住进度，关掉页面就没了。');
      return res;
    },
  });
  window.game = game;
  game.start();
  adoptCard.hidden = true;
  readoptBtn.hidden = false;
}

async function main() {
  // 场景 id 是存档里到访次数的前半截键：重名会把两座城的进度串成一份。
  // 这句在 try 里跑，数据写错时玩家停在那块失败面板上，而不是黑着屏继续玩
  assertUniqueSceneIds(CITIES);

  const city = cityOf(profile.city);
  const pet = await loadPet('assets/pets/cat/pet.json', 'assets/pets/cat/');
  // 三张场景图一次全加载：换场景时不能再等网络，否则会卡一下
  const scenes = [];
  for (const s of city.scenes) scenes.push({ ...s, imageEl: await loadSceneImage(s.image) });
  const assets = { pet, scenes };

  if (isAdopted(profile)) {
    startGame(assets);
    return;
  }

  if (loaded.kind === 'broken') {
    noteStorage('上次的存档读不出来，已经另存一份原来的数据，我们从新的一只开始。');
  } else if (loaded.kind === 'nostore') {
    noteStorage('这台浏览器不允许保存进度，关掉页面这只猫就没了。');
  }

  adoptCard.hidden = false;
  nameInput.focus();

  adoptCard.addEventListener('submit', (ev) => {
    ev.preventDefault();
    profile = {
      ...profile,
      name: normalizeName(nameInput.value),
      adoptedAt: new Date().toISOString(),
      city: city.id,
    };
    const res = writeSave(profile);
    if (!res.ok) noteStorage('这台浏览器存不住进度，关掉页面就没了。');
    startGame(assets);
  });
}

readoptBtn.addEventListener('click', () => {
  if (!window.confirm('重新领养会让这只猫和它的进度一起消失，确定吗？')) return;
  const res = clearSave();
  if (!res.ok) {
    // 没清掉就别装作清掉了：不刷新，直接说明白
    window.alert('没清掉存档，猫还在。换个非无痕窗口、或腾出浏览器存储空间再试。');
    return;
  }
  window.location.reload();
});

try {
  await main();
} catch (err) {
  fail(err);
}

// 浏览器事件在这里翻译成逻辑坐标，游戏本身不碰 DOM
canvas.addEventListener('pointerdown', (ev) => {
  if (!game) return;
  const rect = canvas.getBoundingClientRect();
  game.pointerDown(
    ((ev.clientX - rect.left) / rect.width) * W,
    ((ev.clientY - rect.top) / rect.height) * H,
  );
});

window.addEventListener('keydown', (ev) => {
  if (game) game.handleKey(ev.key);
});
