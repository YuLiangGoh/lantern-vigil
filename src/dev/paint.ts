import { paintScroll } from '../ui/scroll.ts';

/** ?paint=1: the campaign scroll on its own. */
export const paint = (q: URLSearchParams): void => {
  const t = performance.now(), s = paintScroll(1);
  console.log(`painted in ${Math.round(performance.now() - t)} ms`);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#000;z-index:99';
  const wide = q.get('fit') ? '100vw' : `${2640}px`;
  for (const c of [s.back, s.mid, s.front]) {
    c.style.cssText = `position:absolute;left:0;top:0;width:${wide};height:auto`;
    box.append(c);
  }
  document.body.append(box);
  box.scrollLeft = Number(q.get('x') ?? 0);
};
