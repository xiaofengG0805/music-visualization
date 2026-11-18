import type {IncomingMessage, ServerResponse} from 'node:http';
import {createReadStream, createWriteStream, existsSync} from 'node:fs';
import {mkdtemp, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn, spawnSync, type ChildProcess} from 'node:child_process';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import type {Plugin} from 'vite';
import {supportsAcceleratedAlpha, supportsHevcAlpha} from './proResAcceleration';

const ROOT = '/__recording/mov';
const MAX_UPLOAD_BYTES = 8 * 1024 ** 3;
const MAX_JOBS = 2;
const EXPIRY_MS = 60 * 60 * 1000;
type EncodingMode = 'apple' | 'software';
type TransparentFormat = 'hevc' | 'prores';
type Job = {format: TransparentFormat; mode?: EncodingMode; id: string; directory: string; output: string; state: 'uploading' | 'converting' | 'ready' | 'error'; seconds: number; bytes?: number; message?: string; child?: ChildProcess; timer?: NodeJS.Timeout; canceled: boolean};

function ffmpegExecutable(tool = 'ffmpeg') {
  const candidates = [tool === 'ffmpeg' ? process.env.FFMPEG_PATH : process.env.FFMPEG_PATH ? path.join(path.dirname(process.env.FFMPEG_PATH), 'ffprobe') : undefined, `/opt/homebrew/bin/${tool}`, `/usr/local/bin/${tool}`, tool].filter((p): p is string => !!p);
  return candidates.find(file => (file === tool || existsSync(file)) && spawnSync(file, ['-version'], {stdio: 'ignore', timeout: 5000}).status === 0);
}

export function proResArguments(input: string, output: string, fps: number, duration: number, mode: EncodingMode = 'software') {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('录制时长无效。');
  if (![30, 60, 120].includes(fps)) throw new Error('无效的录制帧率。');
  const codec = mode === 'apple'
    ? ['-c:v', 'prores_videotoolbox', '-profile:v', '4', '-allow_sw', '0', '-prio_speed', '1']
    : ['-c:v', 'prores_ks', '-profile:v', '4', '-alpha_bits', '16', '-vendor', 'apl0'];
  const format = mode === 'apple' ? 'bgra' : 'yuva444p10le';
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-c:v', 'libvpx-vp9', '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-vf', `fps=${fps},format=${format},tpad=stop_mode=clone:stop=-1`,
    '-af', 'apad', '-t', String(duration), ...codec,
    // Local editing does not need web playback faststart, which rewrites the entire MOV.
    '-c:a', 'pcm_s16le', '-progress', 'pipe:1', '-nostats', output];
}

export function hevcAlphaArguments(input: string, output: string, fps: number, duration: number) {
  if (!Number.isFinite(duration) || duration <= 0 || ![30, 60, 120].includes(fps)) throw new Error('录制参数无效。');
  return ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', '-c:v', 'libvpx-vp9', '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-vf', `fps=${fps},format=bgra,tpad=stop_mode=clone:stop=-1`,
    '-af', 'apad', '-t', String(duration), '-c:v', 'hevc_videotoolbox', '-alpha_quality', '0.75', '-allow_sw', '1',
    '-b:v', `${20 * fps / 30}M`, '-tag:v', 'hvc1', '-c:a', 'aac', '-b:a', '192k', '-progress', 'pipe:1', '-nostats', output];
}

export function transparentMovServer(): Plugin {
  const jobs = new Map<string, Job>();
  const encoder = ffmpegExecutable();
  const probeExecutable = ffmpegExecutable('ffprobe');
  let stopped = false;
  let acceleration: Promise<boolean> | undefined;
  let hevcSupport: Promise<boolean> | undefined;
  const canExportHevc = () => { hevcSupport ??= encoder ? supportsHevcAlpha(encoder) : Promise.resolve(false); return hevcSupport; };
  const encodingMode = async (): Promise<EncodingMode> => {
    if (!encoder) return 'software';
    acceleration ??= supportsAcceleratedAlpha(encoder);
    return await acceleration ? 'apple' : 'software';
  };
  const clean = async (job: Job) => {
    job.canceled = true;
    clearTimeout(job.timer);
    jobs.delete(job.id);
    // Wait for FFmpeg to release the files before deleting its temporary directory.
    const child = job.child;
    if (child && child.exitCode === null && child.signalCode === null) {
      await new Promise<void>(resolve => {
        child.once('close', resolve);
        child.kill('SIGTERM');
        const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
        timer.unref();
        child.once('close', () => clearTimeout(timer));
      });
    }
    await rm(job.directory, {recursive: true, force: true});
  };
  const json = (res: ServerResponse, code: number, data: unknown) => {
    res.writeHead(code, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(data));
  };
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url || '/', 'http://localhost');
    if (!url.pathname.startsWith(ROOT + '/') && url.pathname !== ROOT) { next(); return; }
    // This is a loopback-only local conversion service, not a public upload API.
    const host = req.headers.host || '';
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '') || !/^(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(host)) { json(res, 403, {error: '转换服务只允许本机使用。'}); return; }
    if (req.headers.origin && req.headers.origin !== `http://${host}` && req.headers.origin !== `https://${host}`) { json(res, 403, {error: '不允许跨站转换请求。'}); return; }
    if (url.pathname === ROOT + '/capabilities' && req.method === 'GET') {
      json(res, 200, {mode: await encodingMode(), available: !!encoder && !!probeExecutable, formats: {hevc: !!encoder && !!probeExecutable && await canExportHevc(), prores: !!encoder && !!probeExecutable}, format: 'Transparent MOV', maxUploadBytes: MAX_UPLOAD_BYTES}); return;
    }
    if (url.pathname === ROOT && req.method === 'POST') {
      if (!encoder || !probeExecutable || stopped) { json(res, 503, {error: '透明 MOV 转换服务不可用，请安装 FFmpeg 并重新启动工作台。'}); return; }
      const requestedFormat = url.searchParams.get('format') || 'hevc';
      if (requestedFormat !== 'hevc' && requestedFormat !== 'prores') { json(res, 400, {error: '不支持的透明视频格式。'}); return; }
      const format: TransparentFormat = requestedFormat;
      if (format === 'hevc' && !await canExportHevc()) { json(res, 503, {error: '此设备不支持 HEVC 透明 MOV，请选择 ProRes 4444 备选格式。'}); return; }
      const fps = Number(url.searchParams.get('fps'));
      if (![30, 60, 120].includes(fps)) { json(res, 400, {error: '无效的录制帧率。'}); return; }
      if (req.headers['content-type'] !== 'application/octet-stream') { json(res, 415, {error: '只接受录制视频数据。'}); return; }
      if (Number(req.headers['content-length'] || 0) > MAX_UPLOAD_BYTES) { json(res, 413, {error: '录制数据超过单次转换上限（8 GB）。'}); return; }
      if ([...jobs.values()].filter(job => job.state === 'uploading' || job.state === 'converting').length >= MAX_JOBS) { json(res, 429, {error: '已有转换任务，请完成或取消后重试。'}); return; }
      const directory = await mkdtemp(path.join(tmpdir(), 'score-transparent-mov-'));
      const job: Job = {format, id: randomUUID(), directory, output: path.join(directory, 'transparent.mov'), state: 'uploading', seconds: 0, canceled: false};
      jobs.set(job.id, job);
      job.timer = setTimeout(() => void clean(job), EXPIRY_MS); job.timer.unref();
      const input = path.join(directory, 'capture.webm');
      let received = 0;
      const limit = new Transform({transform(chunk: Buffer, _encoding, callback) {
        received += chunk.length;
        callback(received > MAX_UPLOAD_BYTES ? new Error('录制数据超过单次转换上限（8 GB）。') : null, chunk);
      }});
      try {
        await pipeline(req, limit, createWriteStream(input));
        if (job.canceled || stopped || !received) throw new Error('录制数据为空或任务已取消。');
        job.state = 'converting';
        // MediaRecorder WebM may omit duration and end its video before the final audio packet.
        // Use the longest packet timeline, padding only the shorter tail instead of cutting audio.
        res.once('close', () => { if (!res.writableEnded) void clean(job); });
        const probe = spawn(probeExecutable, ['-v', 'error', '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', input], {stdio: ['ignore', 'pipe', 'pipe']});
        job.child = probe;
        let timeline = '', duration = 0;
        const readTimeline = (text: string) => {
          for (const line of text.split('\n')) {
            const [start, length] = line.split(',').map(Number);
            if (Number.isFinite(start)) duration = Math.max(duration, start + (Number.isFinite(length) ? length : 0));
          }
        };
        probe.stdout.on('data', chunk => { timeline += String(chunk); const i = timeline.lastIndexOf('\n'); if (i >= 0) { readTimeline(timeline.slice(0, i)); timeline = timeline.slice(i + 1); } });
        await new Promise<void>((resolve, reject) => {
          probe.once('error', reject);
          probe.once('close', code => { readTimeline(timeline); if (code === 0) resolve(); else reject(new Error('录制视频时长读取失败。')); });
        });
        job.child = undefined;
        if (job.canceled || stopped) throw new Error('转换已取消。');
        if (!duration) throw new Error('录制视频没有可用的时间轴。');
        const encode = (mode: EncodingMode) => {
          if (job.canceled || stopped) return;
          job.mode = mode;
          job.seconds = 0;
          const child = spawn(encoder, format === 'hevc' ? hevcAlphaArguments(input, job.output, fps, duration) : proResArguments(input, job.output, fps, duration, mode), {stdio: ['ignore', 'pipe', 'pipe']});
          job.child = child;
          let errorText = '', pending = '';
          child.stderr.on('data', chunk => { errorText = (errorText + String(chunk)).slice(-4000); });
          child.stdout.on('data', chunk => {
            pending += String(chunk);
            const lines = pending.split('\n'); pending = lines.pop() || '';
            for (const line of lines) if (line.startsWith('out_time_us=')) job.seconds = Math.max(0, Number(line.slice(12)) / 1e6 || 0);
          });
          child.once('error', error => { errorText = error.message; });
          child.once('close', code => { void (async () => {
            job.child = undefined;
            if (job.canceled) return;
            const output = await stat(job.output).catch(() => null);
            if (code === 0 && output?.size) {
              job.bytes = output.size;
              job.state = 'ready';
              await rm(input, {force: true});
            } else if (format === 'prores' && mode === 'apple') {
              // Keep the source until success, and overwrite a failed accelerated output safely.
              acceleration = Promise.resolve(false);
              console.warn('[transparent-mov] Apple encoder failed; retrying with the validated software encoder.');
              encode('software');
            } else { job.state = 'error'; job.message = '透明 MOV 转换失败，请检查磁盘空间或 FFmpeg 安装。'; console.error('[transparent-mov]', errorText); }
          })().catch(error => { if (!job.canceled) { job.state = 'error'; job.message = '透明 MOV 文件整理失败。'; console.error('[transparent-mov]', error); } }); });
        };
        encode(format === 'hevc' ? 'apple' : await encodingMode());
        json(res, 202, {id: job.id});
      } catch (error) {
        await clean(job);
        if (!res.destroyed) json(res, 400, {error: error instanceof Error ? error.message : '录制数据读取失败。'});
      }
      return;
    }
    const match = url.pathname.match(/^\/__recording\/mov\/([a-f0-9-]{36})(\/file)?$/);
    const job = match ? jobs.get(match[1]) : undefined;
    if (!job) { json(res, 404, {error: '转换任务不存在或已过期。'}); return; }
    if (!match?.[2] && req.method === 'DELETE') { await clean(job); json(res, 200, {canceled: true}); return; }
    if (!match?.[2] && req.method === 'GET') { json(res, 200, {state: job.state, format: job.format, mode: job.mode, seconds: job.seconds, bytes: job.bytes, error: job.message}); return; }
    if (match?.[2] && req.method === 'GET') {
      if (job.state !== 'ready') { json(res, 409, {error: 'MOV 尚未生成。'}); return; }
      const info = await stat(job.output);
      const name = (url.searchParams.get('name') || 'transparent.mov').replace(/[\r\n"\\/]/g, '_').slice(0, 160);
      res.writeHead(200, {'Content-Type': 'video/quicktime', 'Content-Length': info.size, 'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="transparent.mov"; filename*=UTF-8''${encodeURIComponent(name)}`});
      // Stream the large MOV directly to the browser download instead of keeping it in JS memory.
      await pipeline(createReadStream(job.output), res).catch(() => {});
      if (res.writableFinished && !job.canceled) { clearTimeout(job.timer); job.timer = setTimeout(() => void clean(job), 90_000); job.timer.unref(); }
      return;
    }
    json(res, 405, {error: '不支持的请求。'});
  };
  const attach = (server: {middlewares: {use: (handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void}; httpServer: {once: (event: string, callback: () => void) => unknown} | null}) => {
    server.middlewares.use((req, res, next) => { void middleware(req, res, next).catch(error => {
      console.error('[transparent-mov]', error);
      if (!res.headersSent && !res.destroyed) json(res, 500, {error: '本地 MOV 转换服务出错。'});
    }); });
    server.httpServer?.once('close', () => { stopped = true; for (const job of jobs.values()) void clean(job); });
  };
  return {name: 'transparent-mov-export', configureServer: attach, configurePreviewServer: attach};
}
