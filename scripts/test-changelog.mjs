import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, chmodSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const source = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const zero = '0'.repeat(40);
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'music-history 测试 '));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  for (const d of ['scripts', 'docs', '.githooks']) mkdirSync(join(root, d));
  for (const f of ['scripts/changelog.mjs', '.githooks/pre-commit', '.githooks/pre-push']) {
    copyFileSync(join(source, f), join(root, f));
    if (f.startsWith('.githooks')) chmodSync(join(root, f), 0o755);
  }
  const run = (cmd, argv, input) => spawnSync(cmd, argv, {cwd: root, encoding: 'utf8', input,
    env: {...process.env, CI: '', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null'}});
  const git = (...a) => {const r = run('git', a); assert.equal(r.status, 0, r.stderr); return r.stdout;};
  const log = (...a) => run(process.execPath, ['scripts/changelog.mjs', ...a]);
  const write = (p, value) => writeFileSync(join(root, p), value);
  const details = () => JSON.parse(readFileSync(join(root, 'docs/change-history.json'), 'utf8'));
  write('docs/change-history.json', JSON.stringify({schema_version: 1, timezone: 'Asia/Shanghai', entries: []}));
  git('init', '-q'); git('config', 'user.name', 'History test'); git('config', 'user.email', 'history@example.invalid');
  assert.equal(log('update').status, 0);
  assert.equal(log('install').status, 0);
  return {root, run, git, log, write, details};
}
test('commit hook records the exact staged files, preserves unstaged work and permits a recorded push', t => {
  const f = fixture(t);
  f.write('曲谱 名称.txt', 'staged version');
  f.git('add', '.');
  f.write('曲谱 名称.txt', 'unstaged version');
  f.git('commit', '-qm', 'initial source');
  assert.equal(readFileSync(join(f.root, '曲谱 名称.txt'), 'utf8'), 'unstaged version');
  assert.equal(f.git('show', 'HEAD:曲谱 名称.txt'), 'staged version');
  assert.equal(f.details().entries.length, 1);
  const row = f.details().entries[0].git_snapshot.files.find(x => x.path === '曲谱 名称.txt');
  assert.equal(row.blob_sha, f.git('rev-parse', 'HEAD:曲谱 名称.txt').trim());
  assert.deepEqual(f.details().entries[0].verification, []);
  assert.equal(f.log('check', '--range', zero, 'HEAD').status, 0);
  const push = f.run(process.execPath, ['scripts/changelog.mjs', 'push-check'], `refs/heads/main ${f.git('rev-parse', 'HEAD').trim()} refs/heads/main ${zero}\n`);
  assert.equal(push.status, 0, push.stderr);
});
test('a concise manual summary is retained and staged with its technical snapshot', t => {
  const f = fixture(t);
  const d = f.details();
  d.entries.push({id: 'manual', date: '2026-12-08', title: '导入按钮', summary: '曲谱可以直接删除。', source: 'manual', changes: ['保留明确的修改原因。']});
  f.write('docs/change-history.json', JSON.stringify(d));
  f.write('app.txt', 'one');
  assert.equal(f.log('update').status, 0);
  f.git('add', '.'); f.git('commit', '-qm', 'manual');
  assert.equal(f.details().entries.length, 1);
  assert.equal(f.details().entries[0].summary, '曲谱可以直接删除。');
  assert.ok(f.details().entries[0].git_snapshot);
});
test('unrecorded committed changes are blocked, including a new remote branch', t => {
  const f = fixture(t);
  f.git('add', '.'); f.git('commit', '-qm', 'initial');
  f.write('unrecorded.txt', 'new'); f.git('add', 'unrecorded.txt');
  f.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'intentionally bypassed test');
  const r = f.log('check', '--range', zero, 'HEAD');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /没有对应的新记录/);
});
test('preparation refuses to overwrite unstaged detailed records', t => {
  const f = fixture(t);
  f.git('add', '.'); f.git('commit', '-qm', 'initial');
  f.write('app.txt', 'next'); f.git('add', 'app.txt');
  const d = f.details(); d.history_note = '用户尚未暂存的内容';
  const text = JSON.stringify(d); f.write('docs/change-history.json', text);
  const r = f.log('prepare');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /未暂存/);
  assert.equal(readFileSync(join(f.root, 'docs/change-history.json'), 'utf8'), text);
});
test('API manifest preparation is idempotent and detects later payload changes', t => {
  const f = fixture(t);
  const payload = [{path: 'src/new.ts', local_sha: 'a'.repeat(40), mode: '100644'}];
  f.write('manifest.json', JSON.stringify(payload));
  assert.equal(f.log('prepare', '--manifest', 'manifest.json', '--summary', '新增曲谱删除按钮。').status, 0);
  assert.equal(f.log('prepare', '--manifest', 'manifest.json').status, 0);
  assert.equal(f.details().entries.length, 1);
  assert.equal(f.log('check', '--manifest', 'manifest.json').status, 0);
  payload[0].local_sha = 'b'.repeat(40); f.write('manifest.json', JSON.stringify(payload));
  assert.notEqual(f.log('check', '--manifest', 'manifest.json').status, 0);
});
test('stale human summaries are regenerated and prevented from being pushed uncommitted', t => {
  const f = fixture(t);
  f.git('add', '.'); f.git('commit', '-qm', 'initial');
  f.write('更新记录.md', 'stale summary');
  assert.notEqual(f.log('check').status, 0);
  // A fresh generation restores the committed file exactly.
  assert.equal(f.log('update').status, 0);
  assert.equal(f.git('status', '--porcelain', '--', '更新记录.md').trim(), '');
  const d = f.details(); d.entries[0].summary = '更新了使用说明。';
  f.write('docs/change-history.json', JSON.stringify(d));
  const r = f.run(process.execPath, ['scripts/changelog.mjs', 'push-check'], '');
  assert.notEqual(r.status, 0); assert.match(r.stderr, /尚未提交/);
});
test('install preserves existing custom Git hooks', t => {
  const f = fixture(t);
  f.git('config', '--local', 'core.hooksPath', 'my-existing-hooks');
  assert.notEqual(f.log('install').status, 0);
  assert.equal(f.git('config', '--get', 'core.hooksPath').trim(), 'my-existing-hooks');
});
test('real git push invokes the hook and prevents an unrecorded commit reaching the remote', t => {
  const f = fixture(t);
  const remote = mkdtempSync(join(tmpdir(), 'music-history-remote-'));
  t.after(() => rmSync(remote, {recursive: true, force: true}));
  assert.equal(f.run('git', ['init', '--bare', '-q', remote]).status, 0);
  f.git('add', '.'); f.git('commit', '-qm', 'recorded');
  f.git('remote', 'add', 'origin', remote);
  f.git('push', 'origin', 'HEAD:refs/heads/main');
  const first = f.git('rev-parse', 'HEAD').trim();
  f.write('not-recorded.txt', 'this must remain local'); f.git('add', 'not-recorded.txt');
  f.git('-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'bypass only for test');
  const pushed = f.run('git', ['push', 'origin', 'HEAD:refs/heads/main']);
  assert.notEqual(pushed.status, 0);
  assert.match(pushed.stderr, /没有对应的新记录/);
  assert.equal(f.git('ls-remote', 'origin', 'refs/heads/main').split(/\s+/)[0], first);
});
test('installing a downloaded app inside another repository does not change its parent hooks', t => {
  const f = fixture(t);
  const app = join(f.root, 'downloaded-app');
  mkdirSync(join(app, 'scripts'), {recursive: true});
  copyFileSync(join(source, 'scripts/changelog.mjs'), join(app, 'scripts/changelog.mjs'));
  const result = spawnSync(process.execPath, ['scripts/changelog.mjs', 'install', '--if-git'],
    {cwd: app, env: {...process.env, CI: ''}, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.git('config', '--local', '--get', 'core.hooksPath').trim(), '.githooks');
});
