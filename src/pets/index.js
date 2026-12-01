// 宠物这一层：一只宠物 = 一个素材目录（pet.json + 五张姿态图），目录名就是 id。
//
// 加一只宠物 = 在 assets/pets/ 下新增一个目录 + 在 PETS 里加一行。
//
// 名字存两份（注册表与 pet.json）是故意的：领养卡要在加载任何一只素材之前就显示
// 三只的名字，而那时手里只有注册表；pet.json 的 name 是管线产物。两处一致由
// assertPetPoses 守，不靠人记。

/** 五套姿态：走、背对、坐、睡、开心。缺一套，游戏里那个姿态就画不出来 */
export const PET_POSES = ['base', 'back', 'sit', 'sleep', 'happy'];

/** 体型系数的合法区间：再小就只剩一条影子，再大就顶出地面带 */
export const SIZE_MIN = 0.3;
export const SIZE_MAX = 1.5;

/** 全部宠物，顺序即注册顺序。第一只是默认宠物（老存档没有 pet 字段时就是它） */
export const PETS = [
  { id: 'cat', name: '橘白猫', dir: 'assets/pets/cat/' },
  { id: 'dog', name: '柯基', dir: 'assets/pets/dog/' },
  { id: 'bird', name: '胖鸽子', dir: 'assets/pets/bird/' },
];

export const DEFAULT_PET = PETS[0];

/** 按 id 取宠物；没有这个 id（含老存档的 null）就落默认宠物，不判坏档 */
export function petOf(id) {
  return PETS.find((p) => p.id === id) ?? DEFAULT_PET;
}

/**
 * 领养卡上那只的大图与文案：大图取它的 base 姿态，标题与 alt 都跟着名字走。
 * 抽成纯函数，是为了让「点了鸽子，卡上写的就是鸽子」这件事能脱开 DOM 断言。
 */
export function petCardOf(pet) {
  return {
    src: `${pet.dir}base.png`,
    alt: `一只${pet.name}`,
    title: `有只${pet.name}在街上等你`,
  };
}

/**
 * 只读注册表里每只的 pet.json，**不解图**：解图留给玩家真正要的那只
 * （loadPet 会逐姿态 img.decode()，三只一起解就是 15 张图挡在首帧前面）。
 *
 * read 可以换成本地读盘（用例这么用）；默认走浏览器里的 fetch，读不到的失败
 * 消息与 loadPet 那句一致，出同一条失败面板。
 */
export async function loadPetTable(read = readJson) {
  return Promise.all(
    PETS.map(async (pet) => ({ ...pet, json: await read(`${pet.dir}pet.json`) })),
  );
}

async function readJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`读不到 ${url}：HTTP ${res.status}`);
  return res.json();
}

/**
 * 三份 pet.json 的数据闸，在解图之前跑。逐只检查：
 *   1. 五套姿态都在结构里，且各自的 .png 在盘（.webp 是管线输入，游戏不读它）
 *   2. 注册表的 name 与 json.name 一致
 *   3. size 存在且在 SIZE_MIN–SIZE_MAX 之间；reference 指向存在的姿态、且该姿态 scale 为 1
 *
 * exists 是异步探针：浏览器没有同步的「文件在不在」，main.js 传 HEAD 那么一发，
 * 用例传 existsSync 包一层，两边同一个签名，所以整条闸是 await 的。
 *
 * size 缺失直接抛、**不按 1 兜底**：管线重跑会丢这个字段（它只带
 * id／name／reference／poses），兜底就把鸽子悄悄抹平成猫的大小，而画面看起来
 * 完全正常——用例全绿、只有把三只并排看才看得出来。
 */
export async function assertPetPoses(table, exists) {
  // 先把三只的十五个姿态路径摊平，再一次性发探针：浏览器里逐个 await 就是十五个往返
  const checks = [];
  for (const entry of table) {
    // ?. 只保护键、不保护底：pet.json 读到 null 时 entry.json.poses 会抛一个不点名的
    // TypeError，而这条闸的规矩是消息里点名到哪只、哪个文件
    if (!entry.json || typeof entry.json !== 'object') {
      throw new Error(
        `「${entry.name}」(#${entry.id}) 的 ${entry.dir}pet.json 不是一个对象，读出来是 ${String(entry.json)}。`,
      );
    }
    for (const key of PET_POSES) {
      const pose = entry.json.poses?.[key];
      if (!pose) throw new Error(`「${entry.name}」(#${entry.id}) 的 pet.json 里没有 ${key} 姿态。`);
      checks.push({ entry, key, path: `${entry.dir}${pose.file}` });
    }
  }
  const present = await Promise.all(checks.map((c) => exists(c.path)));
  for (const [i, check] of checks.entries()) {
    if (present[i]) continue;
    const { entry, key, path } = check;
    throw new Error(
      `「${entry.name}」(#${entry.id}) 缺姿态图 ${key}：${path} 不在盘，游戏里这个姿态画不出来。`,
    );
  }

  for (const entry of table) {
    const { id, name, dir, json } = entry;
    const label = `「${name}」(#${id})`;

    if (json.name !== name) {
      throw new Error(
        `宠物的名字对不上：注册表写「${name}」，${dir}pet.json 写「${json.name}」`
        + '——卡片上是一个名字，进游戏又是另一个。',
      );
    }

    if (typeof json.size !== 'number' || !Number.isFinite(json.size)) {
      throw new Error(
        `${label} 的 pet.json 没有 size（体型系数）：管线重跑会把它丢掉，缺了不许按 1 兜底`
        + '——兜底会让它悄悄变成猫的大小，而画面看起来完全正常。',
      );
    }
    if (json.size < SIZE_MIN || json.size > SIZE_MAX) {
      throw new Error(`${label} 的 size=${json.size} 超出 ${SIZE_MIN}–${SIZE_MAX}，量错了或写错了。`);
    }

    const refKey = json.reference || 'base';
    const ref = json.poses?.[refKey];
    if (!ref) {
      throw new Error(`${label} 的 reference 指向「${refKey}」，但 pet.json 里没有这个姿态。`);
    }
    if (ref.scale !== 1) {
      throw new Error(
        `${label} 的 reference 姿态「${refKey}」的 scale 是 ${ref.scale}，应为 1`
        + '——比例修正以基准姿态为参照，它自己再缩放就没了参照。',
      );
    }
  }
}
