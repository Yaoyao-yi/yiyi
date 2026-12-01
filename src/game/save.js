/**
 * 存档：localStorage 里一个 JSON。Game 本身不碰存储，只通过入参和回调进出，
 * 这样集成用例能用内存里的假存档驱动，不需要浏览器环境。
 *
 * 四条规矩（设计档 9.2）：
 * - 没有存档 = 正常首次，走领养流程；
 * - 解析失败 / 字段不对 / 版本不认识 = 原文搬到 broken 键再从空档开始，不静默丢数据；
 * - 写失败 = 返回 ok:false，由界面提示「存不住进度」，游戏继续跑；
 * - 后加的字段（picked、city、pet、cities）缺了按「没记过」处理，不判坏档——宽容的是「缺」，不是「写错」。
 */

export const SAVE_KEY = 'petcity.save.v1';
export const BROKEN_KEY = 'petcity.save.broken';
export const SAVE_VERSION = 1;
export const DEFAULT_NAME = '团子';
export const NAME_MAX = 8;

export function emptyProfile() {
  return {
    v: SAVE_VERSION, name: '', adoptedAt: null, visits: {}, mood: 50, walked: 0,
    picked: [], city: null, pet: null, cities: [],
  };
}

/** 名字规则：去首尾空白、截到 8 字、留空用默认名。截断而不报错——输入框就在眼前 */
export function normalizeName(raw) {
  return String(raw ?? '').trim().slice(0, NAME_MAX) || DEFAULT_NAME;
}

export function isAdopted(profile) {
  return Boolean(profile && typeof profile.name === 'string' && profile.name.trim());
}

/**
 * 领养：把玩家填的名字、选中的城与选中的宠物并进档案，不落盘。
 *
 * 单独抽出来，是为了让「卡片上点的那座城／那只宠物 → 存档里那个值」这一步能被用例直接跑。
 * 留在 main.js 里的话只能验到「落档那半边」，写成 picked.name 也照样绿。
 */
export function adoptProfile(profile, { name, cityId, petId, now }) {
  return {
    ...profile,
    name: normalizeName(name),
    adoptedAt: now,
    city: cityId,
    pet: petId ?? null,
    // 领养必然写下第一座城：行程线上从这一刻起就有一座亮着
    cities: [cityId],
  };
}

/**
 * 换城到站：把目的地追加进「去过哪几座城」。
 *
 * 就地改，与 transit.js 那行 `game.profile.city = dest.id` 同一个写法：调用点拿的是 Game
 * 手里那份 profile，返回新对象的话落档的还是旧档。已经在数组里就不加——来回换城会重复，
 * 而行程线按「在不在数组里」算去过，重复项不影响画面，只让存档越积越脏。
 *
 * `profile.cities` 必须已经是数组：由 `emptyProfile()` 与 `normalizeProfile()` 保证。
 * 这里不写 `?? []` 兜底——拿默认值盖住缺字段，会让本该在写入口当场报的错，
 * 拖到过场中途才炸。
 */
export function pushCity(profile, cityId) {
  if (!profile.cities.includes(cityId)) profile.cities.push(cityId);
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** 校验并修正一份解出来的存档；任何一处不合规就返回 null，交给调用方当坏档处理 */
export function normalizeProfile(raw) {
  if (!isPlainObject(raw)) return null;
  if (raw.v !== SAVE_VERSION) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (raw.adoptedAt !== null && typeof raw.adoptedAt !== 'string') return null;
  if (!isPlainObject(raw.visits)) return null;
  if (typeof raw.mood !== 'number' || !Number.isFinite(raw.mood)) return null;
  if (typeof raw.walked !== 'number' || !Number.isFinite(raw.walked)) return null;
  // picked 是后加的字段：缺了当「都没捡」，不判坏档。加了字段不该让老玩家丢猫
  if (raw.picked !== undefined && !Array.isArray(raw.picked)) return null;
  // city 同理：缺了当「没记过」，落默认城；写了就得是字符串，类型不对仍算坏档
  if (raw.city !== undefined && raw.city !== null && typeof raw.city !== 'string') return null;
  // pet 与 city 同一条口径：缺了当「没记过」，落默认宠物；不认识的 id 由 petOf 落默认
  if (raw.pet !== undefined && raw.pet !== null && typeof raw.pet !== 'string') return null;
  // cities 与 picked 同一条口径：缺了当「没走过任何城」，不判坏档；不是数组仍算坏档
  if (raw.cities !== undefined && !Array.isArray(raw.cities)) return null;

  const visits = {};
  for (const [id, n] of Object.entries(raw.visits)) {
    if (!Number.isInteger(n) || n < 0) return null;
    visits[id] = n;
  }

  const picked = Array.isArray(raw.picked) ? raw.picked : [];
  if (picked.some((id) => typeof id !== 'string')) return null;

  // 不认识的城 id 原样留着：删掉就毁掉唯一的还原线索，绘制时按注册表匹配，不认识的自然不出现
  const cities = Array.isArray(raw.cities) ? raw.cities : [];
  if (cities.some((id) => typeof id !== 'string')) return null;

  return {
    v: SAVE_VERSION,
    name: raw.name.trim().slice(0, NAME_MAX),
    adoptedAt: raw.adoptedAt,
    visits,
    mood: Math.min(100, Math.max(0, Math.round(raw.mood))),
    walked: Math.max(0, raw.walked),
    picked: [...new Set(picked)],
    city: typeof raw.city === 'string' ? raw.city : null,
    pet: typeof raw.pet === 'string' ? raw.pet : null,
    cities: [...cities],
  };
}

/**
 * 读存档。kind：
 *   'ok'      读到了，profile 可用
 *   'none'    没有存档（首次，或坏档已归档后重新开始）
 *   'broken'  存档坏了，原文已搬到 BROKEN_KEY
 *   'nostore' 浏览器不给用 localStorage
 */
export function readSave(storage = safeStorage()) {
  if (!storage) return { kind: 'nostore', profile: emptyProfile() };

  let raw;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return { kind: 'nostore', profile: emptyProfile() };
  }
  if (raw == null) return { kind: 'none', profile: emptyProfile() };

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    archiveBroken(storage, raw);
    return { kind: 'broken', profile: emptyProfile() };
  }

  const profile = normalizeProfile(parsed);
  if (!profile) {
    archiveBroken(storage, raw);
    return { kind: 'broken', profile: emptyProfile() };
  }
  return { kind: 'ok', profile };
}

/** 坏档不直接删：原文搬到 broken 键，还能人工捞回来。直接删等于把玩家的猫丢了 */
function archiveBroken(storage, raw) {
  try {
    storage.setItem(BROKEN_KEY, raw);
    storage.removeItem(SAVE_KEY);
  } catch {
    // 搬不动就把原文留在原地，下次读到还会再走一次坏档处理
  }
}

export function writeSave(profile, storage = safeStorage()) {
  if (!storage) return { ok: false, reason: 'no-storage' };
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(profile));
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: String(err && err.message ? err.message : err) };
  }
}

/** 清档。返回 { ok }：没清掉要说得出来，否则玩家点完「重新领养」看到的还是同一个档 */
export function clearSave(storage = safeStorage()) {
  if (!storage) return { ok: false, reason: 'nostore' };
  try {
    storage.removeItem(SAVE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'write' };
  }
}

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    // 隐私模式下访问 localStorage 本身可能抛
    return null;
  }
}
