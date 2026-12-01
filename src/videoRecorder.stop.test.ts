import {afterEach, expect, it, vi} from 'vitest';
import {beginVideoRecording, type RecordingState} from './videoRecorder';
import {captureDrawnFrame,usesDrawnFrames} from './canvasCapture';

afterEach(() => vi.unstubAllGlobals());

function setup({width = 1920, height = 1080, fps = 60, mp4 = false, transparent = false, drawnFrames = false} = {}) {
  const encoderOptions: MediaRecorderOptions[] = [];
  const click = vi.fn();
  const videoTrack = {stop: vi.fn(),requestFrame:vi.fn()};
  const states: RecordingState[] = [];
  class FakeMediaStream {
    constructor(readonly tracks: unknown[] = []) {}
    getTracks() { return this.tracks; }
    getAudioTracks() { return this.tracks.filter(track => track !== videoTrack); }
    getVideoTracks() { return this.tracks.filter(track => track === videoTrack); }
  }
  class FakeMediaRecorder {
    static isTypeSupported(type: string) { return type === 'video/webm' || type === 'video/webm;codecs=vp9,opus' || (mp4 && type.startsWith('video/mp4')); }
    state = 'inactive';
    mimeType = 'video/webm';
    constructor(_stream: MediaStream, options: MediaRecorderOptions) { encoderOptions.push(options); this.mimeType = options.mimeType || 'video/webm'; }
    ondataavailable: ((event: {data: Blob}) => void) | null = null;
    onstop: (() => void) | null = null;
    onerror: (() => void) | null = null;
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.ondataavailable?.({data: new Blob(['recorded frames'], {type: this.mimeType})});
      this.onstop?.();
    }
  }
  const link = {href: '', download: '', click};
  vi.stubGlobal('window', {MediaRecorder: FakeMediaRecorder, setTimeout: vi.fn()});
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
  vi.stubGlobal('MediaStream', FakeMediaStream);
  vi.stubGlobal('document', {createElement: () => link});
  vi.stubGlobal('URL', {createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn()});
  const captureStream=vi.fn(()=>new FakeMediaStream([videoTrack]));
  const canvas = {width, height, captureStream} as unknown as HTMLCanvasElement;
  const audio = new FakeMediaStream([{}]) as unknown as MediaStream;
  const session = beginVideoRecording(canvas, audio, {onState: state => states.push(state)}, '片段', fps, transparent,'hevc',drawnFrames);
  return {session, states, click, link, videoTrack, encoderOptions,canvas,captureStream};
}

it('records completed drawings explicitly and stops accepting them after saving',async()=>{
  const {session,canvas,captureStream,videoTrack}=setup({drawnFrames:true});
  expect(captureStream).toHaveBeenCalledWith(0);
  expect(usesDrawnFrames(canvas)).toBe(true);
  expect(videoTrack.requestFrame).toHaveBeenCalledOnce();
  captureDrawnFrame(canvas);expect(videoTrack.requestFrame).toHaveBeenCalledTimes(2);
  session.stop();await session.completion;
  captureDrawnFrame(canvas);expect(videoTrack.requestFrame).toHaveBeenCalledTimes(2);
  expect(usesDrawnFrames(canvas)).toBe(false);
  expect(videoTrack.stop).toHaveBeenCalledOnce();
});

it('saves the captured portion when recording is stopped early', async () => {
  const {session, states, click, link, videoTrack} = setup();
  session.stop();
  await session.completion;
  expect(states).toEqual(['recording', 'finalizing', 'downloaded']);
  expect(link.download).toMatch(/^片段-\d{4}-\d{2}-\d{2}\.webm$/);
  expect(click).toHaveBeenCalledOnce();
  expect(videoTrack.stop).toHaveBeenCalledOnce();
});

it('still discards the recording when canceled', async () => {
  const {session, states, click} = setup();
  session.cancel();
  await session.completion;
  expect(states).toEqual(['recording', 'canceled']);
  expect(click).not.toHaveBeenCalled();
});

it('lets a 4K MP4 encoder negotiate its codec level and receive the higher bitrate', async () => {
  const {session, encoderOptions, link} = setup({width: 3840, height: 2160, fps: 30, mp4: true});
  session.stop();
  await session.completion;
  expect(encoderOptions).toEqual([{mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', videoBitsPerSecond: 32_000_000, audioBitsPerSecond: 192_000}]);
  expect(link.download).toMatch(/\.mp4$/);
});

it('downloads only the converted MOV for a transparent recording', async () => {
  const fetch = vi.fn().mockResolvedValueOnce({ok: true, json: async () => ({id: '12345678-1234-1234-1234-123456789abc'})})
    .mockResolvedValueOnce({ok: true, json: async () => ({state: 'ready', bytes: 4096})});
  vi.stubGlobal('fetch', fetch);
  const {session, states, click, link} = setup({transparent: true});
  session.stop();
  await session.completion;
  expect(states.at(-1)).toBe('downloaded');
  expect(link.download).toMatch(/\.mov$/);
  expect(link.href).toContain('/__recording/mov/12345678-1234-1234-1234-123456789abc/file?name=');
  expect(click).toHaveBeenCalledOnce();
  expect(fetch.mock.calls[0][1].headers['Content-Type']).toBe('application/octet-stream');
});

it('preserves a labeled source backup and reports failure if MOV conversion fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: false, json: async () => ({error: 'disk full'})}));
  const {session, states, link, click} = setup({transparent: true});
  session.stop();
  await expect(session.completion).rejects.toThrow('原始录制备份');
  expect(states.at(-1)).toBe('error');
  expect(link.download).toContain('原始录制备份');
  expect(link.download).toMatch(/\.webm$/);
  expect(click).toHaveBeenCalledOnce();
});

it('cancels MOV generation after the recording has stopped without downloading a file', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, json: async () => ({id: '12345678-1234-1234-1234-123456789abc'})}));
  const {session, states, click} = setup({transparent: true});
  session.stop();
  session.cancel();
  await session.completion;
  expect(states.at(-1)).toBe('canceled');
  expect(click).not.toHaveBeenCalled();
});
