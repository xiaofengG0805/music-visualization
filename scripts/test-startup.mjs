import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {createServer as httpServer} from 'node:http';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
function start(port) {
  const child = spawn(process.execPath, ['scripts/start.mjs', '--no-open', '--port', String(port)], {stdio: ['ignore', 'pipe', 'pipe']});
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });
  const finished = once(child, 'exit').then(([code]) => ({code, output}));
  return {child, finished, output: () => output};
}
async function withTimeout(promise, ms) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Startup test timed out')), ms); })]); }
  finally { clearTimeout(timer); }
}
const port = await freePort();
const running = start(port);
try {
  let ready = false;
  for (let i = 0; i < 200; i++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/__workbench/status`, {signal: AbortSignal.timeout(500)});
      const state = await response.json();
      assert.equal(state.app, 'score-motion-workbench');
      ready = true; break;
    } catch { await new Promise(resolve => setTimeout(resolve, 100)); }
  }
  assert.ok(ready, running.output());
  for (const path of ['/', '/src/App.tsx', '/soundfonts/MS-Basic.sf3', '/examples/practice.musicxml']) {
    // examples/ is served by Vite in development; MIDI and XML are also in the downloaded ZIP.
    const response = await fetch(`http://127.0.0.1:${port}${path}`);
    assert.equal(response.status, 200, path);
    await response.body.cancel();
  }
  const duplicate = start(port);
  const duplicateResult = await withTimeout(duplicate.finished, 10000).finally(() => duplicate.child.kill());
  assert.equal(duplicateResult.code, 0, duplicateResult.output);
  assert.match(duplicateResult.output, /已经启动/);
  if (process.env.WORKBENCH_BROWSER_TEST === '1') {
    const {default: puppeteer} = await import('puppeteer-core');
    const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: true,
      args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
      const page = await browser.newPage();
      await page.setViewport({width: 1280, height: 900});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'domcontentloaded'});
      await page.waitForSelector('[aria-label="乐谱预览与文件拖放区"]');
      const files = await Promise.all(['practice.musicxml', 'practice.mid'].map(async name => ({name, bytes: [...await readFile(`examples/${name}`)]})));
      await page.evaluate(files => {
        const dataTransfer = new DataTransfer();
        for (const file of files) dataTransfer.items.add(new File([new Uint8Array(file.bytes)], file.name));
        document.querySelector('[aria-label="乐谱预览与文件拖放区"]').dispatchEvent(new DragEvent('drop', {dataTransfer, bubbles: true}));
      }, files);
      await page.waitForFunction(() => {
        const button = document.querySelector('button[aria-label="播放（空格键）"]');
        return button && !button.disabled;
      }, {timeout: 90000});
      await page.click('button[aria-label="播放（空格键）"]');
      await page.waitForSelector('button[aria-label="暂停（空格键）"]', {timeout: 30000});
      assert.ok(await page.$('canvas'), 'Score canvas not created');
      assert.deepEqual(errors, []);
      console.log('Browser passed: import included score and MIDI, generate animation, start playback.');
    } finally { await browser.close(); }
  }
} finally {
  running.child.kill();
  await withTimeout(running.finished, 10000).catch(() => running.child.kill('SIGKILL'));
}
const occupied = httpServer((_request, response) => response.end('another-app'));
occupied.listen(0, '127.0.0.1'); await once(occupied, 'listening');
try {
  const port = occupied.address().port;
  const blocked = start(port);
  const result = await withTimeout(blocked.finished, 15000).finally(() => blocked.child.kill());
  assert.equal(result.code, 1, result.output);
  assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), 'another-app');
} finally { await new Promise(resolve => occupied.close(resolve)); }
console.log('Startup passed: ready, assets, repeat launch, occupied port preserves other app.');
