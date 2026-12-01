import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  CITIES, DEFAULT_CITY, cityOf, assertUniqueSceneIds,
} from '../../src/scene/cities/index.js';
import { emptyProfile, normalizeProfile } from '../../src/game/save.js';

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
