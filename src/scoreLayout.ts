import type {ScoreDirection, ScoreProject} from './types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const KEEP_UPRIGHT = 'g.note, g.rest, g.clef, g.keySig, g.meterSig, g.dynam, g.dir, g.tempo, g.text, g.ending, g.rehearsal, g.artic, g.ornam, g.fermata, g.accid, g.lyric';

function boundsCenterInRoot(element: SVGGraphicsElement, rootInverse: DOMMatrix) {
  const box = element.getBBox();
  const matrix = rootInverse.multiply(element.getScreenCTM()!);
  const corners = [
    new DOMPoint(box.x, box.y), new DOMPoint(box.x + box.width, box.y),
    new DOMPoint(box.x, box.y + box.height), new DOMPoint(box.x + box.width, box.y + box.height),
  ].map(point => point.matrixTransform(matrix));
  return (Math.min(...corners.map(point => point.x)) + Math.max(...corners.map(point => point.x))) / 2;
}

function parentSpaceX(element: SVGGraphicsElement, parent: SVGGraphicsElement, box: DOMRect) {
  const relative = parent.getScreenCTM()!.inverse().multiply(element.getScreenCTM()!);
  return new DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(relative).x;
}

function keepGlyphsUpright(system: SVGGElement) {
  const nodes = [...system.querySelectorAll<SVGGElement>(KEEP_UPRIGHT)];
  const candidates = nodes.filter(node => !node.parentElement?.closest(KEEP_UPRIGHT));
  for (const node of candidates) {
    const parent = node.parentElement;
    if (!(parent instanceof SVGGraphicsElement)) continue;
    const centerX = parentSpaceX(node, parent, node.getBBox());
    const wrapper = document.createElementNS(SVG_NS, 'g');
    wrapper.setAttribute('transform', `translate(${2 * centerX} 0) scale(-1 1)`);
    parent.insertBefore(wrapper, node);
    wrapper.appendChild(node);
  }
}

/** Derives a display-only project from its canonical left-to-right score. */
export function applyScoreDirection(project: ScoreProject, direction: ScoreDirection): ScoreProject {
  if (direction !== 'serpentine') return project;
  const xml = new DOMParser().parseFromString(project.svg, 'image/svg+xml');
  const root = xml.documentElement as unknown as SVGSVGElement;
  if (xml.querySelector('parsererror') || root.tagName.toLowerCase() !== 'svg') return project;

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1600px;pointer-events:none;visibility:hidden';
  host.append(root);
  document.body.append(host);
  try {
    const rootInverse = root.getScreenCTM()?.inverse();
    if (!rootInverse) return project;
    const systems = [...root.querySelectorAll<SVGGElement>('g.system')];
    const centers = systems.map(system => boundsCenterInRoot(system, rootInverse));

    systems.forEach((system, index) => {
      if (index % 2 === 0) return;
      keepGlyphsUpright(system);
      const box = system.getBBox();
      const centerX = box.x + box.width / 2;
      const original = system.getAttribute('transform');
      const mirror = `translate(${2 * centerX} 0) scale(-1 1)`;
      system.setAttribute('transform', original ? `${original} ${mirror}` : mirror);
    });

    const events = project.events.map(event => {
      const center = centers[event.system];
      return center === undefined || event.system % 2 === 0 ? event : {...event, x: 2 * center - event.x};
    });
    return {...project, svg: new XMLSerializer().serializeToString(root), events};
  } catch {
    return project;
  } finally {
    host.remove();
  }
}

/** Removes only SVG page fills so the original notation stays aligned over a translucent sheet. */
export function withoutScorePaper(project: ScoreProject): ScoreProject {
  const xml = new DOMParser().parseFromString(project.svg, 'image/svg+xml');
  const root = xml.documentElement;
  if (xml.querySelector('parsererror') || root.tagName.toLowerCase() !== 'svg') return project;
  root.querySelectorAll('rect').forEach(rect => {
    if (rect.parentElement?.tagName.toLowerCase() === 'svg') rect.remove();
  });
  return {...project, svg: new XMLSerializer().serializeToString(root)};
}

/** Joins engraved systems into one left-to-right score ribbon for the forest presentation. */
export function applyContinuousScore(project: ScoreProject): ScoreProject {
  const xml = new DOMParser().parseFromString(project.svg, 'image/svg+xml');
  const root = xml.documentElement as unknown as SVGSVGElement;
  if (xml.querySelector('parsererror') || root.tagName.toLowerCase() !== 'svg') return project;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1600px;pointer-events:none;visibility:hidden';
  host.append(root);
  document.body.append(host);
  try {
    const rootInverse = root.getScreenCTM()?.inverse();
    if (!rootInverse) return project;
    const systems = [...root.querySelectorAll<SVGGElement>('g.system')];
    if (systems.length < 2) return project;
    const bounds = systems.map(system => {
      const box = system.getBBox();
      const matrix = rootInverse.multiply(system.getScreenCTM()!);
      const points = [
        new DOMPoint(box.x, box.y), new DOMPoint(box.x + box.width, box.y),
        new DOMPoint(box.x, box.y + box.height), new DOMPoint(box.x + box.width, box.y + box.height),
      ].map(point => point.matrixTransform(matrix));
      return {
        left: Math.min(...points.map(point => point.x)), top: Math.min(...points.map(point => point.y)),
        width: Math.max(...points.map(point => point.x)) - Math.min(...points.map(point => point.x)),
        height: Math.max(...points.map(point => point.y)) - Math.min(...points.map(point => point.y)),
      };
    });
    const commonTop = Math.min(...bounds.map(box => box.top));
    const gap = 72;
    let cursor = 80;
    const offsets = bounds.map(box => {
      const offset = {x: cursor - box.left, y: commonTop - box.top};
      cursor += box.width + gap;
      return offset;
    });

    systems.forEach((system, index) => {
      const parent = system.parentElement;
      if (!(parent instanceof SVGGraphicsElement)) return;
      const parentInverse = parent.getScreenCTM()?.inverse();
      const rootMatrix = root.getScreenCTM();
      if (!parentInverse || !rootMatrix) return;
      const offset = offsets[index];
      const screenOrigin = new DOMPoint(0, 0).matrixTransform(rootMatrix);
      const screenTarget = new DOMPoint(offset.x, offset.y).matrixTransform(rootMatrix);
      const localOrigin = screenOrigin.matrixTransform(parentInverse);
      const localTarget = screenTarget.matrixTransform(parentInverse);
      const wrapper = document.createElementNS(SVG_NS, 'g');
      wrapper.setAttribute('transform', `translate(${localTarget.x - localOrigin.x} ${localTarget.y - localOrigin.y})`);
      parent.insertBefore(wrapper, system);
      wrapper.appendChild(system);
      for (let ancestor: Element | null = wrapper.parentElement; ancestor && ancestor !== root; ancestor = ancestor.parentElement) {
        if (ancestor.tagName.toLowerCase() === 'svg') ancestor.setAttribute('overflow', 'visible');
      }
    });

    const viewBox = root.getAttribute('viewBox')?.split(/[ ,]+/).map(Number);
    const y = viewBox?.[1] ?? 0;
    const height = viewBox?.[3] ?? project.height;
    const width = cursor + 20;
    root.setAttribute('viewBox', `0 ${y} ${width} ${height}`);
    root.setAttribute('width', String(width));
    root.querySelectorAll('svg > rect').forEach(rect => rect.remove());
    const events = project.events.map(event => {
      const offset = offsets[event.system];
      const box = bounds[event.system];
      if (!offset || !box) return event;
      return {...event, x: event.x + offset.x, y: event.y + offset.y};
    });
    return {...project, svg: new XMLSerializer().serializeToString(root), width, height, events};
  } catch {
    return project;
  } finally {
    host.remove();
  }
}
