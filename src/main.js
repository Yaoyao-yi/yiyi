import { loadPet } from './game/pet.js';
import { Game, edgeMarginOf } from './game/game.js';
import { SCENE, loadSceneImage } from './scene/scenes.js';
import { CITIES, cityOf, assertUniqueCityIds, assertUniqueSceneIds } from './scene/cities/index.js';
import { destinationsOf, startTravel, assertStations } from './game/transit.js';
import {
  readSave, writeSave, clearSave, isAdopted, adoptProfile,
} from './game/save.js';

const { w: W, h: H } = SCENE;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const adoptCard = document.getElementById('adopt');
const nameInput = document.getElementById('pet-name');
const storeNote = document.getElementById('store-note');
const readoptBtn = document.getElementById('readopt');
const cityRow = document.getElementById('city-row');
const goBtn = document.getElementById('adopt-go');
const routePanel = document.getElementById('route');
const routeRow = document.getElementById('route-row');
const routeClose = document.getElementById('route-close');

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

// 三张场景图一次全加载：换场景时不能再等网络，否则会卡一下
async function loadCityScenes(city) {
  const scenes = [];
  for (const s of city.scenes) scenes.push({ ...s, imageEl: await loadSceneImage(s.image) });
  return scenes;
}

// 选城：每座城一张缩略图，用的是它第一个场景的图——城长什么样，第一张图就是什么样
function renderCityPicker(picked, onChange) {
  cityRow.textContent = '';
  for (const city of CITIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(city.id === picked.id));

    const img = document.createElement('img');
    img.src = city.scenes[0].image;
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = city.name;

    btn.append(img, label);
    btn.addEventListener('click', () => {
      for (const el of cityRow.children) el.setAttribute('aria-checked', String(el === btn));
      onChange(city);
    });
    cityRow.append(btn);
  }
}

function startGame({ pet, scenes, storeOk }) {
  game = new Game({
    ctx, W, H, pet, scenes, profile, storeOk,
    // 换城时的三张图由这里加载；失败走启动期同一条路，不留半张缺图的场景
    onTravel: (dest) => loadCityScenes(dest),
    onTravelError: (err) => fail(err),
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
  syncRoute();
}

// 线路图：到站才弹。面板只管画，可断言的东西在 game.stationOpen 与 destinationsOf 那一边
function renderRoute(cityId) {
  routeRow.textContent = '';
  for (const city of destinationsOf(cityId)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city';

    const img = document.createElement('img');
    img.src = city.scenes[0].image;
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = city.name;

    btn.append(img, label);
    btn.addEventListener('click', () => startTravel(game, city));
    routeRow.append(btn);
  }
}

function syncRoute() {
  if (game) {
    const show = Boolean(game.stationOpen) && !game.travel;
    if (show !== !routePanel.hidden) {
      routePanel.hidden = !show;
      if (show) renderRoute(game.profile.city);
    }
  }
  requestAnimationFrame(syncRoute);
}

async function main() {
  // 场景 id 是存档里到访次数的前半截键：重名会把两座城的进度串成一份。
  // 这句在 try 里跑，数据写错时玩家停在那块失败面板上，而不是黑着屏继续玩
  assertUniqueSceneIds(CITIES);
  // 城 id 是存档里「在哪座城」那个值，重名会让读存档静默取第一座
  assertUniqueCityIds(CITIES);

  const pet = await loadPet('assets/pets/cat/pet.json', 'assets/pets/cat/');
  // 站点闸：图要对、落在地面带里、而且要猫走得到。
  // 与素材加载同在 try 里，写错时玩家停在失败面板上，而不是对着一个点不开的车站干等
  assertStations(CITIES, edgeMarginOf(pet));

  // 有猫：直接进存档里记着的那座城，领养卡都不用点亮
  if (isAdopted(profile)) {
    startGame({ pet, scenes: await loadCityScenes(cityOf(profile.city)) });
    return;
  }

  if (loaded.kind === 'broken') {
    noteStorage('上次的存档读不出来，已经另存一份原来的数据，我们从新的一只开始。');
  } else if (loaded.kind === 'nostore') {
    noteStorage('这台浏览器不允许保存进度，关掉页面这只猫就没了。');
  }

  let picked = cityOf(profile.city);
  renderCityPicker(picked, (city) => { picked = city; });

  adoptCard.hidden = false;
  nameInput.focus();

  // 加载期间可能再来一次 submit（回车、或者已经排进队列的那一次）：
  // 用一个同步置位的标志拦住，不然会起两个 Game——两套计时器、两只猫
  let starting = false;
  adoptCard.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (starting) return;
    starting = true;
    // 按钮也一起关掉：让玩家看得见「在做事了」，也断掉再点一次的念头
    goBtn.disabled = true;
    goBtn.textContent = '正在进城…';
    try {
      const scenes = await loadCityScenes(picked);
      profile = adoptProfile(profile, {
        name: nameInput.value, cityId: picked.id, now: new Date().toISOString(),
      });
      const res = writeSave(profile);
      if (!res.ok) noteStorage('这台浏览器存不住进度，关掉页面就没了。');
      // 存档没写成也要把「存不住」带到画面上：那张卡马上就藏了，写在卡里等于没写
      startGame({ pet, scenes, storeOk: res.ok });
    } catch (err) {
      fail(err);
    }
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
routeClose.addEventListener('click', () => {
  if (game) game.stationOpen = false;
});


window.addEventListener('keydown', (ev) => {
  if (game) game.handleKey(ev.key);
});
