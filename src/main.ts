import './assets/fonts/fonts.css';
import './ui/style.css';
import './ui/menus.css';
import { App } from './game/app.ts';

const q = new URLSearchParams(location.search), view = document.querySelector<HTMLCanvasElement>('#view')!, boot = document.querySelector<HTMLElement>('#boot')!;
/** Start the game, or say why it can't. */
const open = (): App | null => {
  try {
    return new App(view, document.querySelector('#ui')!);
  } catch (e) {
    console.error(e);
    for (const t of ['Lantern Vigil needs WebGL 2, and this browser does not offer it. A current Chrome, Edge, Firefox or Safari will do; also check that hardware acceleration is on.', '《守岁》需要 WebGL 2，而这个浏览器没有提供。请换用新版的 Chrome、Edge、Firefox 或 Safari，并确认已开启硬件加速。']) {
      const p = document.createElement('p');
      p.textContent = t;
      boot.append(p);
    }
    return null;
  }
};
if (import.meta.env.DEV && ['paint', 'gallery', 'battle', 'pics'].some((k) => q.get(k))) boot.remove();
if (import.meta.env.DEV && q.get('paint')) (await import('./dev/paint.ts')).paint(q);
else if (import.meta.env.DEV && (q.get('gallery') || q.get('battle') || q.get('pics'))) {
  const [{ Stage }, { gallery }, { battle }, { pics }] = await Promise.all([import('./render/stage.ts'), import('./dev/gallery.ts'), import('./dev/battle.ts'), import('./dev/pics.ts')]);
  const stage = new Stage(view, 'high');
  if (q.get('gallery')) void gallery(stage, q);
  else if (q.get('pics')) pics(stage);
  else battle(stage, q);
} else {
  const app = open();
  if (app) {
    boot.classList.add('gone');
    setTimeout(() => boot.remove(), 600);
  }
  if (app && import.meta.env.DEV) {
    const { Bot, STYLES } = await import('./sim/bot.ts'), { LEVELS } = await import('./data/levels/index.ts');
    // `auto()` lets a bot play the running battle, `skip(s)` runs it without waiting.
    Object.assign(window, { app, LEVELS, auto: (style: keyof typeof STYLES = 'sharp') => (app.night!.bot = new Bot(app.night!.sim, STYLES[style], 1)), skip: (s: number) => {
      for (let i = 0; i < s * 60 && !app.night!.s.over; i++) app.night!.tick(1 / 60);
    } });
  }
  void app?.start();
  // Keeps the game on the device, so it also opens without a network.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window) void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}
