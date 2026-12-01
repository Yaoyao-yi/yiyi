// 发布：一条命令把 dist/ 发成本仓的 gh-pages 分支。
//
// 用法：
//   node tools/publish.mjs           重建 dist/、跑三道闸，然后发布成本仓的 gh-pages
//   node tools/publish.mjs --push    同上，再把同一个提交强推到 origin 的 gh-pages
//
//   走 npm 的入口是 package.json 的两条 script：npm run deploy / npm run deploy:push。
//   别写 npm run deploy --push——npm 会把 --push 当成自己的配置项吃掉
//   （它自己会警告 npm warn Unknown cli config "--push"），脚本收到空参数。
//   真这么写了会被下面 rejectSwallowedFlag() 拒下来（它从 npm_config_push 认出这件事），
//   不会静默地只发本地。
//
// 退出码：
//   0  发布完成：gh-pages 已更新；加了 --push 时远端也更新了。屏幕上打出档数与源仓短 sha。
//   1  任何一步没成——打包或闸没过、git 命令失败、--push 但本仓没配 origin、或发布期间
//      源仓分支被动了。--push 又没 origin 时在动手前就拒，一个档都不碰；打包没过时 dist/
//      是残的，但一条都没有发布。本地 gh-pages 先写、远端后写，所以远端那一步失败时，
//      本仓的 gh-pages 已经是新的。
//
// 机制：在系统临时目录起一个一次性的仓，把 dist/ 原样拷进去提交成一条孤儿根提交，
// 再 push 进本仓。写的只有 refs/heads/gh-pages 这一个 ref（模块常量，没有入参能改它），
// 本仓工作树与当前分支一根手指都不碰。每次发布都是新的根提交、与上一次没有共同祖先，
// 所以推的时候带 --force。临时目录用完就删，失败也删。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

/** 发布目标。模块常量：没有入参、没有开关能把它指到别的分支——写错的会是源码分支 */
const REF = 'refs/heads/gh-pages';

/** 提交身份取不到时的兜底：临时仓里没有配置，不显式传的话 commit 直接失败 */
const FALLBACK_AUTHOR = { name: 'publish', email: 'publish@localhost' };

/**
 * 每条 git 都带着的环境：不许它弹任何交互。远端推送是唯一会要凭据的一步，
 * stdin 是丢掉的、也没有 TTY，但 Windows 上的 Git Credential Manager 会弹 GUI 窗口
 * 在那儿等——那就不是「失败退出」，是挂住。和下面关掉 commit.gpgsign 是同一类处理。
 */
const GIT_ENV = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };

function shortSha(sha) {
  return sha.slice(0, 7);
}

/** 路径送给 git 时统一正斜杠——那是 git 自己的路径写法 */
function gitPath(p) {
  return p.split(path.sep).join('/');
}

/** 跑一条 git，返回 stdout（去掉首尾空白）。失败时把命令与 git 自己的话一起带出来 */
function git(cwd, args, label) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: GIT_ENV }).trim();
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error(`${label}：找不到 git——它得在 PATH 上。`);
    const said = String(err.stderr ?? '').trim();
    throw new Error(`${label}：git ${args.join(' ')} 失败（退出码 ${err.status}）${said ? `\n${said}` : ''}`);
  }
}

/** 同 git()，但命令失败时返回 null：用于「取不到就走兜底」这类查询（user.name、origin） */
function gitOrNull(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: GIT_ENV }).trim();
  } catch {
    return null;
  }
}

function parseArgs(argv) {
  const unknown = argv.filter((arg) => arg !== '--push');
  if (unknown.length) {
    throw new Error(`用法：node tools/publish.mjs [--push]\n不认识这些参数：${unknown.join(' ')}`);
  }
  return { push: argv.includes('--push') };
}

/**
 * npm 会把 `npm run deploy --push` 里的 --push 当成自己的配置项吃掉（只留一句 npm warn），
 * 同时把 npm_config_push=true 塞进环境。不拦的话这条命令会静默地只发本地、退出码 0——
 * 人以为推上去了，到 Settings → Pages 才发现没有 gh-pages 可选。这里把它变成一句拒绝。
 *
 * 这层兜底靠的是 npm 导出的 npm_config_push（实现细节）。真正防住这件事的是改用
 * `npm run deploy:push`：那条 script 的 --push 写在 package.json 里，npm 不会去解析它。
 */
function rejectSwallowedFlag(push) {
  if (push || process.env.npm_config_push !== 'true') return;
  throw new Error(
    '拒绝：这条命令里的 --push 被 npm 当成它自己的配置项吃掉了（npm warn Unknown cli config "--push"），\n'
      + '脚本收到的参数是空的——照这样跑会静默地只发本地。改用：npm run deploy:push',
  );
}

/** 跑前记下的东西：分支、sha、工作树快照。跑完拿它复核 */
function readRepoState() {
  // 先确认仓根真是个仓：不是的话后面每条 git 都报一个光秃秃的错误
  git(ROOT, ['rev-parse', '--git-dir'], '读仓根');
  const status = git(ROOT, ['status', '--porcelain'], '读工作树状态');
  return {
    branch: git(ROOT, ['rev-parse', '--abbrev-ref', 'HEAD'], '读当前分支'), // detached 时是 HEAD
    sha: git(ROOT, ['rev-parse', 'HEAD'], '读当前提交'),
    dirty: status !== '',
    status, // 原始快照：跑完逐字比一遍，判「脚本没碰工作树」
  };
}

/** 提交身份：先取本仓的 user.name / user.email，取不到用兜底值 */
function readAuthor() {
  const name = gitOrNull(ROOT, ['config', '--get', 'user.name']);
  const email = gitOrNull(ROOT, ['config', '--get', 'user.email']);
  return { name: name || FALLBACK_AUTHOR.name, email: email || FALLBACK_AUTHOR.email };
}

/** 本仓 origin 的地址；没配就是 null */
function readOrigin() {
  return gitOrNull(ROOT, ['remote', 'get-url', 'origin']) || null;
}

/**
 * 第 1 步：子进程跑 pack。它自己重建 dist/ 并跑三道闸，闸不过就 exit 1——
 * 所以这里只看退出码：非零就一个字都不往下走，不发布一个残包。
 * stdout / stderr 直接接过来：闸报的是哪一条、缺哪个档，原样出现在屏幕上。
 */
function runPack() {
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'tools', 'pack-dist.mjs')], {
      cwd: ROOT,
      stdio: ['ignore', 'inherit', 'inherit'],
    });
  } catch (err) {
    const code = err.status ?? err.signal ?? '未知';
    throw new Error(`打包没过（node tools/pack-dist.mjs 退出码 ${code}）：这一版 dist/ 是残的，${REF} 保持原样。`);
  }
}

/** 递归数一遍目录下的档数（点开头的也算：.nojekyll 是档） */
function countFiles(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) count += countFiles(path.join(dir, entry.name));
    else if (entry.isFile() || entry.isSymbolicLink()) count += 1; // 链接也算一条：git add 会把它当档收进来
  }
  return count;
}

/**
 * 第 2 步前半：dist/ 的内容原样拷进临时仓。目标是 mkdtemp 建好的空目录，内容直接落在仓根、
 * 不多一层。cpSync 连点开头的档一起拷——.nojekyll 就在里面，GitHub Pages 靠它跳过 Jekyll。
 */
function copyDist(tmp) {
  fs.cpSync(DIST, tmp, { recursive: true });
}

/** 多行文本的行数（git ls-files 的读数；空输出是 0 行） */
function countLines(text) {
  return text ? text.split('\n').length : 0;
}

/**
 * 第 2 步后半：临时仓 init + add -A + 一次提交。
 * core.autocrlf 在临时仓里设成 false：行尾归一化发生在 add（把工作树字节写进 index）那一步，
 * 写在 commit 上不起作用——这条分支装的是 dist/ 的字节，不该让本机的行尾转换插一手
 * （这台机子上它是 true；眼下 dist 里没有 CRLF 档，所以今天设不设一个样，将来有 CRLF 档时它是那条「原样」）。
 * commit.gpgsign 也关掉：没有 TTY，签名器会挂在那儿等人输入。
 */
function commitAll(tmp, state, distFiles) {
  const author = readAuthor();
  git(tmp, ['init', '--quiet'], '建临时仓');
  git(tmp, ['config', 'core.autocrlf', 'false'], '关掉临时仓的行尾转换');
  git(tmp, ['add', '-A'], '暂存发布包');

  const staged = countLines(git(tmp, ['ls-files'], '数列暂存的档'));
  if (staged !== distFiles) {
    const why = staged < distFiles
      ? '有档被 .gitignore 之类的东西挡在外面，发出去就会缺'
      : '暂存出来的比 dist/ 还多，有东西被当成档收进来了';
    throw new Error(`发布包不对：dist/ 有 ${distFiles} 档，临时仓暂存了 ${staged} 档——${why}。`);
  }

  const note = state.dirty ? '（工作树有未提交改动）' : '';
  const message = [
    `发布产物：源仓 ${state.branch}@${shortSha(state.sha)}${note} · ${staged} 档`,
    '',
    '这一条分支是产物，不是源码：它由 npm run deploy 从 dist/ 覆盖重建，每次发布都是一条新的孤儿根提交。',
    `源码在 ${state.branch} 分支上——要改东西改那边，别改这里。`,
  ].join('\n');

  git(
    tmp,
    [
      '-c', `user.name=${author.name}`,
      '-c', `user.email=${author.email}`,
      '-c', 'commit.gpgsign=false',
      'commit', '--quiet', '-m', message,
    ],
    '提交发布包',
  );

  return { files: staged, sha: git(tmp, ['rev-parse', 'HEAD'], '读临时仓的提交') };
}

/** 第 3 步：把这个提交推进本仓。只写 REF 一个 ref，工作树与当前分支不碰 */
function pushLocal(tmp, commit) {
  git(tmp, ['push', '--force', gitPath(ROOT), `HEAD:${REF}`], `推 ${REF} 进本仓`);
  const landed = gitOrNull(ROOT, ['rev-parse', REF]);
  if (landed !== commit) {
    throw new Error(
      `推完复核不上：${REF} 指着 ${landed ?? '（读不到）'}，推的提交是 ${commit}——有别的进程同时在改这条分支？`,
    );
  }
}

/** 第 4 步：从同一个临时仓把同一个提交强推到远端的 gh-pages（与第 3 步同一条，只换目标） */
function pushRemote(tmp, url) {
  git(tmp, ['push', '--force', url, `HEAD:${REF}`], `推 ${REF} 到远端`);
}

/**
 * 跑完的复核：发布只该写 gh-pages 一个 ref，不该动源码分支，也不该碰工作树。
 * 跑前记的分支、sha 与工作树快照，跑完逐字比一遍——变了就抛，别让一次发布悄悄挪走了东西。
 */
function assertRepoUnmoved(before) {
  const after = readRepoState();
  if (after.branch !== before.branch || after.sha !== before.sha) {
    throw new Error(
      `发布期间源仓分支变了：${before.branch}@${shortSha(before.sha)} → ${after.branch}@${shortSha(after.sha)}。`
        + `\n发布只该写 ${REF} 一个 ref，不该动当前分支——是谁动的要查。`,
    );
  }
  if (after.status !== before.status) {
    throw new Error(
      '发布期间工作树被动了：git status --porcelain 跑前跑后不是同一份。'
        + `\n发布只该写 ${REF} 一个 ref，不该碰工作树——是谁动的要查。`,
    );
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  rejectSwallowedFlag(opts.push);

  const before = readRepoState();
  // --push 的前提动手前就能判：没配 origin 就先拒，别把 dist/ 重建一遍、
  // 再把本地 gh-pages 推出去，最后才说「推不了远端」
  const origin = opts.push ? readOrigin() : null;
  if (opts.push && !origin) {
    throw new Error(
      '拒绝：--push 要推远端，但本仓没有配 origin（git remote get-url origin 读不到）。\n'
        + '先建一个空仓、把地址配进来，再重跑：\n'
        + '  git remote add origin <地址>',
    );
  }

  if (before.dirty) {
    console.log(
      `注意：工作树有未提交改动——发布的是工作树内容（dist/ 由 pack 从工作树重建），不是 HEAD。`
        + `源仓 ${before.branch}@${shortSha(before.sha)}`,
    );
  }

  runPack();

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-'));
  let commit;
  try {
    const distFiles = countFiles(DIST);
    copyDist(tmp);
    commit = commitAll(tmp, before, distFiles);
    pushLocal(tmp, commit.sha);
    if (origin) pushRemote(tmp, origin);
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch (err) {
      // 删不掉就留着：临时目录不在仓里、不影响发布结果，但不能让它盖掉真正的失败原因
      console.error(`注意：临时目录删不掉（${err.code}），留在 ${tmp}。`);
    }
  }

  assertRepoUnmoved(before);

  console.log(`已发布 ${commit.files} 档 → ${REF}（提交 ${shortSha(commit.sha)}）`);
  console.log(`源仓 ${before.branch}@${shortSha(before.sha)}`);
  if (origin) console.log(`远端 origin 的 ${REF} 已更新：${origin}`);
}

try {
  main();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
