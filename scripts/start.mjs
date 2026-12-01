import {createHash} from 'node:crypto';
import {existsSync, readFileSync, realpathSync} from 'node:fs';
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn, spawnSync} from 'node:child_process';

const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
process.chdir(root);
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const noOpen = args.includes('--no-open') || process.env.WORKBENCH_NO_OPEN === '1';
const portArg = args.indexOf('--port');
const port = portArg >= 0 ? Number(args[portArg + 1]) : 5173;
const url = `http://127.0.0.1:${port}/`;
const identity = createHash('sha256').update(root).digest('hex');
const statusPath = '/__workbench/status';
const stampPath = join(root, '.runtime/dependencies.json');

function openBrowser() {
  if (noOpen) return;
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'rundll32.exe' : 'xdg-open';
  const params = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', url] : [url];
  const child = spawn(command, params, {stdio: 'ignore', detached: true});
  child.on('error', () => console.log(`请手动在浏览器打开：${url}`));
  child.unref();
}

function installDependencies() {
  const bin = dirname(realpathSync(process.execPath));
  const npmCli = [join(bin, 'node_modules/npm/bin/npm-cli.js'), join(bin, '../lib/node_modules/npm/bin/npm-cli.js')].find(existsSync);
  const params = ['ci', '--include=dev', '--no-audit', '--no-fund'];
  const result = npmCli
    ? spawnSync(process.execPath, [npmCli, ...params], {cwd: root, stdio: 'inherit'})
    : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', params, {cwd: root, stdio: 'inherit', shell: process.platform === 'win32'});
  if (result.error || result.status !== 0) throw new Error('依赖安装失败。请检查网络和上方提示，再次双击启动即可重试。');
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (!(major >= 24 || (major === 22 && minor >= 12))) throw new Error('请使用 Node.js 24，或双击对应系统的 Start 启动器。');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('端口必须为 1024–65535 的整数。');
  if (!checkOnly) {
    try {
      const response = await fetch(`${url.slice(0, -1)}${statusPath}`, {signal: AbortSignal.timeout(1500)});
      const state = await response.json();
      if (state.app === 'score-motion-workbench' && state.identity === identity) {
        console.log(`工作台已经启动：${url}`);
        openBrowser();
        return;
      }
    } catch { /* Vite will report an occupied port without stopping other apps. */ }
  }
  for (const file of ['package-lock.json', 'public/soundfonts/MS-Basic.sf3', 'examples/practice.musicxml', 'examples/practice.mid']) {
    if (!existsSync(join(root, file))) throw new Error(`项目文件不完整：${file}。请完整解压下载的 ZIP 后重试。`);
  }
  const fingerprint = createHash('sha256')
    .update(readFileSync('package.json')).update(readFileSync('package-lock.json'))
    .update(`${process.platform}/${process.arch}/${major}`).digest('hex');
  const oldStamp = await readFile(stampPath, 'utf8').catch(() => '');
  const ready = existsSync('node_modules/vite/package.json') && existsSync('node_modules/typescript/package.json') && oldStamp === fingerprint;
  if (!ready) {
    await mkdir('.runtime', {recursive: true});
    const lock = '.runtime/install.lock';
    try { await mkdir(lock); } catch { throw new Error('另一个启动器正在安装依赖，请等待其完成。若上次异常退出，删除 .runtime/install.lock 文件夹后重试。'); }
    try {
      console.log('首次启动或版本更新：正在安装依赖，请保持联网并等待……');
      installDependencies();
      await writeFile(stampPath, fingerprint);
    } finally { await rm(lock, {recursive: true, force: true}); }
  }
  if (checkOnly) { console.log('运行环境、项目文件和依赖检查通过。'); return; }
  const {createServer} = await import('vite');
  const server = await createServer({
    root,
    server: {host: '127.0.0.1', port, strictPort: true},
    plugins: [{name: 'workbench-launch-status', configureServer(vite) {
      vite.middlewares.use(statusPath, (_request, response) => {
        response.setHeader('Content-Type', 'application/json');
        response.setHeader('Cache-Control', 'no-store');
        response.end(JSON.stringify({app: 'score-motion-workbench', identity}));
      });
    }}],
  });
  try { await server.listen(); }
  catch (error) { await server.close(); throw error; }
  console.log(`\n乐谱动画工作台已启动：${url}\n请保留此窗口，关闭窗口或按 Ctrl+C 停止服务。\n`);
  openBrowser();
  let stopping = false;
  const stop = async () => { if (stopping) return; stopping = true; await server.close(); process.exit(0); };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

main().catch(error => { console.error(`\n启动失败：${error.message}\n`); process.exitCode = 1; });
