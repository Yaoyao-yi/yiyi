// 城这一层：一个城 = 一张注册表里的一个数据档，城里有若干场景。
//
// 加一座城 = 在 cities/ 下新增一个数据档 + 在 CITIES 里加一行。场景的顺序
// 就是左右换图的顺序，别的代码不需要认识「城」这个字。
//
// 场景 id 必须全局唯一：存档里的到访次数按「场景id:点位id」记，
// 两座城各有一个叫 mouth 的场景，玩家的进度就串成一份了。

import { jingxiang } from './jingxiang.js';
import { tikan } from './tikan.js';
import { hebu } from './hebu.js';
import { huanxian } from './huanxian.js';

/** 全部城，顺序即注册顺序。第一座是默认城 */
export const CITIES = [jingxiang, tikan, hebu, huanxian];

export const DEFAULT_CITY = CITIES[0];

/** 按 id 取城；没有这个 id（含老存档的 null）就落默认城，不判坏档 */
export function cityOf(id) {
  return CITIES.find((c) => c.id === id) ?? DEFAULT_CITY;
}

/**
 * 行程线四站：按注册顺序给出每座城的名字与三态（去过／没去过／当前），给分享图用。
 *
 * `currentCityId` 不要求已解析：`null`（老存档）与不认识的 id 都落默认城，与 `cityOf` 同一条口径。
 * 不这么做，老存档会画出四个黑点、一个当前站都没有，而同一张图上方那行字写的却是「井巷」。
 * 当前城永远算去过：`cities` 缺了当空数组时，图上也得有一座亮的。
 */
export function stopsOf(cities, currentCityId) {
  const currentId = cityOf(currentCityId).id;
  return CITIES.map((c) => ({
    id: c.id,
    name: c.name,
    visited: cities.includes(c.id) || c.id === currentId,
    current: c.id === currentId,
  }));
}

/**
 * 城的 id 唯一性闸：城 id 是存档里「在哪座城」那个值，重名时 cityOf 静默取第一座。
 *
 * 与场景 id 那条分开写：两条锁的不是同一个键，撞了要分别点名，否则修的人分不清该改哪一份数据。
 */
export function assertUniqueCityIds(cities) {
  const seen = new Set();
  for (const city of cities) {
    if (seen.has(city.id)) {
      throw new Error(
        `城的 id 重复：「${city.id}」在注册表里出现了两次。`
        + '存档按城的 id 记「在哪座城」，重名时读存档只会取到第一座，玩家会被送回错的城。',
      );
    }
    seen.add(city.id);
  }
}

/**
 * 场景 id 唯一性闸：数据里两个场景重名就抛，消息点名撞在哪两处、后果是什么。
 *
 * 调用点在 main.js 的启动流程里（与素材加载同一条失败路径），所以数据写错时
 * 玩家看到的是那块失败面板，而不是黑屏或一路带着串掉的进度玩下去。
 * 这里不合并、不改名：数据事故必须显式失败，静默合并等于把事故变成一次成功启动。
 */
export function assertUniqueSceneIds(cities) {
  const seen = new Map();
  for (const city of cities) {
    for (const scene of city.scenes) {
      const taken = seen.get(scene.id);
      if (taken) {
        throw new Error(
          `场景 id 重复：「${scene.id}」在「${taken.city}」的「${taken.scene}」和`
          + `「${city.name}」的「${scene.name}」里各有一份。`
          + '存档按「场景id:点位id」记到访次数，重名会把两座城的进度串成一份。',
        );
      }
      seen.set(scene.id, { city: city.name, scene: scene.name });
    }
  }
}
