import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync } from 'node:fs';
import {
  CITIES, DEFAULT_CITY, cityOf, assertUniqueCityIds, assertUniqueSceneIds,
} from '../../src/scene/cities/index.js';
import {
  emptyProfile, normalizeProfile, readSave, writeSave, adoptProfile,
} from '../../src/game/save.js';
import { Game, EGG_TEXT } from '../../src/game/game.js';
import { SCENE } from '../../src/scene/scenes.js';

const petData = JSON.parse(
  fs.readFileSync(new URL('../../assets/pets/cat/pet.json', import.meta.url), 'utf8'),
);

// 用例共用的猫：只当数据用，不画也不更新。
// 每次给一只新的——Game 构造里的 placeAt 会写 pet.x/y，共用一只会把上一轮的坐标带到下一轮，
// 而它默认的 540/1690 恰好就等于开局出生点，将来写出生点用例会拿到一个「看起来对」的假值。
function newPet() {
  return {
    data: petData,
    images: {},
    x: NaN,
    y: NaN,
    pose: 'base',
    facing: 1,
    bobY: 0,
    get refPose() {
      return this.data.poses[this.data.reference || 'base'];
    },
  };
}

// 城这一层的两条：场景 id 唯一性闸真会拦，老存档不因多了「城」被判坏档。
// 存档里的到访次数按「场景id:点位id」记（见 game.js 的 flatten），
// 所以场景 id 一旦跨城撞车，玩家的进度就串成一份——这是业务错误，必须显式失败。

test('CITY 1-1 两个场景重名时必须抛，消息点名两处；不重名则正常进井巷巷口', () => {
  // 注册表本身干净：井巷一座城，三个场景 id 不撞
  assert.doesNotThrow(() => assertUniqueSceneIds(CITIES));

  // 假城：场景 id 与井巷的 mouth 撞车
  const fakeCity = { id: 'fake', name: '假城', scenes: [{ id: 'mouth', name: '巷口' }] };

  assert.throws(
    () => assertUniqueSceneIds([...CITIES, fakeCity]),
    (err) => {
      assert.match(err.message, /mouth/, '消息要点名撞的是哪个场景 id');
      assert.match(err.message, /井巷/, '消息要点名第一处');
      assert.match(err.message, /假城/, '消息要点名第二处');
      assert.match(err.message, /串成一份/, '消息要说出后果');
      return true;
    },
  );

  // 改成不重名：闸放行，默认城第一个场景就是井巷巷口，玩家照常进游戏
  const otherCity = { id: 'other', name: '别城', scenes: [{ id: 'other-mouth', name: '巷口' }] };
  assert.doesNotThrow(() => assertUniqueSceneIds([...CITIES, otherCity]));
  assert.doesNotThrow(() => assertUniqueCityIds(CITIES));

  // 城的 id 也是存档里的键（「在哪座城」），重名时 cityOf 会静默取第一座：
  // 玩家点的是第二座，读回来却进了第一座，得单独拦
  assert.throws(
    () => assertUniqueCityIds([...CITIES, { id: 'tikan', name: '又一座梯坎', scenes: [] }]),
    /城的 id 重复：「tikan」/,
    '两座城共用一个 id，该抛而不是静默取第一座',
  );

  const city = cityOf(null);
  assert.equal(city, DEFAULT_CITY);
  assert.equal(city.id, 'jingxiang');
  assert.equal(city.scenes[0].id, 'mouth');
  assert.equal(city.scenes[0].name, '巷口');
});

test('CITY 1-2 老存档没有 city 不判坏档、落在井巷；带 city 原样读回；不认识的城落默认城', () => {
  // 上一版存档：没有 city 字段，但有名字与到访次数
  const oldSave = {
    v: 1,
    name: '团子',
    adoptedAt: '2026-11-20T10:00:00.000Z',
    visits: { 'mouth:wall': 3, 'mid:door': 1 },
    mood: 72,
    walked: 1234,
    picked: ['feather'],
  };

  const kept = normalizeProfile(oldSave);
  assert.ok(kept, '老存档不该因为多了 city 这道校验被判坏档');
  assert.equal(kept.city, null);
  assert.equal(kept.name, '团子');
  assert.equal(kept.visits['mouth:wall'], 3, '到访次数原样留着，猫的进度还在原位');
  assert.equal(cityOf(kept.city).id, 'jingxiang', '没记过城的档落在井巷');
  assert.equal(cityOf(kept.city).scenes[0].id, 'mouth');

  // 新存档已经记了城：原样读回
  const withCity = normalizeProfile({ ...oldSave, city: 'jingxiang' });
  assert.equal(withCity.city, 'jingxiang');

  // 城名不在注册表里（比如城被改名、或数据写错）：落默认城，不抛
  const unknown = normalizeProfile({ ...oldSave, city: 'atlantis' });
  assert.ok(unknown, '不认识的城名不该判坏档');
  assert.equal(cityOf(unknown.city).id, 'jingxiang');

  // 类型不对仍算坏档：与 picked 同一套规矩，宽容的是「缺」，不是「写错」
  assert.equal(normalizeProfile({ ...oldSave, city: 5 }), null);
  assert.equal(emptyProfile().city, null);
});

test('CITY 1-3 每座城都有名字，名字不重，第一个场景的图在盘：选城卡片照这个渲染', () => {
  // 选城卡片上一座城一张缩略图，图取的就是该城第一个场景；名字用来分辨哪座是哪座。
  // 任何一项缺了，玩家看到的是一张破图或两个一样的名字，点下去就进了错城
  assert.ok(CITIES.length >= 4, '需求是三四座城');

  const seen = new Set();
  for (const city of CITIES) {
    assert.equal(typeof city.id, 'string');
    assert.ok(city.name && city.name.trim(), `${city.id} 没有名字，卡片上分辨不出`);
    assert.ok(!seen.has(city.name), `城名「${city.name}」重了，卡片上分不清`);
    seen.add(city.name);

    const first = city.scenes[0];
    assert.ok(first && first.name, `${city.id} 第一个场景没有名字`);
    assert.ok(
      existsSync(new URL(`../../${first.image}`, import.meta.url)),
      `${city.id} 的缩略图 ${first.image} 不在盘，卡片上会是一张破图`,
    );
  }
});

test('CITY 1-4 每座城有自己的彩蛋句：集齐时说这座城的那句，不是别城的', () => {
  // 井巷那句是上一版就有的固定文案；改成按城取用之后，它必须原样保留——
  // 老存档、老街景的玩家看到的字不该因为「支持了多城」而变
  assert.equal(EGG_TEXT, '这条巷子让我走遍了。');

  const seen = new Set();
  for (const city of CITIES) {
    assert.ok(
      typeof city.egg === 'string' && city.egg.trim(),
      `${city.id} 没有彩蛋句，集齐时弹出来是个空气泡`,
    );
    assert.ok(!seen.has(city.egg), `彩蛋句「${city.egg}」在两座城里重复，走遍一座会用另一座的话`);
    seen.add(city.egg);
    assert.equal(cityOf(city.id).egg, city.egg, '按 id 取城要能取到它自己那句');
  }

  // 接线：Game 按玩家所在城取句，而不是永远说井巷那句
  const inTikan = new Game({
    ctx: null, W: SCENE.w, H: SCENE.h, pet: newPet(),
    scenes: cityOf('tikan').scenes,
    profile: { ...emptyProfile(), city: 'tikan' },
  });
  assert.equal(inTikan.eggText, cityOf('tikan').egg, '站在梯坎，走遍时该说梯坎那句');

  // 没有 city 的老存档落在井巷，说的还是原来那句
  const oldSave = new Game({ ctx: null, W: SCENE.w, H: SCENE.h, pet: newPet(), profile: emptyProfile() });
  assert.equal(oldSave.eggText, EGG_TEXT);
});

test('CITY 1-5 选哪座城，就从那座城的第一张图进门', () => {
  // 卡片上的缩略图和进城看到的是同一张；玩家从巷口／坡底／桥头／街角进门，
  // 不是从尽头。顺序写反了，人一进去就站在巷子末端，往回走得走三张图
  const ENTRY_SCENE = {
    jingxiang: 'mouth',
    tikan: 'stairs',
    hebu: 'bridgehead',
    huanxian: 'corner',
  };

  for (const city of CITIES) {
    const first = city.scenes[0];
    assert.equal(
      first.id,
      ENTRY_SCENE[city.id],
      `${city.id} 进城第一张是 ${first.id}，应该是 ${ENTRY_SCENE[city.id]}`,
    );

    // 接线：Game 拿 city.scenes 起来时就停在这张上，不是第二张
    const g = new Game({
      ctx: null, W: SCENE.w, H: SCENE.h, pet: newPet(),
      scenes: city.scenes,
      profile: { ...emptyProfile(), city: city.id },
    });
    assert.equal(g.sceneIndex, 0, `${city.id} 进城应从第一个场景开始`);
    assert.equal(g.scene, first, `${city.id} 进城第一张不是它的第一个场景`);
    assert.equal(g.scene.image, first.image, `${city.id} 进城的图与卡片缩略图不是同一张`);
  }
});

test('CITY 1-6 选的城写进存档：刷新之后还在那座城', () => {
  // 选城的持久化那一半。牌子上点了环线，写进去的必须还是环线：
  // 写成别的城或干脆没写，刷新时 cityOf(null) 把人送回井巷，
  // 玩家以为自己选的那一下白点了——而进城那一刻看起来完全正常
  const mem = new Map();
  const store = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, v); },
    removeItem: (k) => { mem.delete(k); },
  };

  const saved = [];
  const g = new Game({
    ctx: null, W: SCENE.w, H: SCENE.h, pet: newPet(),
    scenes: cityOf('huanxian').scenes,
    profile: { ...emptyProfile(), name: '阿环', city: 'huanxian' },
    onSave: (p) => { saved.push({ ...p }); return { ok: true }; },
  });

  // 捡到东西、走到点位、坐下睡都走这条落档路，随便触发一次
  // （心情上涨本身也会落一次，所以这里只要求「落了档」并看最后一次）
  g._trigger('这里背风。', 1);

  assert.ok(saved.length >= 1, '该落一次档，一次也没发生');
  const payload = saved.at(-1);
  assert.equal(payload.city, 'huanxian', '写进存档的城不是卡片上选中的那座');

  // 再走一遍真正的存档层，确认序列化往返不把城弄丢
  assert.deepEqual(writeSave(payload, store), { ok: true });
  const back = readSave(store);
  assert.equal(back.kind, 'ok', '领养后写进去的存档读不回来');
  assert.equal(back.profile.city, 'huanxian', '存档往返把「在哪座城」弄丢了');
  assert.equal(cityOf(back.profile.city).id, 'huanxian', '刷新时按这个值取城，要取回环线');

  // 卡片上选城那一步本身：main.js 调的就是这个纯函数。
  // 不验它的话，把 city 写成 picked.name（「环线」）也能骗过上面所有断言——
  // 那份存档在 Game 里看着完全正常，只是刷新之后人回到了井巷
  const fresh = adoptProfile(emptyProfile(), {
    name: '  阿环  ', cityId: 'huanxian', now: '2026-12-01T00:00:00.000Z',
  });
  assert.equal(fresh.city, 'huanxian', '领养时写进档案的城应是卡片上那座城的 id');
  assert.equal(fresh.name, '阿环', '名字照样去首尾空白');
  assert.equal(fresh.adoptedAt, '2026-12-01T00:00:00.000Z');
  assert.equal(cityOf(fresh.city).id, 'huanxian');
  // 不改入参：档案是整份替换的，不是就地改
  assert.equal(emptyProfile().city, null);
});

test('CITY 1-7 每个场景的左右入口都朝着对面：往右走落左边，往左走落右边', () => {
  // entry.left 是「往左走时落在这张图的哪个点」，所以它在画面右边；
  // 两张写反了，玩家点右边缘换图会落在同一侧，看着像被传送了一下（设计 5.1）
  for (const city of CITIES) {
    for (const sc of city.scenes) {
      const { left, right } = sc.entry;
      assert.ok(
        left.x > right.x,
        `${city.name}·${sc.name} 的左右入口反了：left 在 ${left.x}、right 在 ${right.x}，`
        + '往右走应该落在左边那个点',
      );
    }
  }
});

