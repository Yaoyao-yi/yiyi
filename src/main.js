import { loadPet } from './game/pet.js';
import { Game, edgeMarginOf, drawBaseScaleOf } from './game/game.js';
import { composeShare, shareFileName } from './share/index.js';
import { PETS, petOf, petCardOf, loadPetTable, assertPetPoses } from './pets/index.js';
import { SCENE, loadSceneImage } from './scene/scenes.js';
import { CITIES, cityOf, stopsOf, assertUniqueCityIds, assertUniqueSceneIds } from './scene/cities/index.js';
import { destinationsOf, startTravel, assertStations } from './game/transit.js';
import {
  readSave, writeSave, clearSave, isAdopted, adoptProfile, DEFAULT_NAME,
} from './game/save.js';

const { w: W, h: H } = SCENE;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const adoptCard = document.getElementById('adopt');
const nameInput = document.getElementById('pet-name');
const storeNote = document.getElementById('store-note');
const readoptBtn = document.getElementById('readopt');
const cityRow = document.getElementById('city-row');
const petRow = document.getElementById('pet-row');
const petPreview = document.getElementById('pet-preview');
const petLead = document.getElementById('pet-lead');
const goBtn = document.getElementById('adopt-go');
const routePanel = document.getElementById('route');
const routeRow = document.getElementById('route-row');
const routeClose = document.getElementById('route-close');
const shareBtn = document.getElementById('share');
const sharePanel = document.getElementById('share-panel');
const sharePreview = document.getElementById('share-preview');
const shareSave = document.getElementById('share-save');
const shareClose = document.getElementById('share-close');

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

// 选宠物：三张缩略图用的都是各自 base 那张；点哪只，大图与标题跟着换
function renderPetPicker(picked, onChange) {
  petRow.textContent = '';
  for (const pet of PETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city pet';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(pet.id === picked.id));

    const img = document.createElement('img');
    img.src = `${pet.dir}base.png`;
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = pet.name;

    btn.append(img, label);
    btn.addEventListener('click', () => {
      for (const el of petRow.children) el.setAttribute('aria-checked', String(el === btn));
      onChange(pet);
    });
    petRow.append(btn);
  }
  syncPreview(picked);
}

// 大图、alt、标题都跟着选中的那只走：选了鸽子，标题还写猫就是错的
function syncPreview(pet) {
  const card = petCardOf(pet);
  petPreview.src = card.src;
  petPreview.alt = card.alt;
  petLead.textContent = card.title;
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
  shareBtn.hidden = false;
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

/** 关掉分享面板，顺手把这张图放掉：存完就关的话，3.6 MB 的 blob 不必挂到下次点开 */
function closeShare() {
  sharePanel.hidden = true;
  if (!sharePreview.src) return;
  URL.revokeObjectURL(sharePreview.src);
  sharePreview.removeAttribute('src');
  shareSave.removeAttribute('href');
}

/**
 * 存一张图：右上角按钮 → 一块 1080×1920 的离屏画布合成 → 面板里预览与保存。
 * 合成本身是纯函数（src/share），这里只负责把「此刻」这一份游戏状态递进去。
 */
function openShare() {
  if (!game) return;
  // 线路图与分享面板都是底部固定槽位，同时在屏会摞在一起：
  // 用既有的那个字段收掉它，线路图下一帧自己消失（与 main.js、transit.js 关面板同一写法）
  game.stationOpen = false;

  const pet = game.pet;
  const poseKey = pet.pose;
  const name = game.profile.name || DEFAULT_NAME;
  const cityName = cityOf(game.profile.city).name;

  const shot = document.createElement('canvas');
  shot.width = SCENE.w;
  shot.height = SCENE.h;
  composeShare(shot.getContext('2d'), {
    sceneImage: game.scene.imageEl,
    petImage: pet.images[poseKey],
    pose: pet.data.poses[poseKey],
    poseKey,
    facing: pet.facing,
    // sizeMul 归 1：分享图按地面尺寸画，与它此刻站在哪没有透视关系
    baseScale: drawBaseScaleOf(pet, 1),
    // 影子乘在地面高度上（与游戏同一条）：要基准姿态的高度，与此刻的姿态无关
    refH: pet.refPose.h,
    name,
    cityName,
    mood: game.mood,
    // 行程线的四站由调用方算好：分享模块不认识城市注册表（设计档 11.7）。
    // city 原样传——null（老存档）与不认识的 id 由 stopsOf 内部过 cityOf，落到默认城
    stops: stopsOf(game.profile.cities, game.profile.city),
  });

  shot.toBlob((blob) => {
    if (!blob) {
      // 编码失败没有别的路可走：与「重新领养」清档失败同一种做法，直接说明白
      window.alert('这张图没生成出来，再点一次试试；还不行就换个浏览器。');
      return;
    }
    // 上一次的预览是 blob URL，换掉前先放掉，别攒着
    if (sharePreview.src) URL.revokeObjectURL(sharePreview.src);
    sharePreview.src = URL.createObjectURL(blob);
    shareSave.href = sharePreview.src;
    shareSave.download = shareFileName({ cityName, name });
    sharePanel.hidden = false;
  }, 'image/png');
}

async function main() {
  // 场景 id 是存档里到访次数的前半截键：重名会把两座城的进度串成一份。
  // 这句在 try 里跑，数据写错时玩家停在那块失败面板上，而不是黑着屏继续玩
  assertUniqueSceneIds(CITIES);
  // 城 id 是存档里「在哪座城」那个值，重名会让读存档静默取第一座
  assertUniqueCityIds(CITIES);

  // 宠物启动三步，顺序不能换：
  // 1) 只读三份 pet.json，不解图——三只一起解就是 15 张图挡在首帧前面
  const table = await loadPetTable();
  // 2) 在这三份 JSON 上跑数据闸（姿态图在不在、名字、size、reference），再逐只跑站点闸。
  //    它们是数据自检，跟玩家养哪只无关，所以对三只都跑。exists 是异步探针：
  //    浏览器没有同步的「文件在不在」，15 张图用 HEAD 一次发完
  await assertPetPoses(table, (path) => fetch(path, { method: 'HEAD' }).then((r) => r.ok, () => false));
  for (const entry of table) assertStations(CITIES, edgeMarginOf(entry.json));

  // 3) 只把玩家要的那只加载成 Pet（老档没有 pet 就是猫），五张图。
  //    还没领养时「要的那只」根本不存在——玩家正在卡上选。这一步就留到提交那一刻：
  //    否则新玩家要先替默认那只（猫）解五张图，选了别的再重解一遍
  if (isAdopted(profile)) {
    const chosen = petOf(profile.pet);
    startGame({
      pet: await loadPet(`${chosen.dir}pet.json`, chosen.dir),
      scenes: await loadCityScenes(cityOf(profile.city)),
    });
    return;
  }

  if (loaded.kind === 'broken') {
    noteStorage('上次的存档读不出来，已经另存一份原来的数据，我们从新的一只开始。');
  } else if (loaded.kind === 'nostore') {
    noteStorage('这台浏览器不允许保存进度，关掉页面它就没了。');
  }

  let picked = cityOf(profile.city);
  renderCityPicker(picked, (city) => { picked = city; });

  let pickedPet = petOf(profile.pet);
  renderPetPicker(pickedPet, (pet) => { pickedPet = pet; syncPreview(pet); });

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
      // 选了另一只就在这一刻按选中的那只重新加载素材；站点闸不重跑——
      // 第 2 步已经对三只都跑过，同一个输入再判一次不会有第二个答案
      const pet = await loadPet(`${pickedPet.dir}pet.json`, pickedPet.dir);
      profile = adoptProfile(profile, {
        name: nameInput.value, cityId: picked.id, petId: pickedPet.id, now: new Date().toISOString(),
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
  if (!window.confirm('重新领养会让这只宠物和它的进度一起消失，确定吗？')) return;
  const res = clearSave();
  if (!res.ok) {
    // 没清掉就别装作清掉了：不刷新，直接说明白
    window.alert('没清掉存档，它还在。换个非无痕窗口、或腾出浏览器存储空间再试。');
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
  // 与线路图同一个做法：点画面就把面板收起来
  closeShare();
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
shareBtn.addEventListener('click', openShare);
shareClose.addEventListener('click', closeShare);


window.addEventListener('keydown', (ev) => {
  if (game) game.handleKey(ev.key);
});
