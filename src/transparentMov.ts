const ROOT = '/__recording/mov';

export type TransparentExportFormat = 'hevc' | 'prores';

export async function ensureTransparentMovSupport(format: TransparentExportFormat = 'hevc') {
  try {
    const response = await fetch(`${ROOT}/capabilities`, {cache: 'no-store'});
    const capabilities = await response.json();
    if (!response.ok || capabilities.available !== true) throw new Error();
    if (capabilities.formats?.[format] !== true) throw new Error(format === 'hevc' ? '此设备不支持 HEVC 透明 MOV，请在无背景设置中选择 ProRes 4444。' : '此设备不支持 ProRes 透明 MOV。');
  } catch (error) {
    if (error instanceof Error && error.message.includes('此设备')) throw error;
    throw new Error('透明 MOV 导出需要本地转换服务。请安装 FFmpeg 并重新启动工作台，再开始录制。');
  }
}

async function resultJson(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '透明 MOV 转换请求失败。');
  return data;
}

export async function convertTransparentMov(blob: Blob, fps: number, filename: string, signal: AbortSignal, onProgress: (message: string) => void, format: TransparentExportFormat = 'hevc') {
  let jobId: string | undefined;
  let ready = false;
  try {
    onProgress('正在提交本机透明 MOV 转换…');
    const started = await resultJson(await fetch(`${ROOT}?fps=${fps}&format=${format}`, {method: 'POST', headers: {'Content-Type': 'application/octet-stream'}, body: blob, signal}));
    if (typeof started.id !== 'string' || !/^[a-f0-9-]{36}$/.test(started.id)) throw new Error('转换任务无效。');
    jobId = started.id;
    for (;;) {
      signal.throwIfAborted();
      const job = await resultJson(await fetch(`${ROOT}/${jobId}`, {signal, cache: 'no-store'}));
      if (job.state === 'error') throw new Error(job.error || '透明 MOV 转换失败。');
      if (job.state === 'ready') {
        ready = true;
        return {url: `${ROOT}/${jobId}/file?name=${encodeURIComponent(filename)}`, bytes: Number(job.bytes) || 0};
      }
      onProgress(`${job.mode === 'apple' ? '加速生成' : '正在生成'}${format === 'hevc' ? 'HEVC 透明 MOV' : 'ProRes 透明 MOV'} · 已处理 ${Math.floor(Number(job.seconds) || 0)} 秒，请保持工作台开启…`);
      await new Promise<void>((resolve, reject) => {
        const abort = () => { clearTimeout(timer); reject(signal.reason); };
        const timer = window.setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, 1000);
        signal.addEventListener('abort', abort, {once: true});
        if (signal.aborted) abort();
      });
    }
  } finally {
    if (jobId && !ready) void fetch(`${ROOT}/${jobId}`, {method: 'DELETE'}).catch(() => {});
  }
}
