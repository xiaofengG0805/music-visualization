import {build} from 'esbuild';
import {readFile, writeFile, mkdir, readdir, stat} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {zipSync} from 'fflate';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skill = join(root, 'skills/score-motion-workbench');
await build({entryPoints: [join(root, 'scripts/skill-runner.mjs')], outfile: join(skill, 'scripts/workbench.mjs'),
  bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: false, legalComments: 'none'});
await writeFile(join(skill, 'scripts/FFLATE-LICENSE.txt'), await readFile(join(root, 'node_modules/fflate/LICENSE')));
const files = {};
async function collect(dir, prefix) {
  for (const entry of (await readdir(dir, {withFileTypes: true})).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
    const path = join(dir, entry.name), name = prefix + entry.name;
    if (entry.isDirectory()) await collect(path, name + '/');
    else {
      const mode = name.endsWith('.sh') ? 0o100755 : 0o100644;
      let bytes = await readFile(path);
      if (name.endsWith('.ps1')) bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(bytes.toString('utf8').replace(/^\uFEFF/, '').replace(/\r?\n/g, '\r\n'))]);
      files[name] = [bytes, {os: 3, attrs: (mode << 16) >>> 0, level: 9}];
    }
  }
}
await collect(skill, 'score-motion-workbench/');
await mkdir(join(root, 'release'), {recursive: true});
const output = join(root, 'release/score-motion-workbench.skill.zip');
await writeFile(output, zipSync(files));
console.log(`Skill 已打包：${output} (${(await stat(output)).size} bytes, ${Object.keys(files).length} files)`);
