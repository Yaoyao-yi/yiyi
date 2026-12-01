// 发布包组装：把运行期真正要用的档拷进 dist/，拷完就地对产物跑三道闸。
//
// 用法：
//   node tools/pack-dist.mjs            清空并重建 dist/，跑三道闸，打印四组档数与字节
//   node tools/pack-dist.mjs --check    只跑闸，不重建、不删除任何档（对已建成的 dist/ 用）
//
// 拷贝清单从注册表来，不从盘上扫：宠物认 src/pets/index.js 的 PETS，
// 背景认 src/scene/cities/index.js 的 CITIES。照盘上扫的话，注册表里删掉的
// 一只宠物、一座城，它的素材仍会进包，而三道闸一条也拦不住。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PETS } from '../src/pets/index.js';
import { CITIES } from '../src/scene/cities/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

/** 固定入口两档。.nojekyll 是空档：让 GitHub Pages 跳过 Jekyll 构建 */
const ENTRY_FILES = ['index.html', '.nojekyll'];

/** dist 相对路径（一律正斜杠）→ 本机绝对路径 */
function distPath(rel) {
  return path.join(DIST, ...rel.split('/'));
}

function fileInDist(rel) {
  const full = distPath(rel);
  return fs.existsSync(full) && fs.statSync(full).isFile();
}

/** 递归列出 dir 下满足 accept 的档（绝对路径） */
function walkFiles(dir, accept) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, accept));
    else if (entry.isFile() && accept(entry.name)) out.push(full);
  }
  return out;
}

/** 仓内档 → dist/，目录不存在就建。源档缺失时点名，不抛一个光秃秃的 ENOENT */
function copyInto(rel) {
  const from = path.join(ROOT, ...rel.split('/'));
  const to = distPath(rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try {
    fs.copyFileSync(from, to);
  } catch (err) {
    throw new Error(`组装失败：${rel} 在仓里不存在（${err.code}），拷不进 dist/。`);
  }
}

/**
 * 注册表里每张背景图的引用者：image → [{ city, scene }]。
 * 拷贝清单与「引用齐全」「没有死角货」两条闸共用这一个表达式，不各算各的。
 */
export function scenesByImage() {
  const map = new Map();
  for (const city of CITIES) {
    for (const scene of city.scenes) {
      if (!map.has(scene.image)) map.set(scene.image, []);
      map.get(scene.image).push({ city: city.name, scene: scene.name });
    }
  }
  return map;
}

/** 读源里的 pet.json；读不出或没有 poses 对象就点名，别让包悄悄少五张图 */
function readPetJson(pet) {
  const rel = `${pet.dir}pet.json`;
  let json;
  try {
    json = JSON.parse(fs.readFileSync(path.join(ROOT, ...rel.split('/')), 'utf8'));
  } catch (err) {
    throw new Error(
      `组装失败：读不到或解析不了 ${rel}（${err.message}）——「${pet.name}」(#${pet.id}) 的素材清单在这份档里。`,
    );
  }
  if (!json.poses || typeof json.poses !== 'object') {
    throw new Error(`组装失败：${rel} 里没有 poses 对象——「${pet.name}」的五张姿态图不知道该拷哪几张。`);
  }
  return { rel, json };
}

/**
 * 组装：
 *   入口    index.html + 空档 .nojekyll
 *   代码    src/**\/*.js 全量（模块图不是数据，扫盘即全）
 *   背景    每座城 scenes[*].image 去重
 *   宠物    PETS 每只的 pet.json + 它 poses[*].file 指的图
 */
function build() {
  // 从空目录起建：不删就留下上一版删掉的场景图、换掉的宠物图，
  // 而三道闸只管「缺了没有」与两条禁物，多出来的孤儿档它不认识。
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  for (const rel of ENTRY_FILES) {
    if (rel === '.nojekyll') fs.writeFileSync(distPath(rel), '');
    else copyInto(rel);
  }

  for (const full of walkFiles(path.join(ROOT, 'src'), (name) => name.endsWith('.js'))) {
    const rel = path.relative(ROOT, full).split(path.sep).join('/');
    copyInto(rel);
  }

  for (const image of scenesByImage().keys()) copyInto(image);

  for (const pet of PETS) {
    const { rel, json } = readPetJson(pet);
    copyInto(rel);
    for (const [key, pose] of Object.entries(json.poses)) {
      if (!pose || typeof pose.file !== 'string') {
        throw new Error(`组装失败：${rel} 的 poses.${key} 没有 file 字段——这张姿态图不知道该拷哪个档。`);
      }
      copyInto(`${pet.dir}${pose.file}`);
    }
  }
}

/** 闸失败：点名是哪一条闸、哪些档、后果是什么（与 assertUniqueSceneIds 同一个形状） */
function gateFail(name, headline, rows) {
  throw new Error(`【${name}闸】${headline}\n${rows.join('\n')}`);
}

/** 读 dist 里的 JSON；坏档也算引用不齐——数据坏了和缺档一样，游戏起不来 */
function readDistJson(rel, label) {
  try {
    return JSON.parse(fs.readFileSync(distPath(rel), 'utf8'));
  } catch (err) {
    gateFail('引用齐全', `${label} 读不出来（${err.message}）——游戏拿不到这份数据。`, [`- ${rel}`]);
  }
}

/** 一份模块里的相对 import 说明符（含多行 import {...} from './x.js'） */
export function importsOf(source) {
  const specs = [];
  const patterns = [
    // 具名、星号、默认、默认＋具名（import Foo, { bar } from）都要认：
    // 只认前三种的话，哪天有人改成默认导入，这条来源就静默不认识那个依赖了
    /\bimport\s*(?:[\w$]+\s*,\s*)?(?:\{[^}]*\}|\*\s*as\s+[\w$]+|[\w$]+)?\s*from\s*(['"])([^'"]+)\1/g,
    /\bimport\s*(['"])([^'"]+)\1/g,
    // export * as ns from './x.js' 也是一种再导出，星号后面可能跟着 as 子句
    /\bexport\s*(?:\{[^}]*\}|\*(?:\s*as\s+[\w$]+)?)\s*from\s*(['"])([^'"]+)\1/g,
  ];
  for (const re of patterns) {
    for (const match of source.matchAll(re)) specs.push(match[2]);
  }
  return specs;
}

/** 从 dist/src/main.js 起步把 import 图走一遍，相对路径逐档记进 need */
function walkImportGraph(need) {
  const queue = ['src/main.js'];
  const seen = new Set();
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    let source;
    try {
      source = fs.readFileSync(distPath(rel), 'utf8');
    } catch {
      continue; // 缺档已由引用它的那一侧点名，这里没有更多可读的
    }
    for (const spec of importsOf(source)) {
      if (!spec.startsWith('.')) continue; // 裸模块名不是浏览器能直接取的本仓档，不归这条闸管
      const dep = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      need(dep, `${rel} 的 import`);
      queue.push(dep);
    }
  }
}

/** dist/src/**\/*.js 里写死的 assets/... 字面量 */
function scanAssetLiterals(need) {
  for (const full of walkFiles(distPath('src'), (name) => name.endsWith('.js'))) {
    const rel = path.relative(DIST, full).split(path.sep).join('/');
    const source = fs.readFileSync(full, 'utf8');
    const re = /(['"`])(assets\/[^'"`\n]*)\1/g;
    for (const match of source.matchAll(re)) {
      const literal = match[2];
      // 尾斜杠是目录前缀（如 PETS 的 dir），具体档由 pet.json 与姿态清单点名；
      // 带 ${} 的是运行时拼出来的，不是字面量
      if (literal.endsWith('/') || literal.includes('${')) continue;
      need(literal, `${rel} 里的 assets/ 字面量`);
    }
  }
}

/**
 * 闸一：引用齐全。五处来源拼出路径、再加两个入口档，逐个到 dist/ 里找，缺的**一次列全**——
 * 缺档往往成批出现（忘了拷 .png 就是五张一起缺），报一个改一个要来回跑五趟。
 */
export function checkReferences(sceneRefs) {
  const required = new Map();
  const need = (rel, reason) => {
    if (!required.has(rel)) required.set(rel, new Set());
    required.get(rel).add(reason);
  };

  // 来源一：index.html 的 src／href 属性
  let html = null;
  try {
    html = fs.readFileSync(distPath('index.html'), 'utf8');
  } catch {
    need('index.html', '发布包的入口页');
  }
  if (html !== null) {
    const re = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
    for (const match of html.matchAll(re)) {
      const value = match[1];
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) continue; // 外链、data:、锚点不是包里的档
      need(value.replace(/^\.\//, '').replace(/^\/+/, ''), 'index.html 的属性引用');
    }
  }

  // 入口的另一档：没人引用它，也没有哪条来源会因为它缺了而登记——
  // 手删之后跑 --check 仍全绿，上传后 GitHub Pages 才会去跑 Jekyll
  need('.nojekyll', '发布包的入口档（让 GitHub Pages 跳过 Jekyll）');

  // 来源二：从 dist/src/main.js 起步的 import 图
  walkImportGraph(need);

  // 来源三：dist/src/**\/*.js 里的 assets/... 字面量
  scanAssetLiterals(need);

  // 来源四：每份 pet.json 的 poses[*].file，以及 pet.json 自己
  // （pet.json 的路径在注册表里是 ${pet.dir}pet.json 拼出来的，扫字面量扫不到）
  for (const pet of PETS) {
    const jsonRel = `${pet.dir}pet.json`;
    need(jsonRel, `「${pet.name}」(#${pet.id}) 的 pet.json——路径由注册表 dir 拼出来，字面量扫不到`);
    if (!fileInDist(jsonRel)) continue; // 缺了就在下面统一列，不在这里先断
    const json = readDistJson(jsonRel, `「${pet.name}」(#${pet.id}) 的 pet.json`);
    if (!json.poses || typeof json.poses !== 'object') {
      gateFail('引用齐全', `「${pet.name}」(#${pet.id}) 的 pet.json 没有 poses 对象——五张姿态图无从核对。`, [`- ${jsonRel}`]);
    }
    for (const [key, pose] of Object.entries(json.poses)) {
      if (!pose || typeof pose.file !== 'string') {
        gateFail('引用齐全', `「${pet.name}」(#${pet.id}) 的 pet.json 里 poses.${key} 没有 file 字段——这张姿态图无从核对。`, [`- ${jsonRel}`]);
      }
      need(`${pet.dir}${pose.file}`, `「${pet.name}」(#${pet.id}) 的 ${key} 姿态`);
    }
  }

  // 来源五：每座城 scenes[*].image
  for (const [image, users] of sceneRefs) {
    need(image, users.map((user) => `「${user.city}」的「${user.scene}」场景背景`).join('；'));
  }

  const missing = [];
  for (const [rel, reasons] of [...required.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!fileInDist(rel)) missing.push(`- ${rel} ← ${[...reasons].join('；')}`);
  }
  if (missing.length) {
    gateFail('引用齐全', `dist/ 里缺 ${missing.length} 个运行期档——游戏请求到它们时全是 404：`, missing);
  }
}

/**
 * 闸二：没有死角货。dist/assets/scenes/*.webp 每一张都必须被某座城的 image 引用。
 * 干净构建下不可能红——拷贝集合与这里的引用集合是同一个表达式；它守的是被人手改过的 dist。
 */
export function checkOrphans(sceneRefs) {
  const dir = distPath('assets/scenes');
  if (!fs.existsSync(dir)) return; // 背景目录都没了：缺哪几张由引用齐全闸点名
  const orphans = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.webp')) continue;
    const rel = `assets/scenes/${entry.name}`;
    if (!sceneRefs.has(rel)) orphans.push(rel);
  }
  if (!orphans.length) return;
  gateFail(
    '没有死角货',
    `dist/assets/scenes/ 下 ${orphans.length} 张图没有被任何城引用——上传后永远占着包体，玩家却永远看不到：`,
    orphans.sort().map((rel) => `- ${rel} ← 删掉它，或把它写进某座城的 scenes[*].image`),
  );
}

/** 闸三：没有禁物。dist 下出现 _source 目录、或 assets/pets/** 下的 .webp，就抛 */
export function checkForbidden() {
  const bad = [];
  const walk = (dirRel) => {
    let entries;
    try {
      entries = fs.readdirSync(dirRel ? distPath(dirRel) : DIST, { withFileTypes: true });
    } catch (err) {
      // 读不到就是判不了。这里若默默 return，闸会绿着通过一个它根本没读过的子树——
      // 它守的正是 _source 原图与宠物 .webp，绿必须是「看过了、没有」
      gateFail('没有禁物', `读不到 dist 下的 ${dirRel || '.'}（${err.code}）——这一支有没有禁物判不了：`, [
        `- dist/${dirRel || '.'} ← 让这个目录可读后重跑 --check`,
      ]);
    }
    for (const entry of entries) {
      const rel = dirRel ? `${dirRel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name === '_source') {
          bad.push(`- ${rel}/ ← 原图留档目录：体积大，游戏一张都不读，上传时白白拖慢包`);
          continue;
        }
        walk(rel);
      } else if (
        entry.isFile()
        && rel.startsWith('assets/pets/')
        && entry.name.toLowerCase().endsWith('.webp')
      ) {
        bad.push(`- ${rel} ← 管线输入：pet.json 的姿态文件是 .png，游戏只读 .png`);
      }
    }
  };
  walk('');
  if (bad.length) {
    gateFail('没有禁物', `dist/ 里出现 ${bad.length} 个发布包不该有的东西：`, bad);
  }
}

function runGates() {
  const sceneRefs = scenesByImage();
  checkReferences(sceneRefs);
  checkOrphans(sceneRefs);
  checkForbidden();
}

/** 按 dist 里实际存在的档统计四组档数与字节，打印出来供验收核对 */
function tally() {
  const groups = [];

  groups.push({
    name: '入口',
    files: ENTRY_FILES.map((rel) => ({ rel, size: fs.statSync(distPath(rel)).size })),
  });

  groups.push({
    name: '代码',
    files: walkFiles(distPath('src'), (name) => name.endsWith('.js')).map((full) => ({
      rel: path.relative(DIST, full).split(path.sep).join('/'),
      size: fs.statSync(full).size,
    })),
  });

  groups.push({
    name: '背景',
    files: fs.readdirSync(distPath('assets/scenes'), { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.webp'))
      .map((entry) => ({
        rel: `assets/scenes/${entry.name}`,
        size: fs.statSync(distPath(`assets/scenes/${entry.name}`)).size,
      })),
  });

  const pets = [];
  for (const pet of PETS) {
    const jsonRel = `${pet.dir}pet.json`;
    pets.push({ rel: jsonRel, size: fs.statSync(distPath(jsonRel)).size });
    const json = JSON.parse(fs.readFileSync(distPath(jsonRel), 'utf8'));
    for (const pose of Object.values(json.poses)) {
      const rel = `${pet.dir}${pose.file}`;
      pets.push({ rel, size: fs.statSync(distPath(rel)).size });
    }
  }
  groups.push({ name: '宠物', files: pets });

  return groups;
}

function fmt(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function report() {
  let totalFiles = 0;
  let totalBytes = 0;
  for (const group of tally()) {
    const bytes = group.files.reduce((sum, file) => sum + file.size, 0);
    totalFiles += group.files.length;
    totalBytes += bytes;
    console.log(`${group.name}  ${String(group.files.length).padStart(2)} 档  ${fmt(bytes).padStart(11)} 字节`);
  }
  console.log(`合计  ${String(totalFiles).padStart(2)} 档  ${fmt(totalBytes).padStart(11)} 字节`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    console.error('用法：node tools/pack-dist.mjs [--check]');
    process.exit(1);
  }
  if (args[0] === '--check') {
    if (!fs.existsSync(DIST)) {
      console.error('dist/ 不存在：--check 只跑闸、不重建，先跑 node tools/pack-dist.mjs 建出来。');
      process.exit(1);
    }
    runGates();
    console.log('三道闸通过（--check：只读，dist/ 未重建、未删除任何档）。');
    return;
  }
  build();
  runGates();
  report();
}

// 只在被当作脚本跑时执行：被 import（给闸补用例）时不该顺手把 dist/ 重建一遍。
// 两个「真身」都过一遍 realpath 再比：路径经过 junction／符号链接时，process.argv[1] 的写法与
// import.meta.url 不一定相同，直接比字符串会让这个入口静默不执行——零输出、退出码 0、dist/ 照旧，
// 那是最难发现的一种「绿」。
const realOrNull = (p) => {
  try {
    return fs.realpathSync(p);
  } catch {
    return null;
  }
};
const selfPath = realOrNull(fileURLToPath(import.meta.url));
const argvPath = process.argv[1] ? realOrNull(path.resolve(process.argv[1])) : null;
if (selfPath && argvPath && selfPath === argvPath) {
  try {
    main();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
