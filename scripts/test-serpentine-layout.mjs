// Run with: CHROME_PATH=/path/to/chrome node scripts/test-serpentine-layout.mjs
// Uses the existing Vite and puppeteer-core dependencies. No screenshots or
// files are required. The browser must support real SVG geometry APIs.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import puppeteer from 'puppeteer-core';
import {createServer} from 'vite';

const executablePath = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find(path => path && existsSync(path));
if (!executablePath) throw new Error('Set CHROME_PATH to an installed Chrome or Chromium executable.');

const server = await createServer({configFile: false, server: {host: '127.0.0.1', port: 0}});
let browser;
try {
  await server.listen();
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== 'string');
  browser = await puppeteer.launch({executablePath, headless: true, args: ['--no-sandbox']});
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}/`);
  const result = await page.evaluate(async () => {
    const {applyScoreDirection} = await import('/src/scoreLayout.ts');
    // Four systems across two nested SVG pages; nonzero cropped origin;
    // structural elements intentionally share an endpoint on a sloped beam.
    const system = (i, y) => `<g class="system" transform="translate(12 ${y})">
      <path d="M20 0 H220 M20 10 H220 M20 20 H220 M20 30 H220 M20 40 H220" stroke="black"/>
      <g class="beam" id="beam-${i}">
        <polygon id="bar-${i}" points="66,0 166,12 166,16 66,4"/>
        <g class="note" id="a-${i}">
          <g class="notehead"><ellipse cx="60" cy="40" rx="6" ry="4"/></g>
          <g class="stem"><path id="stem-${i}" d="M66 40 L66 2" stroke="black"/>
            <path id="slash-${i}" d="M60 22 L72 15" stroke="black"/></g>
          <g class="accid" id="accid-${i}"><text x="42" y="40">♯</text></g>
        </g>
        <g class="chord">
          <g class="note" id="b-${i}"><g class="notehead"><ellipse cx="160" cy="50" rx="6" ry="4"/></g></g>
          <path id="chordstem-${i}" d="M166 50 L166 14" stroke="black"/>
        </g>
      </g>
      <path id="tie-${i}" d="M60 46 Q110 65 160 56" stroke="black" fill="none"/>
      <g class="clef" id="clef-${i}"><text x="25" y="20">G</text></g>
    </g>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 20 290 450" width="290" height="450">
      <svg x="10" y="20" width="280" height="210" viewBox="0 0 280 210">${system(0,20)}${system(1,120)}</svg>
      <svg x="10" y="235" width="280" height="210" viewBox="0 0 280 210">${system(2,20)}${system(3,120)}</svg>
    </svg>`;
    const mount = text => {
      const host = document.createElement('div');
      host.innerHTML = text; document.body.append(host);
      return host;
    };
    const point = (root, element, x, y) => new DOMPoint(x,y).matrixTransform(root.getScreenCTM().inverse().multiply(element.getScreenCTM()));
    const near = (a,b) => Math.abs(a-b) < 0.001;
    const check = (condition,message) => {if (!condition) throw new Error(message);};
    const before = mount(svg);
    const original = before.querySelector('svg');
    const events = [];
    for(let i=0;i<4;i++)for(const prefix of ['a','b']){
      const scoreId = `${prefix}-${i}`;
      const head = original.querySelector(`#${scoreId} .notehead`);
      const box = head.getBBox();
      const p = point(original,head,box.x+box.width/2,box.y+box.height/2);
      events.push({scoreId,eventId:scoreId,x:p.x-10,y:p.y-20,system:i,time:i+(prefix==='b'?.5:0),duration:.5,pitch:64,velocity:80,staff:1,kind:'attack'});
    }
    const project = {svg,events,width:290,height:450};
    check(applyScoreDirection(project,'standard')===project,'standard layout mutated');
    const mirrored = applyScoreDirection(project,'serpentine');
    check(mirrored!==project,'layout unexpectedly fell back');
    const after = mount(mirrored.svg);
    const root = after.querySelector('svg');
    const originalSystems = original.querySelectorAll('.system');
    const newSystems = root.querySelectorAll('.system');
    for(let i=0;i<4;i++){
      const reverse=i%2===1;
      const a=mirrored.events.find(event=>event.scoreId===`a-${i}`);
      const b=mirrored.events.find(event=>event.scoreId===`b-${i}`);
      check(reverse ? a.x>b.x : a.x<b.x,`system ${i} direction incorrect`);
      const oldTransform=originalSystems[i].getAttribute('transform');
      check(reverse ? newSystems[i].getAttribute('transform')!==oldTransform : newSystems[i].getAttribute('transform')===oldTransform,'wrong system transformed');
      for(const event of [a,b]){
        const head=root.querySelector(`#${event.scoreId} .notehead`);
        const box=head.getBBox(),p=point(root,head,box.x+box.width/2,box.y+box.height/2);
        check(near(event.x,p.x-10)&&near(event.y,p.y-20),'landing not centered on cropped notehead');
        const matrix=root.getScreenCTM().inverse().multiply(head.getScreenCTM());
        check(matrix.a>0,'notehead glyph reversed');
        check(event.time===events.find(n=>n.scoreId===event.scoreId).time,'audio timing changed');
      }
      const stem=root.querySelector(`#stem-${i}`), bar=root.querySelector(`#bar-${i}`);
      const p=point(root,stem,66,2), q=point(root,bar,66,2);
      check(near(p.x,q.x)&&near(p.y,q.y),'beam disconnected from stem');
      const chordstem=root.querySelector(`#chordstem-${i}`);
      const c=point(root,chordstem,166,14),d=point(root,bar,166,14);
      check(near(c.x,d.x)&&near(c.y,d.y),'beam disconnected from chord stem');
      for(const id of ['slash','tie']){
        const node=root.querySelector(`#${id}-${i}`);
        const matrix=root.getScreenCTM().inverse().multiply(node.getScreenCTM());
        check(reverse ? matrix.a<0 : matrix.a>0,`${id} geometry was counter-reflected`);
      }
      for(const id of ['accid','clef']){
        const node=root.querySelector(`#${id}-${i}`);
        const matrix=root.getScreenCTM().inverse().multiply(node.getScreenCTM());
        check(matrix.a>0,`${id} mirrored`);
      }
    }
    before.remove();after.remove();
    return {systems:4, reverseSystems:2, checkedLandings:8};
  });
  console.log('Serpentine geometry passed:', result);
} finally {
  await browser?.close();
  await server.close();
}

