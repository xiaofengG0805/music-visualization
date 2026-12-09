import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {zipSync, strToU8} from 'fflate';
import {safePath, inspectArchive, extractArchive, install, verifyProduct, runBounded} from './skill-runner.mjs';

const tempRoot = resolve('.analysis/skill-tests');
await mkdir(tempRoot, {recursive: true});
const temp = await mkdtemp(join(tempRoot, 'test-'));
const release = JSON.parse(await readFile(process.env.WORKBENCH_TEST_RELEASE || '.analysis/skill-ci-install/selected-release.json', 'utf8'));
const archive = resolve(process.env.WORKBENCH_TEST_ARCHIVE || `.analysis/skill-ci-install/cache/${release.release}.zip`);
const zip = entries => zipSync(Object.fromEntries(Object.entries(entries).map(([name, value]) => [name, strToU8(value)])));

test('reject paths that escape, collide on Windows, or use device names', () => {
  for (const path of ['../outside', '/absolute', 'C:/drive', 'root/../../outside', 'root\\..\\outside', 'root//file', 'root/CON.txt', 'root/a.']) assert.throws(() => safePath(path), /不安全/);
  assert.throws(() => inspectArchive(zip({'root/a': 'a', 'root/A': 'b'}), 'root'), /重复/);
  assert.throws(() => inspectArchive(zip({'__MACOSX/../outside': 'a'}), 'root'), /不安全/);
});

test('skip hidden metadata and UNIX symlinks while keeping safe files', async () => {
  const bytes = zipSync({
    'root/file': strToU8('hello'),
    '__MACOSX/._file': strToU8('metadata'),
    'root/.hidden': strToU8('metadata'),
    'root/link': [strToU8('../../outside'), {os: 3, attrs: (0o120777 << 16) >>> 0}],
  });
  const target = join(temp, 'safe'); await mkdir(target);
  await extractArchive(bytes, target, 'root');
  assert.deepEqual(await readdir(target), ['root']);
  assert.deepEqual(await readdir(join(target, 'root')), ['file']);
  assert.equal(await readFile(join(target, 'root/file'), 'utf8'), 'hello');
});

test('reject non-ZIP or unexpected root before writing', () => {
  assert.throws(() => inspectArchive(strToU8('<html>not a ZIP</html>'), 'root'), /ZIP/);
  assert.throws(() => inspectArchive(zip({'other/file': 'hello'}), 'root'), /顶层/);
});

test('install resolved public release, reuse it, and protect modified files', async () => {
  const bytes = await readFile(archive);
  assert.equal(bytes.length, release.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), release.sha256);
  const dest = join(temp, '中文 installation');
  const first = await install(dest, release, archive);
  assert.equal(first.reused, false);
  assert.ok(await verifyProduct(first.product) > 100);
  assert.equal((await install(dest, release, archive)).reused, true);
  const path = join(first.product, 'app/index.html'), old = await readFile(path);
  await writeFile(path, 'user changes');
  await assert.rejects(install(dest, release, archive), /已修改或损坏/);
  assert.equal(await readFile(path, 'utf8'), 'user changes');
  await writeFile(path, old);
});

test('checksum failure cleans only the staging area and leaves user files', async () => {
  const dest = join(temp, 'checksum'), bad = join(temp, 'bad.zip');
  await mkdir(dest); await writeFile(join(dest, 'my-work.txt'), 'keep'); await writeFile(bad, 'corrupt');
  await assert.rejects(install(dest, release, bad), /SHA-256/);
  assert.equal(await readFile(join(dest, 'my-work.txt'), 'utf8'), 'keep');
  assert.ok(!(await readdir(dest)).some(name => name.startsWith('.stage-') || name === '.skill-install.lock'));
});

test('existing unmanaged version is never replaced', async () => {
  const dest = join(temp, 'unmanaged'), version = join(dest, 'releases', release.release);
  await mkdir(version, {recursive: true}); await writeFile(join(version, 'user.txt'), 'keep');
  await assert.rejects(install(dest, release, archive), /目录已存在/);
  assert.equal(await readFile(join(version, 'user.txt'), 'utf8'), 'keep');
});

test('a hung setup command is terminated by its timeout', async () => {
  const started = Date.now();
  await assert.rejects(runBounded(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {stdio: 'ignore'}, 200), /超过/);
  assert.ok(Date.now() - started < 5000);
});

process.once('exit', () => console.log(`Test workspace: ${temp}`));
