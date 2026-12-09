import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, realpath, readFile, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {zipSync, strToU8} from 'fflate';
import {releaseFromGitHub, resolveRelease, validateRelease, install} from './skill-runner.mjs';

const config = {schema: 2, product: 'score-motion-workbench', channel: 'latest-verified',
  repository: 'xiaofengG0805/music-visualization', asset: 'score-motion-workbench.zip', folder: '乐谱动画工作台'};
const hash = b => createHash('sha256').update(b).digest('hex');
const metadata = (suffix = 'aaaaaaaa') => ({tag_name: `workbench-${suffix}`, draft: false, prerelease: false,
  target_commitish: suffix.repeat(5), assets: [{name: config.asset, size: 1024, digest: 'sha256:' + 'a'.repeat(64),
    browser_download_url: `https://github.com/${config.repository}/releases/download/workbench-${suffix}/${config.asset}`} ]});
async function directory(t) {
  const dir = await mkdtemp(join(await realpath(tmpdir()), 'score-skill-channel-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  return dir;
}
test('each online invocation discovers the current verified release and validates its source', async t => {
  const dest = await directory(t);
  let calls = 0;
  const fetchImpl = async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/xiaofengG0805/music-visualization/releases/latest');
    assert.equal(options.cache, 'no-store'); calls++;
    return new Response(JSON.stringify(metadata(calls === 1 ? 'aaaaaaaa' : 'bbbbbbbb')));
  };
  assert.equal((await resolveRelease(config, dest, {fetchImpl})).release, 'workbench-aaaaaaaa');
  assert.equal((await resolveRelease(config, dest, {fetchImpl})).release, 'workbench-bbbbbbbb');
  assert.equal(calls, 2);
});
test('unverified metadata, missing checksums, foreign assets and ambiguous assets are rejected', () => {
  const edits = [m => {m.draft = true;}, m => {m.prerelease = true;}, m => {m.tag_name = 'skill-latest';},
    m => {delete m.assets[0].digest;}, m => {m.assets[0].browser_download_url = 'https://elsewhere.invalid/product.zip';},
    m => {m.assets.push({...m.assets[0]});}, m => {m.assets[0].size = 300 * 1024 * 1024;}];
  for (const edit of edits) {const m = metadata(); edit(m); assert.throws(() => releaseFromGitHub(m, config));}
});
test('network failure preserves the selected release and requires explicit offline use', async t => {
  const dest = await directory(t), saved = releaseFromGitHub(metadata(), config);
  const text = JSON.stringify(saved); await writeFile(join(dest, 'selected-release.json'), text);
  const fetchImpl = async () => {throw new Error('network unavailable');};
  await assert.rejects(resolveRelease(config, dest, {fetchImpl}), /--offline/);
  assert.equal(await readFile(join(dest, 'selected-release.json'), 'utf8'), text);
  assert.deepEqual(await resolveRelease(config, dest, {offline: true, fetchImpl}), saved);
});
test('first installation cannot use offline mode without saved release checksums', async t => {
  const dest = await directory(t);
  await assert.rejects(resolveRelease(config, dest, {offline: true}), /先联网/);
  const release = releaseFromGitHub(metadata(), config);
  await assert.rejects(install(dest, release, undefined, {offline: true}), /离线缓存/);
});
test('legacy pinned configurations remain supported without a network request', async t => {
  const pinned = releaseFromGitHub(metadata(), config), dest = await directory(t);
  assert.deepEqual(validateRelease(pinned), pinned);
  const fetchImpl = () => {throw new Error('must not fetch');};
  assert.deepEqual(await resolveRelease(pinned, dest, {fetchImpl}), pinned);
});
test('optional CI authentication is scoped to the fixed release metadata endpoint', async t => {
  const dest = await directory(t);
  const fetchImpl = async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/xiaofengG0805/music-visualization/releases/latest');
    assert.equal(options.headers.Authorization, 'Bearer fixture-only');
    return new Response(JSON.stringify(metadata()));
  };
  assert.equal((await resolveRelease(config, dest, {token: 'fixture-only', fetchImpl})).release, 'workbench-aaaaaaaa');
});
async function fixtureArchive(dir, suffix) {
  const paths = {'app/scripts/start.mjs': '// fixture only', 'app/package-lock.json': '{}',
    'app/public/soundfonts/MS-Basic.sf3': 'sound fixture', '示例素材/practice.musicxml': '<score/>',
    '示例素材/practice.mid': 'MThd', 'app/index.html': suffix};
  const files = Object.entries(paths).map(([path, value]) => ({path, sha256: hash(strToU8(value)), mode: 0o100644}));
  paths['app/package-manifest.json'] = JSON.stringify({format: 1, files});
  const bytes = zipSync(Object.fromEntries(Object.entries(paths).map(([name, value]) => [`${config.folder}/${name}`, strToU8(value)])));
  const archive = join(dir, suffix + '.zip'); await writeFile(archive, bytes);
  const m = metadata(suffix); m.assets[0].size = bytes.length; m.assets[0].digest = 'sha256:' + hash(bytes);
  return {archive, release: releaseFromGitHub(m, config)};
}
test('upgrades install separately and preserve modifications in the previous version', async t => {
  const dir = await directory(t), dest = join(dir, 'installed');
  const a = await fixtureArchive(dir, 'aaaaaaaa'), b = await fixtureArchive(dir, 'bbbbbbbb');
  const old = await install(dest, a.release, a.archive);
  await writeFile(join(old.product, 'app/index.html'), 'user edits');
  const fresh = await install(dest, b.release, b.archive);
  assert.notEqual(old.product, fresh.product);
  assert.equal(await readFile(join(old.product, 'app/index.html'), 'utf8'), 'user edits');
  assert.equal(await readFile(join(fresh.product, 'app/index.html'), 'utf8'), 'bbbbbbbb');
  await assert.rejects(install(dest, a.release, a.archive), /已修改/);
});
