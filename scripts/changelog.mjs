import {readFileSync, writeFileSync, existsSync, readdirSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash, randomUUID} from 'node:crypto';

const args = process.argv.slice(2);
const command = args[0] || 'update';
const option = name => {const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1];};
const root = resolve(option('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
const detailPath = 'docs/change-history.json';
const briefPath = '更新记录.md';
const isRecord = path => path === detailPath || path === briefPath;
const read = path => readFileSync(join(root, path), 'utf8');
const gitResult = (...argv) => spawnSync('git', argv, {cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
function git(...argv) {
  const r = gitResult(...argv);
  if (r.status !== 0) throw new Error(r.stderr?.trim() || `Git 执行失败：${argv[0]}`);
  return r.stdout;
}
function at(ref, path) {
  const r = gitResult('show', `${ref}:${path}`);
  return r.status === 0 ? r.stdout : undefined;
}
function history(text = read(detailPath)) {
  const data = JSON.parse(text);
  if (data.schema_version !== 1 || !Array.isArray(data.entries)) throw new Error('详细记录格式无效。');
  const ids = new Set();
  for (const e of data.entries) {
    if (!e.id || ids.has(e.id) || !e.date || !e.title || typeof e.summary !== 'string' ||
        !e.summary.trim() || /[\r\n]/.test(e.summary) || [...e.summary].length > 70 ||
        /[。！？].+\S/.test(e.summary)) throw new Error(`记录 ${e.id || '?'} 需要唯一编号和一句简短说明。`);
    ids.add(e.id);
  }
  return data;
}
function render(data) {
  let text = '# 更新记录\n\n[查看详细记录](docs/change-history.json)\n';
  let date;
  for (const entry of data.entries) {
    if (date !== entry.date) {date = entry.date; text += `\n## ${date}\n\n`;}
    text += `- ${entry.summary}\n`;
  }
  return text;
}
function update(data = history()) {
  const expected = render(data);
  if (!existsSync(join(root, briefPath)) || read(briefPath) !== expected) writeFileSync(join(root, briefPath), expected);
}
function snapshot(files) {
  const normalized = files.filter(x => !isRecord(x.path)).map(x => ({
    path: x.path, mode: x.mode || null, blob_sha: x.blob_sha || x.local_sha || x.sha || null,
  })).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  for (const f of normalized) {
    if (!f.path || (f.blob_sha && !/^[0-9a-f]{40}$/.test(f.blob_sha))) throw new Error('变更文件清单无效。');
  }
  return {fingerprint: createHash('sha256').update(JSON.stringify(normalized)).digest('hex'), files: normalized};
}
function indexFiles() {
  const names = git('diff', '--cached', '--no-renames', '--name-only', '-z').split('\0').filter(Boolean);
  const index = new Map(git('ls-files', '--stage', '-z').split('\0').filter(Boolean).map(line => {
    const tab = line.indexOf('\t'), [mode, sha, stage] = line.slice(0, tab).split(' ');
    if (stage !== '0') throw new Error('先解决 Git 冲突，再生成记录。');
    return [line.slice(tab + 1), {mode, blob_sha: sha}];
  }));
  return names.map(path => ({path, ...index.get(path)}));
}
function commitFiles(sha) {
  const parent = git('rev-list', '--parents', '-n', '1', sha).trim().split(' ')[1];
  const names = (parent ? git('diff', '--no-renames', '--name-only', '-z', parent, sha) :
    git('diff-tree', '--root', '--no-commit-id', '--no-renames', '--name-only', '-r', '-z', sha)).split('\0').filter(Boolean);
  const tree = new Map(git('ls-tree', '-r', '-z', sha).split('\0').filter(Boolean).map(line => {
    const tab = line.indexOf('\t'), [mode, , blob_sha] = line.slice(0, tab).split(' ');
    return [line.slice(tab + 1), {mode, blob_sha}];
  }));
  return names.map(path => ({path, ...tree.get(path)}));
}
function dateInShanghai() {
  return new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
}
function prepare() {
  const manifest = option('--manifest');
  let data = history();
  if (!manifest) {
    if (at('', detailPath) !== read(detailPath)) throw new Error('详细记录有未暂存修改，请先明确暂存它，再提交；不会覆盖未暂存内容。');
    if (existsSync(join(root, briefPath)) && at('', briefPath) !== read(briefPath)) throw new Error('精简记录有未暂存修改，请先运行 npm run changelog:update 并暂存记录。');
  }
  const snap = snapshot(manifest ? JSON.parse(readFileSync(resolve(manifest), 'utf8')) : indexFiles());
  const previousText = at('HEAD', detailPath);
  const previous = previousText ? history(previousText) : {entries: []};
  if (snap.files.length) {
    const first = data.entries[0];
    const isNew = first && !previous.entries.some(e => e.id === first.id);
    if ((manifest || isNew) && first?.git_snapshot?.fingerprint === snap.fingerprint) {
      // Re-running preparation must not duplicate the same batch.
    } else if (isNew && first.source === 'manual') {
      first.git_snapshot = snap;
    } else {
      const summary = option('--summary') || `更新了 ${snap.files.length} 个项目文件。`;
      data.entries.unshift({id: `auto-${randomUUID()}`, date: dateInShanghai(), title: '自动记录文件变化', summary,
        source: manifest ? 'automatic-api-preflight' : 'automatic-git-commit',
        recorded_at: new Date().toISOString(),
        changes: ['自动采集本批文件路径、文件版本及文件权限。'],
        verification: [], limitations: ['未自动推断修改原因、功能正确性或测试结果。'], git_snapshot: snap});
    }
  }
  history(JSON.stringify(data));
  writeFileSync(join(root, detailPath), JSON.stringify(data, null, 2) + '\n');
  update(data);
  if (!manifest) git('add', '--', detailPath, briefPath);
  console.log(`记录已更新：${snap.files.length} 个变更文件；精简版已生成。`);
}
function checkRange(base, head) {
  const validBase = base && !/^0+$/.test(base) && gitResult('cat-file', '-e', `${base}^{commit}`).status === 0;
  const commits = git('rev-list', '--reverse', validBase ? `${base}..${head}` : head).trim().split('\n').filter(Boolean);
  for (const sha of commits) {
    // Commits predating the recording mechanism remain historical evidence.
    if (!at(sha, 'scripts/changelog.mjs')) continue;
    const text = at(sha, detailPath);
    if (!text) throw new Error(`${sha.slice(0, 8)} 缺少详细记录。`);
    const data = history(text);
    if (at(sha, briefPath) !== render(data)) throw new Error(`${sha.slice(0, 8)} 的精简记录未更新。`);
    const snap = snapshot(commitFiles(sha));
    if (!snap.files.length) continue;
    const parent = git('rev-list', '--parents', '-n', '1', sha).trim().split(' ')[1];
    const oldText = parent && at(parent, detailPath);
    const oldIds = new Set(oldText ? history(oldText).entries.map(e => e.id) : []);
    if (!data.entries.some(e => !oldIds.has(e.id) && e.git_snapshot?.fingerprint === snap.fingerprint)) {
      throw new Error(`${sha.slice(0, 8)} 的文件变化没有对应的新记录；请补齐记录后重新提交。`);
    }
  }
}
function check() {
  const data = history();
  if (read(briefPath) !== render(data)) throw new Error('精简记录不是最新，请运行 npm run changelog:update。');
  const manifest = option('--manifest');
  if (manifest && data.entries[0]?.git_snapshot?.fingerprint !== snapshot(JSON.parse(readFileSync(resolve(manifest), 'utf8'))).fingerprint) {
    throw new Error('待上传文件与详细记录不一致，请重新执行 prepare --manifest。');
  }
  const i = args.indexOf('--range');
  if (i >= 0) checkRange(args[i + 1], args[i + 2]);
  console.log('详细记录与一句话记录检查通过。');
}
function install() {
  const top = gitResult('rev-parse', '--show-toplevel');
  if (top.status !== 0 || resolve(top.stdout.trim()) !== root || process.env.CI) {
    if (args.includes('--if-git')) return;
    throw new Error('当前目录不是 Git 工作区。');
  }
  const old = gitResult('config', '--local', '--get', 'core.hooksPath').stdout?.trim();
  if (old && old !== '.githooks') {
    if (args.includes('--if-git')) {console.log('保留已有 Git 钩子配置；请手动整合记录检查。'); return;}
    throw new Error('已有自定义 Git 钩子，未覆盖；请先整合现有钩子。');
  }
  const hooks = old || git('rev-parse', '--git-path', 'hooks').trim();
  const hookDirectory = resolve(root, hooks);
  if (!old && existsSync(hookDirectory) && readdirSync(hookDirectory).some(name => !name.endsWith('.sample'))) {
    if (args.includes('--if-git')) {console.log('保留已有 Git 钩子；请手动整合记录检查。'); return;}
    throw new Error('发现已有 Git 钩子，未覆盖。');
  }
  for (const name of ['pre-commit', 'pre-push']) if (!existsSync(join(root, '.githooks', name))) throw new Error(`缺少钩子 ${name}。`);
  git('config', '--local', 'core.hooksPath', '.githooks');
  console.log('已启用提交时自动记录、推送前检查。');
}
try {
  if (command === 'update') update();
  else if (command === 'prepare') prepare();
  else if (command === 'check') check();
  else if (command === 'install') install();
  else if (command === 'push-check') {
    update();
    if (git('status', '--porcelain', '--', detailPath, briefPath).trim()) throw new Error('记录已生成但尚未提交，请先提交两份记录，再推送。');
    for (const line of readFileSync(0, 'utf8').trim().split('\n').filter(Boolean)) {
      const [, localSha, , remoteSha] = line.split(/\s+/);
      if (!/^0+$/.test(localSha)) checkRange(remoteSha, localSha);
    }
    console.log('推送前记录检查通过。');
  } else throw new Error(`未知命令：${command}`);
} catch (error) {console.error(`更新记录：${error.message}`); process.exitCode = 1;}
