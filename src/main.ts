import './assets/fonts/fonts.css';
import './ui/style.css';
import './ui/menus.css';
import { App } from './game/app.ts';

const q = new URLSearchParams(location.search), view = document.querySelector<HTMLCanvasElement>('#view')!;
if (import.meta.env.DEV && q.get('paint')) (await import('./dev/paint.ts')).paint(q);
else if (import.meta.env.DEV && (q.get('gallery') || q.get('battle') || q.get('pics'))) {
  const [{ Stage }, { gallery }, { battle }, { pics }] = await Promise.all([import('./render/stage.ts'), import('./dev/gallery.ts'), import('./dev/battle.ts'), import('./dev/pics.ts')]);
  const stage = new Stage(view, 'high');
  if (q.get('gallery')) void gallery(stage, q);
  else if (q.get('pics')) pics(stage);
  else battle(stage, q);
} else {
  const app = new App(view, document.querySelector('#ui')!);
  if (import.meta.env.DEV) {
    const { Bot, STYLES } = await import('./sim/bot.ts'), { LEVELS } = await import('./data/levels/index.ts');
    // `auto()` lets a bot play the running battle, `skip(s)` runs it without waiting.
    Object.assign(window, { app, LEVELS, auto: (style: keyof typeof STYLES = 'sharp') => (app.night!.bot = new Bot(app.night!.sim, STYLES[style], 1)), skip: (s: number) => {
      for (let i = 0; i < s * 60 && !app.night!.s.over; i++) app.night!.tick(1 / 60);
    } });
  }
  void app.start();
}
