import type { SongId } from '../audio/score.ts';
import { Sound } from '../audio/sound.ts';
import { setLang, tr, tx } from '../core/i18n.ts';
import { damp } from '../core/math.ts';
import { ENEMIES } from '../data/enemies.ts';
import { dailyOf, today } from '../data/daily.ts';
import { HERO_IDS, HEROES, POWER_IDS, POWERS } from '../data/heroes.ts';
import { levelById, LEVELS } from '../data/levels/index.ts';
import { BRANCHES, type Mods } from '../data/perks.ts';
import { TOWERS } from '../data/towers.ts';
import type { EnemyId, HeroId, LevelDef, PowerId, TowerId } from '../data/types.ts';
import { Portraits } from '../render/portraits.ts';
import { doorstep, vista } from '../render/shots.ts';
import { type Quality, Stage } from '../render/stage.ts';
import { Sim } from '../sim/sim.ts';
import type { Mode, State } from '../sim/types.ts';
import { flag, h } from '../ui/dom.ts';
import { Hud, type HudHost, type Tick } from '../ui/hud.ts';
import { paintFrames } from '../ui/icons.ts';
import { type MenuHost, Menus } from '../ui/menus.ts';
import { type InputHost, listen } from './input.ts';
import { Keeper, type Outcome } from './keeper.ts';
import { Night } from './night.ts';
import { Store } from './save.ts';

interface Start {
  level: LevelDef;
  mode: Mode;
  state?: State;
  /** Come in over the hills instead of starting at once. */
  film?: boolean;
}
const still = matchMedia('(prefers-reduced-motion: reduce)'), shape = (): number => innerWidth / innerHeight;

/** Name of the graphics chip, as far as the browser tells. */
const chip = (): string => {
  const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl ? String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
};
/** Picture quality for this device. `weak` is how often it was too slow for the first guess. */
const guess = (weak: number): Quality => {
  const name = chip(), mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  let n = matchMedia('(pointer: coarse)').matches ? 1 : 2;
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) n = 0;
  else if (/intel(?!.*\barc\b)|radeon\(tm\) graphics|adreno \(tm\) [1-5]\d\d|mali-(t|4|g[357][12]\b)|powervr/i.test(name)) n--;
  if (!/apple/i.test(name) && (mem <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4)) n--;
  return (['low', 'medium', 'high'] as const)[Math.max(0, n - weak)]!;
};

/** The whole game: one running picture, the panels over it, and what happens between the nights. */
export class App implements HudHost, InputHost, MenuHost {
  readonly ui: HTMLElement;
  readonly store = new Store();
  readonly keeper = new Keeper(this.store);
  readonly quality: Quality;
  readonly stage: Stage;
  readonly pics: Portraits;
  readonly menus: Menus;
  readonly sound = new Sound();
  night: Night | null = null;
  hud: Hud | null = null;
  private doors: HTMLElement;
  private last = 0;
  private gray = 0;
  private crow = -1;
  private saveT = 0;
  private day = '';
  private busy = false;
  private place: 'title' | 'map' | 'night' = 'title';
  /** Something is shown that takes no orders. Calling this moves on. */
  private film: (() => void) | null = null;
  private flown = new Set<string>();
  /** What starts when the doors open. */
  private curtain: (() => void) | null = null;

  constructor(view: HTMLCanvasElement, ui: HTMLElement) {
    this.ui = ui;
    const s = this.store.d.settings;
    if (!s.langSet) s.lang = /^zh/i.test(navigator.language) ? 'zh' : 'en';
    setLang(s.lang);
    document.documentElement.lang = s.lang === 'zh' ? 'zh-Hans' : 'en';
    this.quality = s.quality === 'auto' ? guess(s.weak) : s.quality;
    paintFrames();
    this.stage = new Stage(view, this.quality);
    this.stage.speed.weak = () => this.easier();
    this.pics = new Portraits(this.stage.renderer);
    this.menus = new Menus(this);
    this.keeper.onFeat = (f) => {
      this.menus.stamp(f);
      this.sound.hit('seal2', 0.45, { gap: 0.4 });
    };
    this.doors = h('div', { class: 'doors', 'aria-hidden': 'true' }, h('div', { class: 'leaf l' }, h('i', null, h('b', null, '福'))), h('div', { class: 'leaf r' }, h('i', null, h('b', null, '福'))));
    ui.append(this.menus.root, this.doors);
    listen(view, this);
    addEventListener('resize', () => this.resize());
    // The graphics chip was taken away: keep the battle, and go on from there when it is back.
    let shaky = false;
    view.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      // So soon after the start, with someone looking: the picture is too much for this chip.
      shaky = !document.hidden && performance.now() < 30_000;
      if (shaky) this.easier();
      this.away();
    });
    view.addEventListener('webglcontextrestored', () => {
      if (this.hud && !shaky) this.store.leave('back');
      location.reload();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.away();
      this.sound.sleep(document.hidden);
    });
    // Any press anywhere may be the first one.
    for (const k of ['pointerup', 'click', 'keydown', 'touchend']) document.addEventListener(k, () => this.sound.wake(), { capture: true, passive: true });
    addEventListener('pagehide', () => this.away());
    const hurry = (): void => {
      if (!this.busy && !this.menus.open) this.film?.();
    };
    document.addEventListener('pointerdown', hurry, { capture: true, passive: true });
    document.addEventListener('keydown', (e) => {
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) hurry();
    }, { capture: true, passive: true });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.stage.rig.tilt = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
    }, { passive: true });
    this.tune();
    this.resize();
  }

  resize(): void {
    this.stage.resize(innerWidth, innerHeight);
    this.night?.resize();
    if (this.place === 'title' && this.night) this.stage.rig.stay(vista(shape()));
  }

  // Unlocks -----------------------------------------------------------------

  get reached(): number {
    return this.store.reached(LEVELS);
  }
  heroes(): HeroId[] {
    return HERO_IDS.filter((k) => HEROES[k].unlock <= this.reached);
  }
  powers(): PowerId[] {
    return POWER_IDS.filter((k) => POWERS[k].unlock <= this.reached);
  }
  perks(m: Mods): void {
    BRANCHES.forEach((b, i) => {
      for (let k = 0; k < (this.store.d.perks[i] ?? 0); k++) b.perks[k]!.apply(m);
    });
  }

  // Battles -----------------------------------------------------------------

  private begin(o: Start): void {
    this.drop();
    const { level } = o, daily = o.mode === 'daily' ? dailyOf(this.day, LEVELS.length) : null;
    const sim = new Sim(level, o.state ?? {
      mode: o.mode, diff: o.mode === 'vigil' ? this.store.d.diff : 'normal',
      ...(daily ? { hero: daily.hero, powers: [...POWER_IDS], mods: daily.mods, seed: daily.seed }
        : { hero: this.heroes().includes(this.store.d.hero) ? this.store.d.hero : 'mei', powers: this.powers(), mods: (m: Mods) => this.perks(m) }),
    });
    if (o.state) sim.save();
    const n = new Night(this.stage, level, sim, this.quality);
    this.night = n;
    this.hud = new Hud(n, this);
    this.ui.prepend(this.hud.root);
    n.listeners.push(this.hud, this.keeper, this.sound);
    n.onOver = () => this.over();
    n.last = o.mode === 'vigil' && level === LEVELS.at(-1);
    this.place = 'night';
    const rig = this.stage.rig;
    rig.idle = 0;
    rig.reset();
    rig.snap();
    rig.release(0);
    this.gray = 0;
    this.crow = -1;
    if (o.state) n.paused = true;
    else if (o.film && !still.matches) this.arrive(n);
  }
  /** Over the hills and down to the village, with the name of the night in the sky. */
  private arrive(n: Night): void {
    const hud = this.hud!, rig = this.stage.rig, mode = n.s.mode, i = n.level.num;
    const top = mode === 'daily' ? tr('Daily Vigil', '每日守夜') : mode === 'trial' ? tr('Ember Trial', '余烬试炼') : mode === 'endless' ? tr('Endless Night', '无尽长夜') : tr(`Night ${i}`, `第${'一二三四五六七八九十'[Math.min(i, 10) - 1]!}${i > 10 ? '一二'[i - 11]! : ''}夜`);
    const card = h('div', { class: 'nightcard' }, h('span', null, top), h('b', null, tx(n.level.name)));
    hud.root.classList.add('gone');
    rig.stay(vista(shape()));
    this.film = () => undefined;
    this.curtain = () => {
      this.ui.append(card);
      // Shorter for a place the player has flown over before.
      const known = this.flown.has(n.level.id), wait = known ? 0.7 : 1.6;
      this.flown.add(n.level.id);
      const fade = (): void => flag(card, 'off', true), id = setTimeout(fade, wait * 1000 + 500);
      rig.fly(rig.battle(), known ? 1.9 : 2.6, vista(shape()), false, () => {
        this.film = null;
        hud.root.classList.remove('gone');
        setTimeout(() => card.remove(), 900);
      }, wait);
      this.film = () => {
        clearTimeout(id);
        fade();
        rig.skip();
      };
    };
  }
  /** A battle nobody plays, behind the title: a village that has everything, and a night that never ends. */
  private show(level: LevelDef): void {
    this.drop();
    const hero = this.store.d.hero, sim = new Sim(level, { mode: 'endless', hero: this.heroes().includes(hero) ? hero : 'mei', powers: [], cap: 4, seed: 7, mods: (m) => {
      m.startLit = 1;
      // Enough of them live long enough to be seen.
      m.enemyHp *= 3.4;
    } });
    sim.keep = false;
    sim.s.gold = sim.s.lives = sim.s.maxLives = 1e6;
    const kinds: TowerId[] = ['lantern', 'archer', 'shrine', 'cracker', 'guard'];
    level.plots.forEach((_, plot) => {
      const k = kinds[(plot * 2) % 5]!;
      if (plot % 6 === 4 || !sim.apply({ c: 'build', plot, k })) return;
      const { id } = sim.s.towers.at(-1)!;
      for (let i = 0; i < 1 + (plot % 3); i++) sim.apply({ c: 'up', id });
      if (plot % 3 === 2) sim.apply({ c: 'master', id, m: TOWERS[k].masteries[plot % 2]! });
    });
    for (let i = 0; i < 70 * 30; i++) {
      if (i % 330 === 0) sim.apply({ c: 'call' });
      sim.step();
    }
    sim.ev.length = 0;
    const n = new Night(this.stage, level, sim, this.quality);
    this.night = n;
    n.view.plain = true;
    n.view.wishes = 54;
    const rig = this.stage.rig;
    rig.reset();
    rig.snap();
    rig.stay(vista(shape()));
    rig.idle = 1;
    this.gray = 0;
    this.crow = -1;
  }
  /** Take the current battle off the screen. */
  private drop(): void {
    this.film = this.curtain = null;
    this.ui.querySelectorAll('.nightcard, .skip').forEach((e) => e.remove());
    this.hud?.dispose();
    this.night?.dispose();
    this.hud = null;
    this.night = null;
  }
  private over(): void {
    const n = this.night;
    if (!n || !this.hud) return;
    this.store.d.resume = null;
    this.hud.root.classList.add('gone');
    const o = this.keeper.close(n, this.day), tell = (): void => this.tell(n, o);
    if (n.s.over === 'lost') setTimeout(() => {
      if (this.night === n) tell();
    }, 1500);
    else if (n.last) this.fireworks(n, () => this.sunrise(n, tell));
    else this.sunrise(n, tell);
  }
  /** Let the player look for a while. A press moves on, but not the last hasty one of the battle. */
  private watch(n: Night, ms: number, then: () => void): void {
    const t0 = performance.now();
    const go = (): void => {
      clearTimeout(id);
      if (this.night !== n) return;
      this.film = null;
      then();
    }, id = setTimeout(go, ms);
    this.film = () => {
      if (performance.now() - t0 > 900) go();
    };
  }
  /** Sunrise, the rooster, firecrackers, and a slow look at the door that held. */
  private sunrise(n: Night, then: () => void): void {
    this.crow = 0;
    n.hold = null;
    if (n.last) this.sound.crow(0.5);
    this.stage.rig.fly(doorstep(n.sim.paths[0]!, n.world.perch, shape()), 3.4, undefined, true);
    setTimeout(() => {
      if (this.night !== n) return;
      n.view.cheer();
      this.sound.crackers();
    }, 1700);
    this.watch(n, 5200, then);
  }
  /** The story is over: a sky full of fireworks, some of which can write. */
  private fireworks(n: Night, then: () => void): void {
    const skip = h('button', { class: 'btn plain skip', type: 'button' }, tr('Skip', '跳过'));
    n.hold = n.s.sun > 0 ? 4.9 : 4.15;
    this.stage.rig.fly(vista(shape()), 3.4, undefined, true);
    setTimeout(() => {
      if (this.night !== n || n.hold === null) return;
      n.view.celebrate((k, x) => this.sound.firework(k, x));
      this.ui.append(skip);
    }, 1700);
    this.watch(n, 18500, () => {
      skip.remove();
      if (n.view.party) n.view.party.over = true;
      then();
    });
  }
  private tell(n: Night, o: Outcome): void {
    const i = LEVELS.indexOf(n.level), next = n.s.mode === 'vigil' && o.won ? (LEVELS[i + 1] ?? null) : null;
    this.menus.results(n, o, {
      next,
      again: () => void this.through(() => this.begin({ level: n.level, mode: n.s.mode })),
      map: () => this.toMap(next?.id ?? n.level.id, o.opened),
      go: (l) => {
        this.toMap(l.id, o.opened);
        setTimeout(() => this.menus.level(l), 1900);
      },
      rewind: (k) => {
        n.back(k);
        this.hud?.reset();
        this.hud?.root.classList.remove('gone');
        this.store.d.totals.rewinds++;
        this.keeper.mark('rewind', this.store.d.totals.rewinds);
        n.paused = true;
      },
    });
  }

  /** This device can't keep up, so "Auto" begins one step lower from the next visit on. */
  private easier(): void {
    const s = this.store.d.settings;
    if (s.quality !== 'auto' || this.quality === 'low') return;
    s.weak++;
    this.store.save();
  }
  /** The tab or the app went to the background. */
  private away(): void {
    this.keep();
    this.store.now();
    if (this.store.d.settings.autoPause && this.night && this.hud && !this.night.s.over) this.night.paused = true;
  }
  /** Remember the running battle. */
  private keep(): void {
    const n = this.night;
    if (!n || !this.hud || n.s.over || n.s.wave === 0) return;
    this.store.d.resume = { mode: n.s.mode, level: n.level.id, state: JSON.parse(JSON.stringify(n.s)) as State, at: Date.now(), day: this.day };
  }

  // MenuHost ----------------------------------------------------------------

  go(level: LevelDef, mode: Mode): void {
    void this.through(() => {
      this.menus.clear();
      this.day = today();
      this.begin({ level, mode, film: true });
    });
  }
  resume(): void {
    if (this.store.d.resume) void this.through(() => this.reenter());
  }
  /** Back into the night that was kept. */
  private reenter(): void {
    const r = this.store.d.resume!;
    this.menus.clear();
    this.day = r.day ?? today();
    this.begin({ level: levelById(r.level), mode: r.mode, state: JSON.parse(JSON.stringify(r.state)) as State });
    // One picture right away shows whether the game still knows everything in it.
    this.frame(1 / 60);
  }
  /** A night that can't be opened, for example one kept by an older version, must not leave anyone behind closed doors. */
  private safely(f: () => void): void {
    try {
      f();
    } catch (e) {
      console.error(e);
      this.store.d.resume = null;
      this.store.save();
      this.home();
    }
  }
  toMap(focus?: string, fresh = false): void {
    void this.through(() => {
      this.drop();
      this.place = 'map';
      this.menus.map(focus, fresh);
    });
  }
  toTitle(): void {
    void this.through(() => this.home());
  }
  private home(): void {
    const i = Math.min(LEVELS.length, this.reached + 1) - 1;
    this.place = 'title';
    this.show(LEVELS[Math.max(0, i - 1)]!);
    this.menus.title();
  }
  tune(redraw = false): void {
    const s = this.store.d.settings;
    this.stage.rig.shakeScale = s.shake ? 1 : 0;
    this.sound.volume(s.music, s.sound);
    if (!redraw) return;
    // The language changed: draw the current place again.
    if (this.place === 'title') this.menus.title();
    else if (this.place === 'map') this.menus.map();
    else if (this.night && this.hud) {
      const n = this.night;
      n.listeners.splice(n.listeners.indexOf(this.hud), 1);
      this.hud.dispose();
      this.hud = new Hud(n, this);
      n.listeners.unshift(this.hud);
      this.ui.prepend(this.hud.root);
    }
  }

  // HudHost and InputHost ---------------------------------------------------

  play(): { night: Night; hud: Hud } | null {
    return this.night && this.hud && !this.night.s.over && !this.menus.open && !this.busy && !this.film ? { night: this.night, hud: this.hud } : null;
  }
  wake(): void {
    this.sound.wake();
  }
  tick(k: Tick): void {
    this.sound.tick(k);
  }
  /** Escape, or the menu button. */
  menu(): void {
    if (this.busy || this.film || this.menus.back()) return;
    const n = this.night;
    if (!n || !this.hud) {
      if (this.place === 'map') this.toTitle();
      return;
    }
    if (n.s.over) return;
    const was = n.paused;
    n.paused = true;
    this.menus.pause({
      resume: () => {
        n.paused = was;
      },
      restart: () => {
        this.store.d.resume = null;
        void this.through(() => this.begin({ level: n.level, mode: n.s.mode }));
      },
      leave: () => {
        this.keep();
        this.store.now();
        this.toMap(n.level.id);
      },
      quit: () => n.sim.finish('lost'),
    });
  }
  book(k: EnemyId): void {
    const n = this.night;
    if (n) n.paused = true;
    this.menus.codex(k);
  }

  /** Two red doors close, `then` runs behind them, and they open again. */
  private async through(then: () => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    flag(this.doors, 'open', false);
    await new Promise((r) => setTimeout(r, 640));
    this.safely(then);
    // Let the first frames build their shaders before anyone sees them.
    for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 160));
    flag(this.doors, 'open', true);
    this.busy = false;
    this.curtain?.();
    this.curtain = null;
  }

  // Each frame --------------------------------------------------------------

  run(): void {
    const loop = (now: number): void => {
      requestAnimationFrame(loop);
      const real = (now - this.last) / 1000, dt = Math.min(0.1, Math.max(0.001, real));
      this.last = now;
      this.frame(dt, real);
    };
    this.last = performance.now();
    requestAnimationFrame(loop);
  }
  frame(dt: number, real = dt): void {
    const n = this.night;
    if (n) {
      this.stage.pace(real);
      if (this.crow >= 0) n.view.crow = this.crow = Math.min(1, this.crow + dt / 4);
      n.tick(dt);
      this.hud?.update(dt);
      const want = n.s.over === 'lost' ? 0.85 : n.paused ? 0.28 : 0;
      this.gray = damp(this.gray, want, 6, dt);
      this.stage.post.grade.uGray.value = this.gray;
      this.stage.render(dt);
      if (this.hud && !n.paused && !n.s.over) {
        this.saveT += dt;
        if (this.saveT > 6) {
          this.saveT = 0;
          this.keep();
          this.store.save();
        }
      }
    }
    this.menus.tick(dt);
    this.score();
    if (this.pics.busy) this.pics.work(n ? 1 : 3);
  }

  /** Pick the music for this moment. */
  private score(): void {
    const n = this.night, snd = this.sound;
    if (this.place !== 'night' || !n) snd.mood('village', this.place === 'map' ? 0.5 : 1, 1, this.place === 'title' && n ? n.level.biome : null);
    else {
      const s = n.s, song = (['village', 'river', 'desert', 'snow'] as SongId[])[n.level.region]!, boss = s.enemies.find((e) => ENEMIES[e.k].boss && !e.made), duck = n.paused && !s.over ? 0.45 : 1;
      if (n.hold !== null) snd.mood('village', 3, 1, n.level.biome);
      else if (s.over) snd.mood(s.over === 'won' ? 'dawn' : 'lost', 1.4, 1, n.level.biome);
      else if (boss) snd.mood('boss', 1.2 + 1.6 * (1 - boss.hp / boss.max), duck, n.level.biome);
      else snd.mood(song, s.wave === 0 ? 0.5 : [1, 1, 1.3, 1.7, 2, 2.2][s.watch]! + (s.enemies.length > 16 ? 0.5 : 0), duck, n.level.biome);
    }
    snd.frame();
  }

  async start(): Promise<void> {
    // The first picture waits for the fonts, but not for ever. Late ones are painted in when they come.
    let late = false;
    const fonts = Promise.all(['Vigil Display', 'Vigil Text', 'Vigil Brush'].map((f) => document.fonts.load(`20px "${f}"`, 'Aa守'))).then(() => {
      if (late) this.night?.view.fx.redraw();
    }).catch(() => undefined);
    await Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]);
    late = true;
    const q = import.meta.env.DEV ? new URLSearchParams(location.search) : null, id = q?.get('play');
    if (id) {
      this.day = today();
      this.begin({ level: levelById(id), mode: (q!.get('mode') as Mode) ?? 'vigil' });
    } else if (q?.get('map')) {
      this.place = 'map';
      this.menus.map();
    } else if (this.store.find() === 'back' && this.store.d.resume) this.safely(() => this.reenter());
    else this.home();
    this.run();
    setTimeout(() => flag(this.doors, 'open', true), 350);
  }
}
