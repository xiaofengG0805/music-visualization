import {readFile, writeFile, readdir, mkdir, stat} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {zipSync} from 'fflate';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outputIndex = args.indexOf('--out');
const output = resolve(outputIndex >= 0 ? args[outputIndex + 1] : join(root, 'release/score-motion-workbench.zip'));
const prefix = '乐谱动画工作台/';
const files = {};
const manifest = [];
const excluded = new Set(['node_modules', '.runtime', '.git', 'dist', '.analysis', '.DS_Store', 'summer-local']);

async function add(source, target, executable = false) {
  let bytes = new Uint8Array(await readFile(join(root, source)));
  if (target.endsWith('.cmd') || target.endsWith('.ps1')) {
    bytes = new TextEncoder().encode(new TextDecoder().decode(bytes).replace(/\r?\n/g, '\r\n'));
  }
  const mode = executable || target.endsWith('.command') || target.endsWith('.sh') ? 0o100755 : 0o100644;
  files[prefix + target] = [bytes, {os: 3, attrs: (mode << 16) >>> 0, level: 6}];
  manifest.push({path: target, sha256: createHash('sha256').update(bytes).digest('hex'), mode});
}

async function directory(source, target) {
  for (const entry of (await readdir(join(root, source), {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name))) {
    if (excluded.has(entry.name) || entry.name.startsWith('.env') || entry.name.endsWith('.tsbuildinfo')) continue;
    const from = `${source}/${entry.name}`, to = `${target}/${entry.name}`;
    if (entry.isDirectory()) await directory(from, to);
    else if (entry.isFile()) await add(from, to);
  }
}

for (const name of ['01_启动_Mac.command', '02_启动_Windows.cmd', '03_先看这里.txt']) await add(`distribution/${name}`, name);
for (const name of ['package.json', 'package-lock.json', 'index.html', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts', '.gitignore', 'Start-Mac.command', 'Start-Windows.cmd']) await add(name, `app/${name}`);
for (const name of ['src', 'public', 'scripts', 'examples', 'distribution']) await directory(name, `app/${name}`);
for (const name of ['使用说明.md', '功能说明.md', 'START_HERE.md', '更新记录.md']) {
  let text = await readFile(join(root, name), 'utf8');
  text = text.replaceAll('Start-Mac.command', '01_启动_Mac.command').replaceAll('Start-Windows.cmd', '02_启动_Windows.cmd').replaceAll('examples/practice', '示例素材/practice');
  if (name === 'START_HERE.md') text = '> 开发命令请在 `app` 文件夹中运行。\n\n' + text;
  const bytes = new TextEncoder().encode(text);
  const path = `使用帮助/${name}`;
  files[prefix + path] = [bytes, {os: 3, attrs: (0o100644 << 16) >>> 0, level: 6}];
  manifest.push({path, sha256: createHash('sha256').update(bytes).digest('hex'), mode: 0o100644});
}
await add('docs/change-history.json', 'app/docs/change-history.json');
await add('更新记录.md', 'app/更新记录.md');
for (const name of ['practice.musicxml', 'practice.mid', 'practice.mxl']) await add(`examples/${name}`, `示例素材/${name}`);
// Human changelog links to its structured history; keep both in the user help folder.
for (const name of await readdir(join(root, 'docs'))) {
  if (name.endsWith('.md') || name === 'change-history.json') await add(`docs/${name}`, `使用帮助/docs/${name}`);
}
const metadata = new TextEncoder().encode(JSON.stringify({format: 1, files: manifest}, null, 2));
files[prefix + 'app/package-manifest.json'] = [metadata, {os: 3, attrs: (0o100644 << 16) >>> 0, level: 6}];
await mkdir(dirname(output), {recursive: true});
await writeFile(output, zipSync(files));
console.log(`用户版打包完成：${output}`);
console.log(`包含 ${manifest.length + 1} 个文件，${((await stat(output)).size / 1024 / 1024).toFixed(1)} MB；首页仅有两个启动器、简短说明和三个分类文件夹。`);
