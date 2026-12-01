import assert from 'node:assert/strict';
import {readFile, readdir, mkdtemp, stat, access} from 'node:fs/promises';
import {constants} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const args = process.argv.slice(2);
const archive = resolve(args[0] || 'release/score-motion-workbench.zip');
const temp = await mkdtemp(join(tmpdir(), 'score-user-package-'));
let result;
if (process.platform === 'win32') {
  result = spawnSync('powershell.exe', ['-NoProfile', '-Command', 'Expand-Archive -LiteralPath $env:PACKAGE_ZIP -DestinationPath $env:PACKAGE_UNPACK'],
    {env: {...process.env, PACKAGE_ZIP: archive, PACKAGE_UNPACK: temp}, stdio: 'inherit'});
} else {
  result = spawnSync(process.platform === 'darwin' ? '/usr/bin/ditto' : 'unzip',
    process.platform === 'darwin' ? ['-x', '-k', archive, temp] : ['-q', archive, '-d', temp], {stdio: 'inherit'});
}
assert.equal(result.status, 0, 'Native ZIP extraction failed');
const root = join(temp, '乐谱动画工作台');
const expected = ['01_启动_Mac.command', '02_启动_Windows.cmd', '03_先看这里.txt', 'app', '使用帮助', '示例素材'].sort();
assert.deepEqual((await readdir(root)).sort(), expected, 'User folder is cluttered or incomplete');
const manifest = JSON.parse(await readFile(join(root, 'app/package-manifest.json'), 'utf8'));
for (const entry of manifest.files) {
  const file = join(root, entry.path);
  assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), entry.sha256, entry.path);
  if (process.platform !== 'win32' && entry.mode === 0o100755) await access(file, constants.X_OK);
}
for (const name of ['node_modules', '.runtime', '.git']) {
  await assert.rejects(stat(join(root, 'app', name)), {code: 'ENOENT'});
}
for (const name of await readdir(join(root, '使用帮助'))) {
  if (!name.endsWith('.md')) continue;
  const text = await readFile(join(root, '使用帮助', name), 'utf8');
  for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
    if (/^(https?:\/\/|#)/.test(match[1])) continue;
    await access(join(root, '使用帮助', match[1].split('#')[0]));
  }
}
console.log(`Package integrity passed: ${manifest.files.length} files, clean folder layout and executable permissions.`);
if (!args.includes('--integrity-only')) {
  const launcher = join(root, process.platform === 'win32' ? '02_启动_Windows.cmd' : '01_启动_Mac.command');
  result = process.platform === 'win32'
    ? spawnSync('powershell.exe', ['-NoProfile', '-Command', '& $env:PACKAGE_LAUNCHER --check; exit $LASTEXITCODE'],
        {cwd: root, env: {...process.env, PACKAGE_LAUNCHER: launcher}, stdio: 'inherit'})
    : spawnSync(launcher, ['--check'], {cwd: root, env: process.env, stdio: 'inherit'});
  assert.equal(result.status, 0, 'Top-level launcher failed');
  if (!args.includes('--prepare-only')) {
    const app = join(root, 'app');
    const portable = join(app, '.runtime/node', process.platform === 'win32' ? 'node.exe' : 'bin/node');
    const node = await stat(portable).then(() => portable).catch(() => process.execPath);
    result = spawnSync(node, ['scripts/test-startup.mjs'], {cwd: app, env: process.env, stdio: 'inherit'});
    assert.equal(result.status, 0, 'Packaged app startup/playback test failed');
  }
}
console.log(`User package passed. Extracted folder: ${root}`);
