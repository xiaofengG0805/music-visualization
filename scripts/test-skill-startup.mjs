import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';

const dest = resolve(process.argv[2] || '.analysis/skill-first-install');
const cli = resolve('skills/score-motion-workbench/scripts/workbench.mjs');
async function freePort() {
  const server = createServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const port = server.address().port; await new Promise(ok => server.close(ok)); return port;
}
function run(command, port) {
  const child = spawn(process.execPath, [cli, command, '--offline', '--dest', dest, '--port', String(port), '--no-open'], {stdio: ['ignore', 'pipe', 'pipe']});
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { output += chunk; });
  const finished = new Promise((ok, fail) => { child.once('error', fail); child.once('exit', code => ok({code, output})); });
  return {child, output: () => output, finished};
}
async function bounded(promise, ms) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('Skill integration test timed out')), ms); })]); }
  finally { clearTimeout(timer); }
}
const records = output => output.split(/\r?\n/).filter(line => line.startsWith('WORKBENCH_RESULT_JSON:')).map(line => JSON.parse(line.slice('WORKBENCH_RESULT_JSON:'.length)));
const port = await freePort(), running = run('start', port);
try {
  await bounded((async () => {
    while (!records(running.output()).some(record => record.status === 'ready')) {
      if (running.child.exitCode !== null) throw new Error(running.output());
      await new Promise(ok => setTimeout(ok, 100));
    }
  })(), 65000);
  for (const path of ['/', '/src/App.tsx', '/soundfonts/MS-Basic.sf3']) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {signal: AbortSignal.timeout(5000)});
    assert.equal(response.status, 200); await response.body.cancel();
  }
  const duplicate = run('start', port);
  const duplicateResult = await bounded(duplicate.finished, 15000).finally(() => duplicate.child.kill());
  assert.equal(duplicateResult.code, 0, duplicateResult.output);
  assert.equal(records(duplicateResult.output).at(-1).reused, true);
  const status = run('status', port);
  const statusResult = await bounded(status.finished, 15000).finally(() => status.child.kill());
  assert.equal(records(statusResult.output).at(-1).status, 'ready');
} finally {
  running.child.kill('SIGTERM');
  await bounded(running.finished, 10000).catch(() => running.child.kill('SIGKILL'));
}
await assert.rejects(fetch(`http://127.0.0.1:${port}/`, {signal: AbortSignal.timeout(1000)}));
const other = createServer((_request, response) => response.end('another-app'));
other.listen(0, '127.0.0.1'); await once(other, 'listening');
try {
  const port = other.address().port, blocked = run('start', port);
  const value = await bounded(blocked.finished, 15000).finally(() => blocked.child.kill());
  assert.equal(value.code, 1, value.output);
  assert.equal(await (await fetch(`http://127.0.0.1:${port}/`)).text(), 'another-app');
} finally { await new Promise(ok => other.close(ok)); }
console.log('Skill startup passed: actual readiness, assets, repeat launch, status, clean shutdown, occupied port preserves other app.');
