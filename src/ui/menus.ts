import { setLang, tr, tx } from '../core/i18n.ts';
import { clamp, damp } from '../core/math.ts';
import { dailyOf, today } from '../data/daily.ts';
import { ENEMIES, ENEMY_IDS } from '../data/enemies.ts';
import { type Feat, FEATS } from '../data/feats.ts';
import { HERO_IDS, HEROES, POWERS } from '../data/heroes.ts';
import { levelById, LEVELS } from '../data/levels/index.ts';
import { BRANCHES, type Difficulty, DIFFICULTY } from '../data/perks.ts';
import { REGIONS } from '../data/regions.ts';
import { MASTERIES, TOWER_IDS, TOWERS } from '../data/towers.ts';
import type { EnemyId, HeroId, LevelDef, PowerId, TowerId } from '../data/types.ts';
import type { Outcome } from '../game/keeper.ts';
import type { Night } from '../game/night.ts';
import type { Store } from '../game/save.ts';
import type { PicKey, Portraits } from '../render/portraits.ts';
import type { Mode } from '../sim/types.ts';
import { visitors } from '../sim/waves.ts';
import { flag, h, kick, put, say } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { BRANCH_MARKS, clockText, foeRows, num, PERK_MARKS, POWER_PICS, SKILL_MARKS, skillText, towerName, ULT_MARKS } from './info.ts';
import { PAPER, paintScroll, roadThrough } from './scroll.ts';
import type { Tick } from './hud.ts';

export interface MenuHost {
  readonly store: Store;
  readonly pics: Portraits;
  readonly reached: number;
  readonly night: Night | null;
  heroes(): HeroId[];
  tick(k: Tick): void;
  /** Walk through the doors into a battle. */
  go(level: LevelDef, mode: Mode): void;
  resume(): void;
  toMap(focus?: string): void;
  toTitle(): void;
  /** Settings changed: sound, language, picture. */
  tune(redraw?: boolean): void;
}

const btn = (label: string, f: () => void, cls = '', id?: IconId): HTMLButtonElement => h('button', { class: `btn ${cls}`, type: 'button', on: { click: f } }, id ? icon(id) : null, h('span', null, label));
const round = (id: IconId, label: string, f: () => void, cls = ''): HTMLButtonElement => h('button', { class: `rb ${cls}`, type: 'button', 'aria-label': label, title: label, on: { click: f } }, icon(id));
const lamps = (n: number, of = 3): HTMLElement => h('span', { class: 'lamps', 'aria-label': `${n}/${of}` }, Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' }, icon('lamp'))));
const bigger = (k: HeroId): PicKey => `hero:${k}`;

/** Everything that is not the battle itself. */
export class Menus {
  private host: MenuHost;
  /** The screen on show: title or map. */
  private screen: HTMLElement | null = null;
  private sheets: { el: HTMLElement; close: () => void; redo: () => void }[] = [];
  readonly root = h('div', { class: 'menus' });
  private frame: ((dt: number) => void) | null = null;
  private art: ReturnType<typeof paintScroll> | null = null;

  constructor(host: MenuHost) {
    this.host = host;
  }

  get open(): boolean {
    return this.sheets.length > 0;
  }
  /** Close the top sheet. False if there was none. */
  back(): boolean {
    const s = this.sheets.at(-1);
    if (!s) return false;
    s.close();
    return true;
  }
  tick(dt: number): void {
    this.frame?.(dt);
  }
  clear(): void {
    while (this.sheets.length) this.sheets.pop()!.el.remove();
    this.screen?.remove();
    this.screen = null;
    this.frame = null;
  }
  private show(el: HTMLElement): void {
    this.clear();
    this.screen = el;
    this.root.append(el);
  }

  /** A panel over everything else. */
  private sheet(title: string | (() => string), cls: string, body: (el: HTMLElement, close: () => void) => void, onClose?: () => void, closable = true): () => void {
    const box = h('div', { class: 'body' }), name = (): string => (typeof title === 'string' ? title : title()), head = h('h2', null, name());
    const before = document.activeElement as HTMLElement | null;
    const close = (): void => {
      const i = this.sheets.findIndex((s) => s.el === el);
      if (i < 0) return;
      this.sheets.splice(i, 1);
      el.classList.add('out');
      setTimeout(() => el.remove(), 180);
      this.host.tick('close');
      before?.focus?.({ preventScroll: true });
      onClose?.();
    };
    const el = h('div', { class: `sheet-wrap ${cls}`, on: { click: (e: MouseEvent) => {
      if (e.target === el && closable) close();
    } } }, h('section', { class: 'sheet frame-dark', role: 'dialog', 'aria-modal': 'true', 'aria-label': name(), tabindex: '-1' },
      h('header', null, head, closable ? round('close', tr('Close', '关闭'), close, 'small') : null), box));
    body(box, close);
    this.sheets.push({ el, close: closable ? close : () => {}, redo: () => {
      say(head, name());
      body(box, close);
    } });
    this.root.append(el);
    (el.firstElementChild as HTMLElement).focus({ preventScroll: true });
    this.host.tick('open');
    return close;
  }

  // Title -------------------------------------------------------------------

  title(): void {
    const { host } = this, d = host.store.d, zh = d.settings.lang === 'zh', first = host.reached === 0, r = d.resume;
    const go = h('nav', { class: 'go' },
      r ? h('button', { class: 'btn big jade', type: 'button', on: { click: () => host.resume() } }, h('span', null, tr('Back to the battle', '回到战场')), h('small', null, `${tx(levelById(r.level).name)} · ${tr(`wave ${r.state.wave}`, `第 ${r.state.wave} 波`)}`)) : null,
      btn(first ? tr('Light the first lantern', '点亮第一盏灯') : tr('Keep the vigil', '继续守岁'), () => host.toMap(), 'big'),
      h('div', { class: 'row2' }, btn(tr('Daily Vigil', '每日守夜'), () => this.daily(), 'plain', 'cal'), btn(tr('Settings', '设置'), () => this.settings(), 'plain', 'gear')));
    const el = h('div', { class: 'screen title' },
      h('div', { class: `logo${zh ? ' zh' : ''}` },
        h('div', { class: 'name' }, zh ? h('h1', null, '守岁') : h('h1', null, 'Lantern', h('br'), 'Vigil'), h('i', { class: 'strip' }, h('b', null, zh ? '灯火通明' : '守岁'))),
        h('p', null, tr('Keep the lights on until the rooster crows.', '守住灯火，直到鸡鸣。'))),
      go,
      h('div', { class: 'corner' },
        h('button', { class: 'btn plain lang', type: 'button', on: { click: () => {
          this.lang(zh ? 'en' : 'zh');
        } } }, h('span', { lang: zh ? 'en' : 'zh-Hans' }, zh ? 'English' : '中文')),
        document.fullscreenEnabled ? round('full', tr('Full screen', '全屏'), () => this.fullscreen()) : null,
        round('info', tr('About', '关于'), () => this.about())));
    this.show(el);
  }
  private fullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
  private lang(l: 'en' | 'zh'): void {
    const s = this.host.store.d.settings;
    s.lang = l;
    s.langSet = true;
    setLang(l);
    document.documentElement.lang = l === 'zh' ? 'zh-Hans' : 'en';
    this.host.store.save();
    this.host.tick('tap');
    this.host.tune(true);
    for (const q of this.sheets) q.redo();
  }
  private about(): void {
    this.sheet(tr('About', '关于'), 'narrow', (b) => put(b,
      h('p', null, tr('On New Year\'s Eve, families across China stay up all night with every lamp lit. The custom is called shǒu suì, "keeping the year". Long ago, people say, a beast named Nian came down from the mountains on that night. It feared three things: light, the colour red, and noise.', '除夕夜，家家户户点亮所有的灯，整夜不睡，这叫守岁。传说很久以前，每到这一夜，年兽就会下山。它只怕三样东西：火光、红色和响声。')),
      h('p', null, tr('Every model, picture, sound and tune here is made by code while you play. The three typefaces are Rakkas, Ma Shan Zheng and LXGW WenKai, all under the SIL Open Font License.', '这里的模型、图画、声音和音乐，都是游戏运行时由代码生成的。三款字体为 Rakkas、马善政楷书和霞鹜文楷，均采用 SIL 开放字体许可。')),
      h('p', { class: 'dim' }, tr('Your progress stays in this browser. Nothing is sent anywhere.', '进度只保存在这个浏览器里，不会发送到任何地方。'), ' ', h('button', { class: 'plainlink', type: 'button', on: { click: () => this.licences() } }, tr('Licences', '许可文件')))));
  }

  // The scroll --------------------------------------------------------------

  map(focus?: string, fresh = false): void {
    const { host } = this, reached = host.reached, store = host.store;
    this.art ??= paintScroll(Math.min(1, Math.max(0.6, (innerHeight * Math.min(2, devicePixelRatio)) / PAPER.h)));
    const { back, mid, front } = this.art;
    back.className = 'layer';
    mid.className = 'layer';
    front.className = 'layer';
    const at = LEVELS.map((l) => [l.pin[0] * PAPER.w, l.pin[1] * PAPER.h] as const), open = Math.min(LEVELS.length, reached + 1);
    const line = (from: number, to: number, cls: string): string => (to > from ? `<path class="${cls}" d="${roadThrough(at, from, to)}"/>` : '');
    const road = h('div', { class: 'road', html: `<svg viewBox="0 0 ${PAPER.w} ${PAPER.h}">${line(0, at.length - 1, 'far')}${line(0, Math.max(0, open - 1), 'done')}</svg>` });
    const pins = LEVELS.map((l) => {
      const m = store.d.levels[l.id], locked = l.num > open, now = l.num === open && !m?.stars;
      return h('button', { class: `pin${locked ? ' locked' : ''}${now ? ' now' : ''}${m?.stars ? ' won' : ''}${l.boss ? ' boss' : ''}`, type: 'button', 'aria-label': `${l.num}. ${tx(l.name)}`, on: { click: () => {
        if (moved > 8) return;
        if (locked) {
          kick(pins[l.num - 1]!, 'shakeit');
          host.tick('no');
          return;
        }
        this.level(l);
      } } },
      h('span', { class: 'glow' }), h('span', { class: 'lantern' }, locked ? icon('lock') : h('b', null, String(l.num))), h('span', { class: 'label' }, h('b', null, tx(l.name)), m?.stars ? h('span', { class: 'mini' }, lamps(m.stars), m.trial ? icon('fire') : null, m.endless >= 15 ? icon('loop') : null) : null));
    });
    LEVELS.forEach((l, i) => {
      pins[i]!.style.left = `${l.pin[0] * 100}%`;
      pins[i]!.style.top = `${l.pin[1] * 100}%`;
    });
    const names = REGIONS.map((r, i) => {
      const e = h('div', { class: `region${reached >= i * 3 ? '' : ' dark'}` }, h('b', { class: 'brush' }, r.mark), store.d.settings.lang === 'zh' ? null : h('span', null, tx(r.name)));
      e.style.left = `${r.x * 100}%`;
      return e;
    });
    // The pins ride above the trees in front, so that no name is ever covered.
    const land = h('div', { class: 'land' }, mid, road, ...names), marks = h('div', { class: 'land marks' }, ...pins);
    const view = h('div', { class: 'paper' }, back, land, front, marks);
    const free = store.earned() - store.spent();
    const el = h('div', { class: 'screen map' }, view, h('div', { class: 'brocade top' }), h('div', { class: 'brocade foot' }),
      h('div', { class: 'bar' }, round('back', tr('Back', '返回'), () => host.toTitle()),
        h('div', { class: 'count frame-dark', title: tr('Lanterns earned', '获得的灯笼') }, icon('lamp'), h('b', null, `${store.earned()}`), h('small', null, `/${LEVELS.length * 5}`)),
        h('div', { class: 'grow' })),
      h('nav', { class: 'dock' }, ([
          ['hero', tr('Heroes', '英雄'), () => this.heroes(), 0], ['tree', tr('Skills', '手艺'), () => this.perks(), free], ['book', tr('Almanac', '通书'), () => this.codex(), 0],
          ['trophy', tr('Seals', '印章'), () => this.feats(), 0], ['cal', tr('Daily Vigil', '每日守夜'), () => this.daily(), 0], ['gear', tr('Settings', '设置'), () => this.settings(), 0],
        ] as [IconId, string, () => void, number][]).map(([id, label, f, n]) => h('button', { class: 'tab', type: 'button', on: { click: f } }, icon(id), h('span', null, label), n > 0 ? h('em', null, String(n)) : null))));
    // Pan like a real scroll: drag, wheel, arrow keys, with some weight to it.
    let x = 0, want = 0, v = 0, held: number | null = null, moved = 0;
    const span = (): [number, number] => {
      const hh = view.clientHeight || innerHeight, w = Math.max((hh * PAPER.w) / PAPER.h, innerWidth);
      return [w, Math.max(0, w - innerWidth)];
    };
    const go = (px: number): void => {
      want = clamp(px, 0, span()[1]);
    };
    view.addEventListener('pointerdown', (e) => {
      held = e.clientX;
      moved = 0;
      v = 0;
    });
    const move = (e: PointerEvent): void => {
      if (held === null) return;
      const dx = e.clientX - held;
      held = e.clientX;
      moved += Math.abs(dx);
      v = -dx;
      go(want - dx);
      if (moved > 8) x = want;
    };
    const drop = (): void => {
      if (held !== null && Math.abs(v) > 3) go(want + v * 14);
      held = null;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('pointerleave', drop);
    el.addEventListener('wheel', (e) => go(want + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY)), { passive: true });
    const target = (id?: string): void => {
      const l = id ? levelById(id) : LEVELS[open - 1]!;
      go(l.pin[0] * span()[0] - innerWidth * 0.46);
    };
    this.show(el);
    target(focus);
    x = want;
    let t = 0;
    this.frame = (dt) => {
      t += dt;
      const [w, max] = span();
      want = Math.min(want, max);
      x = damp(x, want, 9, dt);
      for (const e of [land, marks]) {
        e.style.width = `${w}px`;
        e.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
      }
      back.style.width = `${w}px`;
      back.style.transform = `translate3d(${(-x * 0.55 - (w - w) * 0.5).toFixed(1)}px,0,0)`;
      front.style.width = `${w * 1.12}px`;
      front.style.transform = `translate3d(${(-x * 1.12 - w * 0.06 * (1 - (max > 0 ? x / max : 0))).toFixed(1)}px,${(Math.sin(t * 0.3) * 2).toFixed(1)}px,0)`;
    };
    this.frame(0.001);
    if (fresh) {
      const p = pins[open - 1];
      if (p?.classList.contains('now')) kick(p, 'fresh');
    }
  }

  // One night ---------------------------------------------------------------

  level(l: LevelDef, mode: Mode = 'vigil'): void {
    const { host } = this, store = host.store, m = store.d.levels[l.id], won = (m?.stars ?? 0) > 0;
    this.sheet(`${l.num}. ${tx(l.name)}`, 'level', (b, close) => {
      let cur: Mode = mode;
      const draw = (): void => {
        const kinds = visitors(l, cur);
        const tab = (k: Mode, id: IconId, label: string, ok: boolean, mark: Node | null): HTMLElement => h('button', { class: `mode${cur === k ? ' on' : ''}${ok ? '' : ' off'}`, type: 'button', 'aria-pressed': String(cur === k), on: { click: () => {
          if (!ok) return host.tick('no');
          cur = k;
          host.tick('tap');
          draw();
        } } }, icon(ok ? id : 'lock'), h('b', null, label), mark);
        const diff = store.d.diff;
        const how = cur === 'vigil' ? h('div', { class: 'diffs' }, (['easy', 'normal', 'hard'] as Difficulty[]).map((k) => h('button', { class: `diff ${k}${diff === k ? ' on' : ''}`, type: 'button', 'aria-pressed': String(diff === k), on: { click: () => {
          store.d.diff = k;
          store.save();
          host.tick('tap');
          draw();
        } } }, h('b', null, tx(DIFFICULTY[k].name), m?.diff === k ? icon('check') : null), h('span', null, tx(DIFFICULTY[k].desc)))))
          : cur === 'trial' ? h('p', { class: 'note' }, tr('Six hard waves with one lantern to lose. ', '六波强敌，只有一盏灯可丢。'), tx(l.trial.note))
            : h('p', { class: 'note' }, tr('The waves never stop. Reach wave 15 to earn a lantern. ', '敌人永远不停。撑到第 15 波可得一盏灯。'), m?.endless ? tr(`Best so far: wave ${m.endless}.`, `最好成绩：第 ${m.endless} 波。`) : '');
        put(b, h('div', { class: 'half' },
          h('p', { class: 'intro' }, tx(l.intro)),
          h('div', { class: 'modes' },
            tab('vigil', 'lamp', tr('The night', '守夜'), true, lamps(m?.stars ?? 0)),
            tab('trial', 'fire', tr('Ember Trial', '余烬试炼'), won, h('span', { class: 'lamps' }, h('i', { class: m?.trial ? 'on' : '' }, icon('lamp')))),
            tab('endless', 'loop', tr('Endless Night', '无尽长夜'), won, h('span', { class: 'lamps' }, h('i', { class: (m?.endless ?? 0) >= 15 ? 'on' : '' }, icon('lamp'))))),
          how), h('div', { class: 'half' },
          h('h3', null, tr('Who is coming', '今晚的来客')),
          h('div', { class: 'foes' }, kinds.map((k) => {
            const seen = store.d.seen.includes(k);
            return h('button', { class: `chip${ENEMIES[k].boss ? ' boss-chip' : ''}${seen ? '' : ' unseen'}`, type: 'button', title: seen ? tx(ENEMIES[k].name) : tr('Not met yet', '还没见过'), 'aria-label': seen ? tx(ENEMIES[k].name) : tr('Not met yet', '还没见过'), on: { click: () => (seen ? this.codex(k) : host.tick('no')) } }, host.pics.el(`foe:${k}`));
          })),
          h('h3', null, tr('Your hero', '你的英雄')),
          this.heroRow((k) => {
            store.d.hero = k;
            store.save();
            draw();
          }),
          h('p', { class: 'tip' }, icon('info'), h('span', null, tx(l.tip)))),
          h('footer', null, btn(won && cur === 'vigil' ? tr('Keep watch again', '再守一夜') : tr('Begin the night', '开始守夜'), () => {
            close();
            host.go(l, cur);
          }, 'big')));
      };
      draw();
    });
  }

  private heroRow(pick: (k: HeroId) => void): HTMLElement {
    const { host } = this, mine = host.heroes(), cur = host.store.d.hero;
    return h('div', { class: 'heroes-row' }, HERO_IDS.map((k) => {
      const ok = mine.includes(k);
      return h('button', { class: `mug${k === cur ? ' on' : ''}${ok ? '' : ' off'}`, type: 'button', title: ok ? tx(HEROES[k].name) : tr(`Finish night ${HEROES[k].unlock}`, `守完第 ${HEROES[k].unlock} 夜后加入`), 'aria-label': tx(HEROES[k].name), 'aria-pressed': String(k === cur), on: { click: () => {
        if (!ok) return host.tick('no');
        host.tick('tap');
        pick(k);
      } } }, host.pics.el(`bust:${k}`), ok ? null : h('span', { class: 'lockd' }, icon('lock'), String(HEROES[k].unlock)));
    }));
  }

  // Heroes ------------------------------------------------------------------

  heroes(start?: HeroId): void {
    const { host } = this, mine = host.heroes();
    this.sheet(tr('Heroes', '英雄'), 'wide heroes', (b) => {
      let k: HeroId = start ?? host.store.d.hero;
      const draw = (): void => {
        const d = HEROES[k], ok = mine.includes(k), cur = host.store.d.hero === k;
        const skill = (mark: string | null, s: { name: readonly [string, string]; desc: readonly [string, string]; cd: number }, cls = ''): HTMLElement => h('div', { class: `sk ${cls}` }, mark ? h('i', { class: 'brush' }, mark) : icon('star'), h('div', null, h('b', null, tx(s.name)), h('small', null, `${s.cd} s`), h('p', null, tx(s.desc))));
        put(b,
          h('div', { class: 'who' }, h('div', { class: `stand${ok ? '' : ' off'}` }, host.pics.el(bigger(k))),
            h('div', { class: 'about' }, h('h3', null, tx(d.name)), h('p', { class: 'gold' }, tx(d.title)), h('p', null, tx(d.bio)),
              h('div', { class: 'nums' }, h('span', null, icon('heart'), String(d.hp[0])), h('span', null, icon('sword'), `${d.dmg[0]}–${d.dmg[1]}`), h('span', null, icon('shield'), `${Math.round(d.armor * 100)}%`), h('span', null, icon('range'), d.reach > 1.5 ? tr('ranged', '远程') : tr('close', '近战')), d.light ? h('span', null, icon('lamp'), tr('carries light', '自带光亮')) : null),
              skill(ULT_MARKS[k], d.ult, 'ult-sk'), skill(null, d.skills[0]), skill(null, d.skills[1]),
              ok ? btn(cur ? tr('Coming tonight', '今晚出场') : tr('Choose', '选择'), () => {
                host.store.d.hero = k;
                host.store.save();
                host.tick('buy');
                draw();
              }, cur ? 'jade' : '') : h('p', { class: 'locked-note' }, icon('lock'), tr(`Joins after night ${d.unlock}.`, `守完第 ${d.unlock} 夜后加入。`)))),
          h('div', { class: 'heroes-row' }, HERO_IDS.map((q) => h('button', { class: `mug${q === k ? ' on' : ''}${mine.includes(q) ? '' : ' off'}`, type: 'button', 'aria-label': tx(HEROES[q].name), on: { click: () => {
            k = q;
            host.tick('tap');
            draw();
          } } }, host.pics.el(`bust:${q}`), mine.includes(q) ? null : h('span', { class: 'lockd' }, icon('lock'), String(HEROES[q].unlock))))));
      };
      draw();
    });
  }

  // Skills of the village ---------------------------------------------------

  perks(): void {
    const { host } = this, d = host.store.d;
    this.sheet(tr('Skills of the village', '村里的手艺'), 'wide perks', (b) => {
      let sel: [number, number] = [0, Math.min(4, d.perks[0] ?? 0)];
      const draw = (): void => {
        const free = host.store.earned() - host.store.spent();
        const [bi, pi] = sel, br = BRANCHES[bi]!, p = br.perks[pi]!, have = d.perks[bi] ?? 0, own = pi < have, next = pi === have;
        put(b,
          h('div', { class: 'purse2' }, icon('lamp'), h('b', null, String(free)), h('span', null, free === 0 && host.store.earned() === 0 ? tr('Earn lanterns by keeping the night. Spend them here.', '守夜可以赢得灯笼，在这里使用。') : tr('lanterns to spend', '盏灯笼可用')),
            host.store.spent() > 0 ? btn(tr('Take all back', '全部收回'), () => {
              d.perks = BRANCHES.map(() => 0);
              host.store.save();
              host.tick('close');
              draw();
            }, 'plain small', 'rewind') : null),
          h('div', { class: 'strings' }, BRANCHES.map((o, i) => {
            const n = d.perks[i] ?? 0, col = h('div', { class: 'string' }, h('h3', null, h('i', { class: 'brush' }, BRANCH_MARKS[i]!), h('span', null, tx(o.name))),
              o.perks.map((q, j) => h('button', { class: `bulb${j < n ? ' own' : j === n ? (q.cost <= free ? ' next' : ' poor') : ' far'}${sel[0] === i && sel[1] === j ? ' sel' : ''}`, type: 'button', 'aria-label': `${tx(q.name)}: ${tx(q.desc)}`, on: { click: () => {
                sel = [i, j];
                host.tick('tap');
                draw();
              } } }, h('i', { class: 'brush' }, PERK_MARKS[i]![j]!), j >= n ? h('em', null, String(q.cost)) : null)));
            col.style.setProperty('--c', o.color);
            return col;
          })),
          h('div', { class: 'detail frame-wood' }, h('div', null, h('b', null, tx(p.name)), h('p', null, tx(p.desc))),
            own ? h('span', { class: 'has' }, icon('check'), tr('Learned', '已学会'))
              : btn(next ? `${tr('Learn', '学习')} · ${p.cost}` : tr('Learn the one above first', '先学上面的'), () => {
                if (!next || p.cost > free) return host.tick('no');
                d.perks[bi] = have + 1;
                sel = [bi, Math.min(4, pi + 1)];
                host.store.save();
                host.tick('buy');
                draw();
              }, next && p.cost <= free ? '' : 'off', next ? 'lamp' : undefined)));
      };
      draw();
    });
  }

  // Almanac -----------------------------------------------------------------

  codex(first?: EnemyId | TowerId): void {
    const { host } = this, seen = host.store.d.seen;
    this.sheet(tr('Almanac', '通书'), 'wide codex', (b) => {
      type Tab = 'foes' | 'towers' | 'rules';
      let tab: Tab = first && first in TOWERS ? 'towers' : 'foes', foe: EnemyId = first && first in ENEMIES ? (first as EnemyId) : (seen[0] ?? 'imp'), tw: TowerId = tab === 'towers' ? (first as TowerId) : 'archer';
      const draw = (): void => {
        const tabs = h('div', { class: 'tabs' }, ([['foes', tr('Night visitors', '夜里的来客')], ['towers', tr('Towers', '塔')], ['rules', tr('The night', '夜的规矩')]] as [Tab, string][]).map(([k, l]) => h('button', { class: k === tab ? 'on' : '', type: 'button', on: { click: () => {
          tab = k;
          host.tick('tap');
          draw();
        } } }, l)));
        if (tab === 'foes') {
          const d = ENEMIES[foe], known = seen.includes(foe);
          put(b, tabs, h('div', { class: 'split' },
            h('div', { class: 'grid' }, ENEMY_IDS.filter((k) => k !== 'segment').map((k) => h('button', { class: `chip${k === foe ? ' sel' : ''}${ENEMIES[k].boss ? ' boss-chip' : ''}${seen.includes(k) ? '' : ' unseen'}`, type: 'button', 'aria-label': seen.includes(k) ? tx(ENEMIES[k].name) : tr('Not met yet', '还没见过'), on: { click: () => {
              foe = k;
              host.tick('tap');
              draw();
            } } }, host.pics.el(`foe:${k}`)))),
            h('div', { class: 'page' }, h('div', { class: `stand${known ? '' : ' off'}` }, host.pics.el(`foe:${foe}`, '', true)), h('div', { class: 'words' }, h('h3', null, known ? tx(d.name) : tr('Not met yet', '还没见过')), known ? h('p', null, tx(d.desc)) : h('p', null, tr('It will be written down once you have seen it.', '见过之后，这里就会记上一笔。'))),
              known ? h('ul', null, d.traits.map((t) => h('li', null, tx(t)))) : null,
              known ? h('div', { class: 'rows' }, foeRows(foe).map((r) => h('div', { class: 'row' }, icon(r.icon), h('span', null, r.label), h('b', null, r.now)))) : null)));
        } else if (tab === 'towers') {
          const t = TOWERS[tw];
          put(b, tabs, h('div', { class: 'split' },
            h('div', { class: 'grid big' }, TOWER_IDS.map((k) => h('button', { class: `chip${k === tw ? ' sel' : ''}`, type: 'button', 'aria-label': tx(TOWERS[k].name), on: { click: () => {
              tw = k;
              host.tick('tap');
              draw();
            } } }, host.pics.el(`tower:${k}3`), h('span', null, tx(TOWERS[k].name))))),
            h('div', { class: 'page tw' }, h('h3', null, tx(t.name)), h('p', null, tx(t.role)),
              h('div', { class: 'levels' }, ([1, 2, 3] as const).map((n) => h('div', null, host.pics.el(`tower:${tw}${n}`), h('span', null, icon('coin'), String(t.levels[n - 1]!.cost))))),
              t.masteries.map((m) => h('div', { class: 'mast' }, host.pics.el(`tower:${m}`), h('div', null, h('b', null, tx(MASTERIES[m].name)), h('p', null, tx(MASTERIES[m].desc)),
                ([0, 1] as const).map((i) => h('p', { class: 'skl' }, h('i', { class: 'brush' }, SKILL_MARKS[m][i]), h('span', null, h('b', null, `${tx(MASTERIES[m].skills[i].name)} `), skillText(m, i, 0))))))))));
        } else put(b, tabs, h('div', { class: 'rules' }, this.rules().map(([id, a, c]) => h('div', null, icon(id), h('div', null, h('b', null, a), h('p', null, c))))));
      };
      draw();
    });
  }
  private rules(): [IconId, string, string][] {
    return [
      ['lamp', tr('Light is a weapon', '光就是武器'), tr('Enemies standing in light take 20% more damage. Lamp posts, Lantern Houses, some heroes and firecrackers all give light.', '站在光里的敌人多受 20% 伤害。灯柱、灯楼、部分英雄和爆竹都会发光。')],
      ['skull', tr('Some hide in the dark', '有些藏在黑暗里'), tr('Shades cannot be aimed at until light falls on them. Blasts hurt them anyway.', '影子只有被光照到才能瞄准，不过爆炸照样能伤到它们。')],
      ['clock', tr('Five watches', '五更'), tr('Every night has five watches. After the last wave, hold on until the rooster crows: sunlight burns whatever is left.', '一夜分五更。最后一波之后，撑到公鸡打鸣，阳光会烧掉剩下的敌人。')],
      ['fast', tr('Call early', '提前开战'), tr('Strike the gong before the timer runs out. You get coins, and your powers recharge faster.', '倒计时结束前敲锣，可以拿到铜钱，技能也会更快恢复。')],
      ['sell', tr('Change your mind', '可以反悔'), tr('A tower built since the last wave started sells for its full price. Older ones give back 70%.', '上一波开始之后新建的塔，出售全额退款，更早的退 70%。')],
      ['rewind', tr('Turn back the night', '时光倒流'), tr('Go back to just before any wave, as often as you like. It costs nothing.', '随时可以回到任何一波之前，次数不限，也没有代价。')],
      ['aim', tr('Aim', '瞄准'), tr('Towers shoot at whoever is closest to the gate. Open a tower to give it another habit.', '塔默认攻击最接近村口的敌人。点开一座塔可以换个习惯。')],
      ['shield', tr('Armour and magic', '护甲与法术'), tr('Arrows bounce off armour, magic does not. Fox Witches and brides shrug off magic. Fire and blasts do a little of both.', '护甲挡箭，不挡法术。狐巫和纸新娘不怕法术。火焰和爆炸两边都沾一点。')],
    ];
  }

  // Seals -------------------------------------------------------------------

  feats(): void {
    const d = this.host.store.d, done = FEATS.filter((f) => (d.feats[f.id] ?? 0) >= f.goal).length, t = d.totals;
    this.sheet(`${tr('Seals', '印章')} · ${done}/${FEATS.length}`, 'wide feats', (b) => put(b,
      h('div', { class: 'feat-grid' }, FEATS.map((f) => {
        const n = d.feats[f.id] ?? 0, ok = n >= f.goal;
        const bar = h('i');
        bar.style.width = `${(n / f.goal) * 100}%`;
        return h('div', { class: `feat${ok ? ' ok' : ''}` }, h('i', { class: 'seal brush' }, f.mark), h('div', null, h('b', null, tx(f.name)), h('p', null, tx(f.desc)), f.goal > 1 && !ok ? h('div', { class: 'prog' }, bar, h('span', null, `${num(n)}/${num(f.goal)}`)) : null));
      })),
      h('div', { class: 'totals' }, ([[tr('Nights won', '守住的夜晚'), t.won], [tr('Enemies sent home', '送走的敌人'), t.kills], [tr('Posts lit', '点亮的灯柱'), t.posts], [tr('Towers built', '建过的塔'), t.built], [tr('Bosses', '首领'), t.bosses], [tr('Hours on watch', '守夜小时'), Math.round(t.time / 360) / 10]] as [string, number][]).map(([l, n]) => h('div', null, h('b', null, num(n) === '0' && n > 0 ? String(n) : n % 1 ? String(n) : num(n)), h('span', null, l))))));
  }
  /** A line at the top of the screen when a seal is earned. Several at once are shown one after another. */
  stamp(f: Feat): void {
    this.stamps.push(f);
    if (this.stamps.length === 1) this.nextStamp();
  }
  private stamps: Feat[] = [];
  private nextStamp(): void {
    const f = this.stamps[0];
    if (!f) return;
    const el = h('div', { class: 'stamp frame-paper' }, h('i', { class: 'seal brush' }, f.mark), h('div', null, h('small', null, tr('A new seal', '新印章')), h('b', null, tx(f.name))));
    this.root.append(el);
    this.host.tick('card');
    const leave = (): void => {
      el.classList.add('out');
      setTimeout(() => {
        el.remove();
        this.stamps.shift();
        this.nextStamp();
      }, 420);
    };
    setTimeout(() => setTimeout(leave, this.stamps.length > 1 ? 0 : 1700), 2300);
  }

  // Today -------------------------------------------------------------------

  daily(): void {
    const { host } = this, day = today(), q = dailyOf(day, LEVELS.length), l = LEVELS[q.level]!, who = HEROES[q.hero], d = host.store.d, best = d.daily[day] ?? 0;
    let run = 0;
    for (let i = 0; i < 400; i++) {
      const t = new Date();
      t.setDate(t.getDate() - i);
      if ((d.daily[today(t)] ?? 0) > 0) run++;
      else if (i > 0) break;
    }
    // The browser writes the date itself, so the font script finds its characters here: 年月日 星期一二三四五六日 上午下午
    this.sheet(tr('Daily Vigil', '每日守夜'), 'narrow daily', (b, close) => put(b,
      h('p', { class: 'gold' }, new Date().toLocaleDateString(d.settings.lang === 'zh' ? 'zh-CN' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })),
      h('h3', null, tx(l.name)), h('p', null, tr('Twelve waves nobody has seen before and two rules that hold only today. Everyone gets the same hero, powers and skills.', '十二波全新的敌人，外加两条只在今天有效的规矩。所有人的英雄、技能和手艺都一样。')),
      h('div', { class: 'twists' }, q.twists.map((t) => h('div', { class: 'frame-wood' }, h('b', null, tx(t.name)), h('p', null, tx(t.desc))))),
      h('div', { class: 'today' }, h('span', null, tr('Today', '今天')), lamps(best), run > 0 ? h('span', null, tr(`${run} in a row`, `连续 ${run} 天`)) : null),
      h('div', { class: 'guest frame-wood' }, host.pics.el(`bust:${q.hero}`), h('div', null, h('small', null, tr('Hero of the day', '今日英雄')), h('b', null, tx(who.name)), h('span', null, `${tx(who.title)} · ${tx(who.ult.name)}`))),
      h('footer', null, btn(tr('Begin', '开始'), () => {
        close();
        host.go(l, 'daily');
      }, 'big'))));
  }
  /** How today went, in a few lines to send to friends. */
  private boast(n: Night, o: Outcome): string {
    const s = n.s, zh = this.host.store.d.settings.lang === 'zh', day = new Date().toLocaleDateString(zh ? 'zh-CN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const link = location.protocol === 'https:' && window.top === window ? `\n${location.origin}${location.pathname}` : '';
    return `${tr('Lantern Vigil, Daily Vigil', '守岁 · 每日守夜')} · ${day}\n${'🏮'.repeat(o.stars)}${'▪️'.repeat(3 - o.stars)} ${tx(n.level.name)} · ${o.won ? tr(`${s.lives} of ${s.maxLives} lanterns left`, `剩 ${s.lives}/${s.maxLives} 盏灯`) : tr(`held until wave ${s.wave} of ${s.waves.length}`, `撑到第 ${s.wave}/${s.waves.length} 波`)} · ${clockText(s.t)}${link}`;
  }
  private share(n: Night, o: Outcome): HTMLElement {
    const text = this.boast(n, o), b = btn(tr('Share', '分享'), () => {
      const told = (): void => say(b.lastElementChild!, tr('Copied', '已复制')), copy = (): void => {
        if (navigator.clipboard) void navigator.clipboard.writeText(text).then(told, () => this.showCode(text, tr('Share', '分享')));
        else this.showCode(text, tr('Share', '分享'));
      };
      if (navigator.share && matchMedia('(pointer: coarse)').matches) void navigator.share({ text }).catch((e: Error) => {
        if (e.name !== 'AbortError') copy();
      });
      else copy();
    }, 'plain', 'share');
    return b;
  }

  // Settings ----------------------------------------------------------------

  settings(): void {
    const { host } = this, s = host.store.d.settings;
    this.sheet(tr('Settings', '设置'), 'narrow settings', (b, close) => {
      const slide = (label: string, id: IconId, k: 'music' | 'sound'): HTMLElement => {
        const pct = h('span', null, `${Math.round(s[k] * 100)}`);
        const i = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[k]), 'aria-label': label, on: { input: (e: Event) => {
          s[k] = Number((e.target as HTMLInputElement).value);
          say(pct, Math.round(s[k] * 100));
          host.store.save();
          host.tune();
        }, change: () => host.tick('tap') } });
        return h('label', { class: 'set' }, icon(id), h('b', null, label), i, pct);
      };
      const onoff = (label: string, k: 'shake' | 'hints' | 'autoPause'): HTMLElement => {
        const e = h('button', { class: `set${s[k] ? ' on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(s[k]), on: { click: () => {
          s[k] = !s[k];
          flag(e, 'on', s[k]);
          e.setAttribute('aria-checked', String(s[k]));
          host.store.save();
          host.tune();
          host.tick('tap');
        } } }, h('b', null, label), h('i', { class: 'knob' }));
        return e;
      };
      const pick = <T extends string>(label: string, cur: T, list: [T, string][], set: (v: T) => void): HTMLElement => h('div', { class: 'set' }, h('b', null, label), h('div', { class: 'pick' }, list.map(([v, l]) => h('button', { class: v === cur ? 'on' : '', type: 'button', 'aria-pressed': String(v === cur), on: { click: () => set(v) } }, l))));
      const note = h('p', { class: 'dim' });
      put(b,
        slide(tr('Music', '音乐'), 'sound', 'music'), slide(tr('Sounds', '音效'), 'bolt', 'sound'),
        pick(tr('Language', '语言'), s.lang, [['en', 'English'], ['zh', '中文']], (v) => {
          close();
          this.lang(v);
          this.settings();
        }),
        pick(tr('Picture', '画质'), s.quality, [['auto', tr('Auto', '自动')], ['low', tr('Low', '低')], ['medium', tr('Medium', '中')], ['high', tr('High', '高')]], (v) => {
          s.quality = v;
          s.weak = 0;
          host.store.now();
          host.tick('tap');
          close();
          this.settings();
        }),
        onoff(tr('Screen shake', '画面震动'), 'shake'), onoff(tr('Hints', '提示'), 'hints'), onoff(tr('Pause when I look away', '切到别处时暂停'), 'autoPause'),
        h('p', { class: 'dim' }, tr('Picture quality changes the next time the page loads.', '画质在下次打开页面时生效。')),
        h('div', { class: 'row2 save' },
          btn(tr('Copy save', '复制存档'), () => {
            const text = host.store.export();
            void navigator.clipboard?.writeText(text).then(() => say(note, tr('Copied. Paste it on another device.', '已复制，可以粘贴到别的设备。')), () => this.showCode(text));
            if (!navigator.clipboard) this.showCode(text);
          }, 'plain small', 'share'),
          btn(tr('Load save', '载入存档'), () => this.loadCode(), 'plain small', 'load'),
          btn(tr('Start over', '重新开始'), () => this.sure(tr('Forget all progress? This cannot be undone.', '清除全部进度？此操作无法撤销。'), tr('Forget it all', '全部清除'), () => {
            host.store.wipe();
            this.clear();
            host.toTitle();
          }), 'plain small', 'trash')), note);
    });
  }
  /** What the game borrows, and on which terms. In a panel, because an installed app has no way back from a bare text file. */
  private licences(): void {
    this.sheet(() => tr('Licences', '许可文件'), '', (b) => {
      const box = h('pre', { class: 'terms' }, '…');
      put(b, box);
      fetch('./licenses.txt').then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status))))).then((t) => say(box, t), () => say(box, tr('The texts could not be loaded. They are in licenses.txt, next to the game.', '文件没能载入。它们在游戏旁边的 licenses.txt 里。')));
    });
  }
  /** The browser won't copy by itself, so show the text. */
  private showCode(text: string, title = tr('Your save', '你的存档')): void {
    this.sheet(title, 'narrow', (b) => put(b, h('p', null, tr('Copy this text.', '复制这段文字。')), h('textarea', { 'aria-label': title }, text)));
  }
  private loadCode(): void {
    this.sheet(tr('Load save', '载入存档'), 'narrow', (b, close) => {
      const box = h('textarea', { 'aria-label': tr('Paste your save here', '在这里粘贴存档') }), note = h('p', { class: 'dim' });
      put(b, h('p', null, tr('Paste a save. It replaces the progress in this browser.', '粘贴存档。它会替换这个浏览器里的进度。')), box, note, h('footer', null, btn(tr('Load', '载入'), () => {
        if (this.host.store.import(box.value)) {
          close();
          setLang(this.host.store.d.settings.lang);
          this.host.tune(true);
        } else {
          say(note, tr('That is not a Lantern Vigil save.', '这不是《守岁》的存档。'));
          this.host.tick('no');
        }
      })));
      box.focus();
    });
  }
  sure(text: string, yes: string, f: () => void): void {
    this.sheet(tr('Are you sure?', '确定吗？'), 'narrow', (b, close) => put(b, h('p', null, text), h('footer', { class: 'row2' }, btn(tr('Keep it', '保留'), close, 'plain'), btn(yes, () => {
      close();
      f();
    }))));
  }

  // In a battle -------------------------------------------------------------

  pause(o: { resume(): void; restart(): void; leave(): void; quit(): void }): void {
    const n = this.host.night;
    if (!n) return;
    const go = (f: () => void) => (): void => {
      shut();
      f();
    };
    let back = true;
    const shut = this.sheet(() => tx(n.level.name), 'narrow pause', (b) => put(b,
      btn(tr('Go on', '继续'), () => shut(), 'big'),
      btn(tr('Start this night over', '重新开始这一夜'), () => {
        back = false;
        go(o.restart)();
      }, 'plain', 'rewind'),
      h('div', { class: 'row2' }, btn(tr('Almanac', '通书'), () => this.codex(), 'plain', 'book'), btn(tr('Settings', '设置'), () => this.settings(), 'plain', 'gear')),
      n.s.mode === 'endless' && n.s.wave > 0 ? btn(tr('End here and count it', '就到这里，记下成绩'), () => {
        back = false;
        go(o.quit)();
      }, 'plain', 'flag') : null,
      btn(tr('Leave and save', '保存并离开'), () => {
        back = false;
        go(o.leave)();
      }, 'plain', 'map'),
      h('p', { class: 'keys' }, h('span', null, tr('Space pause · F speed · N next wave · 1–3 powers · Q hero skill · H move hero · R turn back · U upgrade · right click sends the hero', '空格 暂停 · F 速度 · N 下一波 · 1–3 技能 · Q 英雄绝技 · H 移动英雄 · R 倒流 · U 升级 · 右键派出英雄')))),
    () => {
      if (back) o.resume();
    });
  }

  // Afterwards --------------------------------------------------------------

  results(n: Night, o: Outcome, act: { next: LevelDef | null; again(): void; map(): void; go(l: LevelDef): void; rewind(i: number): void }): void {
    const s = n.s, t = s.tally, endless = s.mode === 'endless';
    const title = endless ? tr(`You held for ${s.wave} waves`, `你撑到了第 ${s.wave} 波`) : o.won ? (o.finale ? tr('Happy New Year', '新年好') : tr('The sun is up', '天亮了')) : tr('The last lantern went out', '最后一盏灯灭了');
    this.sheet(title, `result ${o.won ? 'won' : endless ? 'won' : 'lost'}`, (b, close) => {
      const leave = (f: () => void) => (): void => {
        close();
        f();
      };
      // Who did the work.
      const work = new Map<string, { pic: PicKey | null; id: IconId; name: string; n: number }>();
      const add = (key: string, pic: PicKey | null, id: IconId, name: string, v: number): void => {
        const w = work.get(key) ?? { pic, id, name, n: 0 };
        w.n += v;
        work.set(key, w);
      };
      for (const q of s.towers) add(q.m ?? q.k, q.m ? `tower:${q.m}` : (`tower:${q.k}${q.lv}` as PicKey), 'star', towerName(q), q.dealt);
      if (s.heroId && t.hero > 0) add('hero', `bust:${s.heroId}`, 'hero', tx(HEROES[s.heroId].name), t.hero);
      if (t.powers > 0) add('powers', POWER_PICS.rain, 'fire', tr('Powers', '技能'), t.powers);
      if (t.men > 0) add('men', 'man:militia', 'men', tr('Fighters', '武师'), t.men);
      if (t.sold > 0) add('sold', null, 'sell', tr('Towers you sold', '卖掉的塔'), t.sold);
      const list = [...work.values()].filter((w) => w.n > 0).sort((a, c) => c.n - a.n).slice(0, 6), top = list[0]?.n ?? 1, sum = [...work.values()].reduce((a, w) => a + w.n, 0) || 1;
      const report = h('div', { class: 'report' }, h('h3', null, tr('Who did the work', '今晚的功劳')), list.map((w) => {
        const bar = h('i');
        bar.style.width = `${(w.n / top) * 100}%`;
        return h('div', { class: 'who-row' }, w.pic ? this.host.pics.el(w.pic) : icon(w.id), h('span', null, w.name), h('div', { class: 'meter' }, bar), h('b', null, `${Math.round((w.n / sum) * 100)}%`));
      }));
      const fact = (id: IconId, label: string, v: string): HTMLElement => h('div', null, icon(id), h('span', null, label), h('b', null, v));
      const facts = h('div', { class: 'facts' }, fact('lamp', tr('Lanterns left', '剩余灯笼'), `${Math.max(0, s.lives)}/${s.maxLives}`), fact('skull', tr('Sent home', '送走'), num(t.kills)), fact('fire', tr('Posts lit', '点亮灯柱'), String(t.posts)), fact('fast', tr('Called early', '提前开战'), String(t.early)), fact('clock', tr('Time', '用时'), clockText(s.t)), fact('sword', tr('Damage', '总伤害'), num(sum)));
      const news: HTMLElement[] = [];
      for (const k of o.heroes) news.push(h('div', { class: 'news frame-wood' }, this.host.pics.el(`bust:${k}`), h('div', null, h('small', null, tr('Joins you', '新的伙伴')), h('b', null, tx(HEROES[k].name)), h('span', null, tx(HEROES[k].title)))));
      for (const k of o.powers) news.push(h('div', { class: 'news frame-wood' }, this.host.pics.el(POWER_PICS[k as PowerId]), h('div', null, h('small', null, tr('A new power', '新的技能')), h('b', null, tx(POWERS[k].name)), h('span', null, tx(POWERS[k].desc)))));
      if (o.gained > 0) news.push(h('div', { class: 'news frame-wood' }, h('i', { class: 'pic lamp-pic' }, icon('lamp')), h('div', null, h('small', null, tr('To spend on skills', '可以用来学手艺')), h('b', null, `+${o.gained} ${tr(o.gained === 1 ? 'lantern' : 'lanterns', '盏灯笼')}`))));
      if (o.opened && s.mode === 'vigil') news.push(h('div', { class: 'news frame-wood' }, h('i', { class: 'pic lamp-pic' }, icon('fire')), h('div', null, h('small', null, tr('Now open here', '这里新开放')), h('b', null, tr('Ember Trial, Endless Night', '余烬试炼、无尽长夜')))));

      if (o.won || endless) put(b,
        endless ? h('p', { class: 'line' }, s.wave > o.best ? tr('A new record.', '新纪录。') : tr(`Your best is wave ${o.best}.`, `最好成绩是第 ${o.best} 波。`)) : h('div', { class: 'prize' }, [0, 1, 2].map((i) => {
          const e = h('i', { class: i < o.stars ? 'on' : '' }, icon('lamp'));
          e.style.setProperty('--i', String(i));
          return e;
        })),
        o.finale ? h('p', { class: 'line' }, tr('Nian is gone for another year. Behind you, one after another, every window in every village lights up. Nobody sleeps. Nobody wants to.', '年兽又要等一年才会再来。你身后，一扇接一扇，每个村子的每扇窗都亮了起来。没有人睡觉，也没有人想睡。'))
          : endless ? null : h('p', { class: 'line' }, o.stars === 3 ? tr('Not a mark on the gate. The village slept through it.', '村口毫发无伤，全村一觉睡到天亮。') : o.stars === 2 ? tr('A few lanterns to mend, and breakfast is ready.', '有几盏灯要补，早饭已经好了。') : tr('That was close. The rooster has never been more welcome.', '真险。公鸡从来没有这么受欢迎过。')),
        news.length ? h('div', { class: 'newsbox' }, news) : null, h('div', { class: 'cols' }, facts, report),
        h('footer', { class: 'row2' }, btn(tr('Again', '再来一次'), leave(act.again), 'plain', 'rewind'), s.mode === 'daily' ? this.share(n, o) : null, btn(tr('Map', '地图'), leave(act.map), act.next ? 'plain' : 'big', 'map'), act.next ? btn(`${tr('Next', '下一夜')}: ${tx(act.next.name)}`, leave(() => act.go(act.next!)), 'big') : null));
      else {
        const worst = (Object.entries(t.leakedBy) as [EnemyId, number][]).sort((a, c) => c[1] * ENEMIES[c[0]].lives - a[1] * ENEMIES[a[0]].lives)[0];
        const past = n.sim.history.slice(-3).map((m, i, a) => ({ m, i: n.sim.history.length - a.length + i }));
        put(b,
          worst ? h('div', { class: 'blame' }, this.host.pics.el(`foe:${worst[0]}`), h('div', null, h('b', null, tr(`${worst[1]} × ${tx(ENEMIES[worst[0]].name)} got through`, `${worst[1]} 个${tx(ENEMIES[worst[0]].name)}闯了过去`)), h('p', null, this.advice(worst[0])))) : null,
          past.length ? h('div', { class: 'undo' }, h('h3', null, tr('Turn back the night', '时光倒流')), h('div', { class: 'moments' }, past.map(({ m, i }) => h('button', { class: 'moment', type: 'button', on: { click: leave(() => act.rewind(i)) } }, h('b', null, m.wave === 0 ? tr('Start', '开始') : tr(`Wave ${m.wave + 1}`, `第 ${m.wave + 1} 波`)), h('span', null, icon('lamp'), String(m.lives)), h('span', null, icon('coin'), num(m.gold)))))) : null,
          h('div', { class: 'cols' }, facts, report),
          h('footer', { class: 'row2' }, btn(tr('Map', '地图'), leave(act.map), 'plain', 'map'), s.mode === 'daily' ? this.share(n, o) : null, btn(tr('Start over', '重新开始'), leave(act.again), 'big')));
      }
    }, undefined, false);
  }

  /** What would have helped against this one. */
  private advice(k: EnemyId): string {
    const d = ENEMIES[k];
    if (k === 'shade') return tr('Towers cannot see shades in the dark. Light more posts or build a Lantern House.', '塔看不见黑暗里的影子。多点几根灯柱，或者建灯楼。');
    if (k === 'nian') return tr('It fears firecrackers. Save Firecracker Rain for its roar, and light the posts again.', '它怕爆竹。把「爆竹雨」留给它的怒吼，再把灯柱点回来。');
    if (d.boss) return tr('Bosses need time. Hold them with fighters inside the reach of your strongest towers, in the light.', '打首领需要时间。让武师把它拖在最强的塔旁边，最好还在光里。');
    if (k === 'toad') return tr('Fighters cannot hold a toad. Quick towers near the end of the road can.', '武师拦不住金蟾。在路的末段放几座攻击快的塔。');
    if (d.fly) return tr('Firecrackers and fighters cannot reach flyers. Archers, shrines and Lantern Houses can.', '炮仗和武师碰不到会飞的。箭楼、符坛和灯楼可以。');
    if (d.armor >= 0.4) return tr('Arrows bounce off that armour. Use Talisman Shrines, and light.', '箭射不穿那层甲。用符坛，再加上灯光。');
    if (d.resist >= 0.4) return tr('Magic barely tickles it. Use arrows and firecrackers.', '法术对它没什么用。用箭和炮仗。');
    if (d.speed >= 1.7) return tr('Too fast to shoot at for long. A Guard Hall at a corner makes it stop.', '跑得太快，塔打不了几下。在弯道放一座武馆，让它停下来。');
    if (d.hp >= 500) return tr('It takes a lot of hits. Hold it with fighters where several towers reach.', '它很耐打。用武师把它拖在几座塔都打得到的地方。');
    return tr('They come in crowds. Firecracker Works and Firecracker Rain are made for that.', '它们成群而来，炮仗坊和「爆竹雨」正好对付。');
  }
}
