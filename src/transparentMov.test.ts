import {afterEach, expect, it, vi} from 'vitest';
import {convertTransparentMov, ensureTransparentMovSupport} from './transparentMov';

afterEach(() => vi.unstubAllGlobals());

it('checks HEVC alpha support before recording and does not silently substitute a large format', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, json: async () => ({available: true, formats: {hevc: false, prores: true}})}));
  await expect(ensureTransparentMovSupport()).rejects.toThrow('选择 ProRes');
  await expect(ensureTransparentMovSupport('prores')).resolves.toBeUndefined();
});

it('accepts an available HEVC alpha service', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, json: async () => ({available: true, formats: {hevc: true, prores: true}})}));
  await expect(ensureTransparentMovSupport()).resolves.toBeUndefined();
});

it('passes the explicitly selected ProRes format to conversion', async () => {
  const fetch = vi.fn().mockResolvedValueOnce({ok: true, json: async () => ({id: '12345678-1234-1234-1234-123456789abc'})})
    .mockResolvedValueOnce({ok: true, json: async () => ({state: 'ready', bytes: 200})});
  vi.stubGlobal('fetch', fetch);
  await convertTransparentMov(new Blob(['capture']), 30, 'score.mov', new AbortController().signal, vi.fn(), 'prores');
  expect(fetch.mock.calls[0][0]).toBe('/__recording/mov?fps=30&format=prores');
});
