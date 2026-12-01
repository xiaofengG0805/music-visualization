import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import puppeteer from 'puppeteer-core';
import {createServer} from 'vite';

const executablePath = [process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(path => path && existsSync(path));
assert.ok(executablePath, 'Set CHROME_PATH to Chrome or Chromium.');
const server = await createServer({configFile: false, optimizeDeps: {noDiscovery: true, include: []}, plugins: [{name: 'lyric-test-page', configureServer(server) {
  server.middlewares.use('/__lyric_test__', (_request, response) => {
    response.setHeader('Content-Type', 'text/html'); response.end('<!doctype html><html><body></body></html>');
  });
}}], server: {host: '127.0.0.1', port: 5189}});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== 'string');
  browser = await puppeteer.launch({executablePath, headless: true, pipe: true, args: ['--no-sandbox']});
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}/__lyric_test__`);
  const result = await page.evaluate(async () => {
    const {prepareChineseLyrics, alignChineseLyrics, paddedLyricText} = await import('/src/scoreLyrics.ts');
    const check = (value, message) => { if (!value) throw new Error(message); };
    const source = `<score-partwise><part id="P1"><measure><note><duration>1</duration>
      <lyric number="1" default-x="50"><text font-size="18">马</text><extend type="start"/></lyric>
      <lyric number="2" default-x="50"><text>la</text><extend type="start"/></lyric></note>
      <note><duration>1</duration><lyric number="1"><extend type="stop"/></lyric></note>
      </measure></part></score-partwise>`;
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    check(prepareChineseLyrics(doc), 'Chinese verse not detected');
    check(!doc.querySelector('lyric[number="1"] extend'), 'Chinese extender retained');
    check(doc.querySelectorAll('lyric[number="1"]').length === 1, 'Empty extender lyric retained');
    check(!!doc.querySelector('lyric[number="2"] extend'), 'Latin extender removed');
    check(doc.querySelector('lyric[number="2"]').getAttribute('default-x') === '50', 'Unrelated verse moved');
    check(!doc.querySelector('lyric[number="1"]').hasAttribute('default-x'), 'Imported lyric offset retained');
    check([...doc.querySelectorAll('duration')].map(n => n.textContent).join() === '1,1', 'Durations changed');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="180" viewBox="0 0 600 180">${['马', '在', '叫，'].map((word, i) =>
      `<g class="note"><g class="notehead"><ellipse cx="${60 + i * 180}" cy="30" rx="6" ry="4"/></g>${[0, 1].map(verse =>
        `<g class="verse"><g class="syl"><text x="5" y="${85 + verse * 45}" font-size="24"><tspan>${paddedLyricText(verse ? '(的)' : word)}</tspan></text></g></g>`).join('')}</g>`).join('')}</svg>`;
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    await alignChineseLyrics(root);
    document.body.append(root);
    let centered = 0;
    for (const note of root.querySelectorAll('g.note')) {
      const head = note.querySelector('.notehead').getBoundingClientRect();
      for (const text of note.querySelectorAll('g.verse text')) {
        const box = text.getBoundingClientRect();
        check(Math.abs(box.x + box.width / 2 - head.x - head.width / 2) < .05, 'Lyric is off center');
        check(!text.textContent.includes('\u00a0'), 'Engraving padding leaked into output');
        centered++;
      }
    }
    root.remove();
    return {centeredLyrics: centered, chineseExtendersHidden: true, latinExtendersPreserved: true};
  });
  console.log('Lyric layout passed:', result);
} finally {
  await browser?.close(); await server.close();
}
