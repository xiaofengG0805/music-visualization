import {createHash, randomUUID} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {access, chmod, lstat, mkdir, open, readFile, realpath, rename, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {spawn, spawnSync} from 'node:child_process';
import {unzipSync} from 'fflate';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const exists = path => access(path).then(() => true, () => false);
const result = data => console.log('WORKBENCH_RESULT_JSON:' + JSON.stringify(data));

export function validateRelease(release) {
  if (release.schema !== 1 || release.product !== 'score-motion-workbench' || !/^workbench-[a-f0-9]{8,40}$/.test(release.release) ||
      !/^[a-f0-9]{64}$/.test(release.sha256) || !Number.isSafeInteger(release.bytes) || release.bytes <= 0 ||
      release.bytes > 256 * 1024 * 1024 || safePath(release.folder).length !== 1 || new URL(release.url).protocol !== 'https:') {
    throw new Error('程序版本或校验配置无效。');
  }
  return release;
}

function channel(config) {
  if (config.schema !== 2 || config.product !== 'score-motion-workbench' || config.channel !== 'latest-verified' ||
      config.repository !== 'xiaofengG0805/music-visualization' || config.asset !== 'score-motion-workbench.zip' ||
      config.folder !== '乐谱动画工作台') throw new Error('Skill 最新正式版配置无效。');
  return config;
}

export function releaseFromGitHub(metadata, config) {
  channel(config);
  if (metadata.draft !== false || metadata.prerelease !== false || !/^workbench-[a-f0-9]{8,40}$/.test(metadata.tag_name)) {
    throw new Error('最新发布不是已验证的正式用户版。');
  }
  const matches = metadata.assets?.filter(a => a.name === config.asset) || [];
  if (matches.length !== 1) throw new Error('正式版缺少唯一的用户程序 ZIP。');
  const asset = matches[0];
  const expectedUrl = `https://github.com/${config.repository}/releases/download/${metadata.tag_name}/${config.asset}`;
  if (asset.browser_download_url !== expectedUrl || !/^sha256:[a-f0-9]{64}$/.test(asset.digest || '')) {
    throw new Error('正式版下载来源或 SHA-256 校验值无效，已停止。');
  }
  return validateRelease({schema: 1, product: config.product, release: metadata.tag_name,
    sourceCommit: metadata.target_commitish, url: expectedUrl, sha256: asset.digest.slice(7), bytes: asset.size, folder: config.folder});
}

export async function resolveRelease(config, dest, {offline = false, fetchImpl = fetch, token = process.env.WORKBENCH_GITHUB_TOKEN} = {}) {
  if (config.schema === 1) return validateRelease(config); // Existing pinned Skills remain supported.
  channel(config);
  await noSymlink(dest);
  if (offline) {
    await noSymlink(join(dest, 'selected-release.json'));
    const saved = JSON.parse(await readFile(join(dest, 'selected-release.json'), 'utf8').catch(() => {
      throw new Error('没有可用的已安装版本记录，请先联网安装一次。');
    }));
    const release = validateRelease(saved);
    const expected = `https://github.com/${config.repository}/releases/download/${release.release}/${config.asset}`;
    if (release.url !== expected || release.folder !== config.folder) throw new Error('缓存版本来源与本 Skill 不符。');
    console.log(`使用已校验的本地版本：${release.release}（未检查最新发布）。`);
    return release;
  }
  console.log('正在检查最新通过验证的正式用户版……');
  try {
    const headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'score-motion-workbench-skill'};
    // Optional CI credential is sent only to this fixed official API URL, never to ZIP redirects.
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetchImpl(`https://api.github.com/repos/${config.repository}/releases/latest`, {
      signal: AbortSignal.timeout(15000), headers, cache: 'no-store',
    });
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > 1024 * 1024) throw new Error('发布信息过大');
    return releaseFromGitHub(JSON.parse(text), config);
  } catch (error) {
    throw new Error(`最新正式版检查失败：${error.message}。已有程序不会被删除；需要使用上次版本时加 --offline。`);
  }
}

async function rememberRelease(dest, release) {
  const target = join(dest, 'selected-release.json');
  await noSymlink(target);
  const temporary = join(dest, `.selected-release-${randomUUID()}.json`);
  try {
    await writeFile(temporary, JSON.stringify(release, null, 2) + '\n', {flag: 'wx'});
    await rename(temporary, target);
  } finally { await rm(temporary, {force: true}); }
}

export function safePath(name) {
  if (typeof name !== 'string' || !name || name.includes('\\') || /^[\/]/.test(name) || /[\x00-\x1f\x7f:]/.test(name)) throw new Error(`不安全的 ZIP 路径：${name}`);
  const parts = name.replace(/\/$/, '').split('/');
  if (parts.some(p => !p || p === '.' || p === '..' || /[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) throw new Error(`不安全的 ZIP 路径：${name}`);
  return parts;
}

// Inspect central-directory attributes before extraction, including UNIX symlinks.
export function inspectArchive(bytes, folder) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (b.readUInt32LE(i) === 0x06054b50 && i + 22 + b.readUInt16LE(i + 20) === b.length) { end = i; break; }
  }
  if (end < 0) throw new Error('不是完整 ZIP 文件。');
  const count = b.readUInt16LE(end + 10), start = b.readUInt32LE(end + 16), size = b.readUInt32LE(end + 12);
  if (b.readUInt16LE(end + 4) || b.readUInt16LE(end + 6) || count !== b.readUInt16LE(end + 8) || count === 65535 || count > 10000 || start + size !== end) throw new Error('不支持分卷、ZIP64 或异常 ZIP。');
  const entries = new Map(), names = new Set();
  let offset = start, total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || b.readUInt32LE(offset) !== 0x02014b50) throw new Error('ZIP 目录损坏。');
    const n = b.readUInt16LE(offset + 28), extra = b.readUInt16LE(offset + 30), comment = b.readUInt16LE(offset + 32);
    if (offset + 46 + n + extra + comment > end) throw new Error('ZIP 目录越界。');
    const name = b.subarray(offset + 46, offset + 46 + n).toString('utf8');
    const parts = safePath(name), key = name.replace(/\/$/, '').normalize('NFC').toLowerCase();
    if (names.has(key)) throw new Error(`ZIP 路径重复：${name}`);
    names.add(key);
    const mode = b.readUInt32LE(offset + 38) >>> 16;
    const ignored = parts.some(p => p === '__MACOSX' || (p.startsWith('.') && p !== '.gitignore')) || (mode & 0xf000) === 0xa000;
    const length = b.readUInt32LE(offset + 24);
    if (b.readUInt16LE(offset + 8) & 1) throw new Error('不支持加密 ZIP。');
    total += length;
    if (length > 128 * 1024 * 1024 || total > 512 * 1024 * 1024) throw new Error('ZIP 解压体积超出限制。');
    if (!ignored && parts[0] !== folder) throw new Error(`ZIP 顶层目录不符：${name}`);
    entries.set(name, {ignored, mode, length});
    offset += 46 + n + extra + comment;
  }
  if (offset !== end) throw new Error('ZIP 目录大小不符。');
  return entries;
}

export async function extractArchive(bytes, stage, folder) {
  const entries = inspectArchive(bytes, folder);
  const unpacked = unzipSync(bytes, {filter(entry) {
    const meta = entries.get(entry.name);
    if (!meta || meta.length !== entry.originalSize) throw new Error('ZIP 文件与目录记录不符。');
    return !meta.ignored;
  }});
  for (const [name, data] of Object.entries(unpacked)) {
    const path = join(stage, ...safePath(name));
    if (!path.startsWith(resolve(stage) + sep)) throw new Error('ZIP 路径越界。');
    if (name.endsWith('/')) { await mkdir(path, {recursive: true}); continue; }
    await mkdir(dirname(path), {recursive: true});
    await writeFile(path, data, {flag: 'wx'});
    const meta = entries.get(name);
    if (process.platform !== 'win32') await chmod(path, meta.mode & 0o111 ? 0o755 : 0o644);
  }
}

async function noSymlink(path) {
  let current = resolve(path);
  while (true) {
    const s = await lstat(current).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
    if (s?.isSymbolicLink()) throw new Error(`安装路径不能包含软链接：${current}`);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

export async function verifyProduct(product) {
  const manifest = JSON.parse(await readFile(join(product, 'app/package-manifest.json'), 'utf8'));
  if (manifest.format !== 1 || !Array.isArray(manifest.files) || !manifest.files.length) throw new Error('程序清单无效。');
  const seen = new Set();
  for (const entry of manifest.files) {
    const path = join(product, ...safePath(entry.path));
    if (seen.has(entry.path) || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error('程序清单条目无效。');
    seen.add(entry.path);
    await noSymlink(path);
    if (sha(await readFile(path)) !== entry.sha256) throw new Error(`程序文件已修改或损坏：${entry.path}。请保留修改并使用新的安装目录。`);
  }
  for (const name of ['app/scripts/start.mjs', 'app/package-lock.json', 'app/public/soundfonts/MS-Basic.sf3', '示例素材/practice.musicxml', '示例素材/practice.mid']) {
    if (!seen.has(name)) throw new Error(`程序清单缺少必需文件：${name}`);
  }
  return manifest.files.length;
}

async function verifyZip(path, release) {
  const bytes = await readFile(path);
  if (bytes.length !== release.bytes || sha(bytes) !== release.sha256) throw new Error('程序 ZIP 的大小或 SHA-256 不符，已停止，未执行其中代码。');
  return bytes;
}

async function download(url, output, expectedBytes) {
  if (new URL(url).protocol !== 'https:') throw new Error('下载地址必须使用 HTTPS。');
  console.log(`正在下载完整程序（约 ${(expectedBytes / 1024 / 1024).toFixed(1)} MiB）……`);
  const response = await fetch(url, {signal: AbortSignal.timeout(120000)});
  if (!response.ok || !response.body) throw new Error(`下载失败：HTTP ${response.status}；请检查公开 Release 的访问权限和网络。`);
  let total = 0;
  const source = Readable.fromWeb(response.body);
  source.on('data', data => { total += data.length; if (total > expectedBytes) source.destroy(new Error('下载体积与发布记录不符。')); });
  await pipeline(source, createWriteStream(output, {flags: 'wx'}));
}

export async function install(dest, release, archive, {offline = false} = {}) {
  await noSymlink(dest);
  await mkdir(dest, {recursive: true});
  const version = join(dest, 'releases', release.release), product = join(version, release.folder);
  await noSymlink(version);
  const stamp = join(version, 'skill-install.json');
  if (await exists(version)) {
    const old = JSON.parse(await readFile(stamp, 'utf8').catch(() => { throw new Error('目标版本目录已存在但没有安装记录；请使用新的安装目录。'); }));
    if (old.sha256 !== release.sha256) throw new Error('已有版本与本 Skill 不符；请使用新的安装目录。');
    await verifyProduct(product);
    return {product, reused: true};
  }
  await noSymlink(join(dest, 'cache'));
  await mkdir(join(dest, 'cache'), {recursive: true});
  await mkdir(join(dest, 'releases'), {recursive: true});
  const lockPath = join(dest, '.skill-install.lock');
  const lock = await open(lockPath, 'wx').catch(() => { throw new Error('另一个安装进程正在工作，或上次异常退出留下 .skill-install.lock。请核实后处理，不要并行安装。'); });
  const stage = join(dest, '.stage-' + randomUUID()), partial = join(dest, 'cache', '.download-' + randomUUID());
  try {
    const path = archive ? resolve(archive) : join(dest, 'cache', release.release + '.zip');
    let bytes;
    if (await exists(path)) bytes = await verifyZip(path, release);
    else {
      if (archive) throw new Error(`本地 ZIP 不存在：${path}`);
      if (offline) throw new Error('离线缓存中缺少已校验的程序 ZIP，请先联网安装。');
      await download(release.url, partial, release.bytes);
      bytes = await verifyZip(partial, release);
      await rename(partial, path);
    }
    await mkdir(stage);
    await extractArchive(bytes, stage, release.folder);
    await verifyProduct(join(stage, release.folder));
    await writeFile(join(stage, 'skill-install.json'), JSON.stringify({schema: 1, release: release.release, sha256: release.sha256}, null, 2));
    await rename(stage, version);
    return {product, reused: false};
  } finally {
    await lock.close();
    await rm(lockPath, {force: true});
    await rm(stage, {recursive: true, force: true});
    await rm(partial, {force: true});
  }
}

function kill(child, signal = 'SIGTERM') {
  try {
    if (process.platform !== 'win32') process.kill(-child.pid, signal);
    else spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {stdio: 'ignore', timeout: 5000});
  } catch (e) { if (e.code !== 'ESRCH') throw e; }
}

export async function runBounded(command, args, options, ms) {
  const child = spawn(command, args, {...options, detached: process.platform !== 'win32'});
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; kill(child); }, ms);
  const hardTimer = setTimeout(() => kill(child, 'SIGKILL'), ms + 3000);
  const forward = () => kill(child, 'SIGINT');
  process.once('SIGINT', forward); process.once('SIGTERM', forward);
  try {
    await new Promise((ok, fail) => {
      child.once('error', fail);
      child.once('exit', (code, signal) => code === 0 && !timedOut ? ok() : fail(new Error(timedOut ? `环境准备超过 ${ms / 1000} 秒，已终止进程。` : `环境准备失败：退出码 ${code}，信号 ${signal || '无'}。请查看上方完整错误。`)));
    });
  } finally {
    clearTimeout(timer); clearTimeout(hardTimer);
    process.removeListener('SIGINT', forward); process.removeListener('SIGTERM', forward);
  }
}

export async function probe(app, port) {
  const identity = sha(await realpath(app));
  try {
    const response = await fetch(`http://127.0.0.1:${port}/__workbench/status`, {signal: AbortSignal.timeout(1000)});
    const data = await response.json();
    return data.app === 'score-motion-workbench' && data.identity === identity;
  } catch { return false; }
}

async function startService(app, port, noOpen, env, ready) {
  const args = [join(app, 'scripts/start.mjs'), '--port', String(port)];
  if (noOpen) args.push('--no-open');
  const child = spawn(process.execPath, args, {cwd: app, env, stdio: 'inherit', detached: process.platform !== 'win32'});
  const forward = () => kill(child, 'SIGINT');
  process.once('SIGINT', forward); process.once('SIGTERM', forward);
  let polling = false, announced = false;
  const timer = setTimeout(() => { console.error('启动超过 45 秒，正在停止本次进程。'); kill(child); }, 45000);
  const hardTimer = setTimeout(() => kill(child, 'SIGKILL'), 48000);
  const interval = setInterval(async () => {
    if (polling || announced) return;
    polling = true;
    try {
      if (await probe(app, port)) {
        announced = true; clearTimeout(timer); clearTimeout(hardTimer); clearInterval(interval); result(ready);
      }
    } finally { polling = false; }
  }, 200);
  try {
    await new Promise((ok, fail) => {
      child.once('error', fail);
      child.once('exit', code => code === 0 && announced ? ok() : fail(new Error(`工作台进程退出：${code}。请检查端口占用和上方错误。`)));
    });
  } finally {
    clearInterval(interval); clearTimeout(timer); clearTimeout(hardTimer);
    process.removeListener('SIGINT', forward); process.removeListener('SIGTERM', forward);
  }
}

export async function main(argv, skillDir = ROOT) {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (!(major >= 24 || major === 22 && minor >= 12)) throw new Error('需要 Node.js 24 或 22.12+ 的 22.x。请使用本 Skill 的 bootstrap 入口。');
  const command = argv[0];
  if (!['install', 'prepare', 'start', 'status'].includes(command)) throw new Error('命令：install | prepare | start | status，必须提供 --dest <独立安装目录>。');
  const values = {port: '5173', timeout: '600'};
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--no-open') { values.noOpen = true; continue; }
    if (argv[i] === '--offline') { values.offline = true; continue; }
    if (!['--dest', '--port', '--timeout', '--archive'].includes(argv[i]) || !argv[i + 1] || argv[i + 1].startsWith('--')) throw new Error(`参数无效：${argv[i]}`);
    values[argv[i].slice(2)] = argv[++i];
  }
  if (!values.dest) throw new Error('请提供 --dest <独立安装目录>。');
  const dest = resolve(values.dest), port = Number(values.port), timeout = Number(values.timeout);
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || !Number.isInteger(timeout) || timeout < 1 || timeout > 1800) throw new Error('端口须为 1024–65535；环境准备超时须为 1–1800 秒。');
  const config = JSON.parse(await readFile(join(skillDir, 'release.json'), 'utf8'));
  if (command === 'status' && config.schema === 2 && !(await exists(join(dest, 'selected-release.json')))) {
    channel(config); result({status: 'not_installed', directory: dest, url: `http://127.0.0.1:${port}/`}); return;
  }
  const release = await resolveRelease(config, dest, {offline: values.offline || command === 'status'});
  const product = join(dest, 'releases', release.release, release.folder), app = join(product, 'app');
  const info = {release: release.release, sha256: release.sha256, directory: product, app, examples: join(product, '示例素材'), url: `http://127.0.0.1:${port}/`, launcher: join(product, process.platform === 'win32' ? '02_启动_Windows.cmd' : '01_启动_Mac.command')};
  if (command === 'status') {
    if (!(await exists(app))) { result({status: 'not_installed', ...info}); return; }
    await verifyProduct(product);
    result({status: await probe(app, port) ? 'ready' : 'stopped', ...info}); return;
  }
  const installed = await install(dest, release, values.archive, {offline: values.offline});
  await rememberRelease(dest, release);
  if (command === 'install') { result({status: 'installed', reused: installed.reused, ...info}); return; }
  if (command === 'start' && await probe(app, port)) { result({status: 'ready', reused: true, ...info}); return; }
  await noSymlink(join(dest, 'cache/npm'));
  const env = {...process.env, NPM_CONFIG_CACHE: join(dest, 'cache/npm'), NPM_CONFIG_FETCH_RETRIES: '0', NPM_CONFIG_FETCH_TIMEOUT: '30000', NPM_CONFIG_UPDATE_NOTIFIER: 'false', PATH: dirname(process.execPath) + (process.platform === 'win32' ? ';' : ':') + (process.env.PATH || '')};
  await runBounded(process.execPath, [join(app, 'scripts/start.mjs'), '--check'], {cwd: app, env, stdio: 'inherit'}, timeout * 1000);
  if (command === 'prepare') { result({status: 'prepared', ...info}); return; }
  await startService(app, port, values.noOpen, env, {status: 'ready', reused: false, ...info});
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.stack || error.message); result({status: 'error', message: error.message}); process.exitCode = 1; });
}
