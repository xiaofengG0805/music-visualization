import {spawn} from 'node:child_process';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

/** Probe actual encode + decoded alpha, not just the presence of an encoder name. */
export async function supportsAcceleratedAlpha(ffmpeg: string): Promise<boolean> {
  if (process.platform !== 'darwin') return false;
  const directory = await mkdtemp(path.join(tmpdir(), 'score-prores-probe-'));
  const file = path.join(directory, 'probe.mov');
  const run = (args: string[], input?: Buffer) => new Promise<Buffer>((resolve, reject) => {
    const child = spawn(ffmpeg, args, {stdio: ['pipe', 'pipe', 'ignore']});
    const chunks: Buffer[] = [];
    let bytes = 0;
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('ProRes probe timed out')); }, 10_000);
    timer.unref();
    child.once('error', reject);
    child.stdout.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) { child.kill(); reject(new Error('Unexpected probe output')); return; }
      chunks.push(chunk);
    });
    child.once('close', code => { clearTimeout(timer); if (code === 0) resolve(Buffer.concat(chunks)); else reject(new Error('ProRes probe failed')); });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
  try {
    const pixels = Buffer.alloc(128 * 128 * 4);
    for (let y = 32; y < 96; y++) for (let x = 32; x < 96; x++) pixels[(y * 128 + x) * 4 + 3] = 255;
    for (let y = 16; y < 24; y++) for (let x = 16; x < 24; x++) { const i = (y * 128 + x) * 4; pixels[i] = 220; pixels[i + 1] = 140; pixels[i + 3] = 128; }
    await run(['-v', 'error', '-nostdin', '-y', '-f', 'rawvideo', '-pixel_format', 'bgra', '-video_size', '128x128', '-framerate', '30', '-i', 'pipe:0', '-frames:v', '1',
      '-c:v', 'prores_videotoolbox', '-profile:v', '4', '-allow_sw', '0', '-prio_speed', '1', file], pixels);
    const decoded = await run(['-v', 'error', '-nostdin', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1']);
    const center = (64 * 128 + 64) * 4, partial = (20 * 128 + 20) * 4;
    return decoded.length === pixels.length && decoded[3] < 5 && decoded[center + 3] > 250 &&
      Math.max(...decoded.subarray(center, center + 3)) < 15 && decoded[partial + 3] > 100 && decoded[partial + 3] < 155;
  } catch { return false; }
  finally { await rm(directory, {recursive: true, force: true}); }
}

/** HEVC alpha is an Apple-specific codec; request it explicitly and never accept plain HEVC. */
export async function supportsHevcAlpha(ffmpeg: string): Promise<boolean> {
  if (process.platform !== 'darwin') return false;
  const directory = await mkdtemp(path.join(tmpdir(), 'score-hevc-alpha-probe-'));
  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(ffmpeg, ['-v', 'error', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=red@0.5:s=128x128:d=0.04,format=bgra', '-frames:v', '1',
        '-c:v', 'hevc_videotoolbox', '-alpha_quality', '0.75', '-allow_sw', '1', '-b:v', '20M', '-tag:v', 'hvc1', path.join(directory, 'probe.mov')], {stdio: 'ignore'});
      const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('HEVC alpha probe timed out')); }, 10_000); timer.unref();
      child.once('error', reject);
      child.once('close', code => { clearTimeout(timer); if (code === 0) resolve(); else reject(new Error('HEVC alpha unavailable')); });
    });
    return true;
  } catch { return false; }
  finally { await rm(directory, {recursive: true, force: true}); }
}
