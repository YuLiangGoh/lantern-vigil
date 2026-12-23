import { clamp } from '../core/math.ts';
import { tr, tx } from '../core/i18n.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HERO_MAX, HERO_XP, HEROES, POWERS } from '../data/heroes.ts';
import { MASTERIES, TOWER_IDS } from '../data/towers.ts';
import type { EnemyId, MasteryId, PowerId, TowerId } from '../data/types.ts';
import type { Listener, Night } from '../game/night.ts';
import type { Store } from '../game/save.ts';
import type { PicKey, Portraits } from '../render/portraits.ts';
import { AIMS, type Command, type Ev, type Tower } from '../sim/types.ts';
import { css, flag, h, kick, put, say } from './dom.ts';
import { icon, type IconId } from './icons.ts';
import { AIM_TEXT, canAim, clockText, grade, manName, num, POWER_PICS, type Row, SKILL_MARKS, skillText, towerLine, towerName, towerPic, towerRows, ULT_MARKS, WATCH_LINES, WATCH_MARKS, WATCHES } from './info.ts';

export type Tick = 'tap' | 'no' | 'open' | 'close' | 'aim' | 'buy' | 'card' | 'gong';
export interface HudHost {
  pics: Portraits;
  store: Store;
  tick(k: Tick): void;
  menu(): void;
  book(k: EnemyId): void;
}

interface Item {
  el: HTMLButtonElement;
  cost: number;
  can: () => boolean;
  act: () => void;
  show: () => void;
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag: string, a: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v));
  return e;
};
const arcAt = (u: number): [number, number] => [150 - 122 * Math.cos(Math.PI * u), 72 - 54 * Math.sin(Math.PI * u)];

const rowsEl = (rows: readonly Row[]): HTMLElement =>
  h('div', { class: 'rows' }, rows.map((r) => h('div', { class: 'row' }, icon(r.icon), h('span', null, r.label), h('b', null, r.now, r.next ? h('em', null, ` → ${r.next}`) : null))));

/** Everything drawn over the battle. */
export class Hud implements Listener {
  readonly root = h('div', { class: 'hud' });
  private n: Night;
  private host: HudHost;
  private lives = h('b');
  private gold = h('b');
  private purse: HTMLElement;
  private wave = h('b');
  private line = h('span');
  private dialDone: SVGElement;
  private dialMark: SVGElement;
  private ticks: SVGElement[] = [];
  private speed: HTMLButtonElement;
  private speedAt = 0;
  private pause: HTMLButtonElement;
  private powers = new Map<PowerId, { el: HTMLButtonElement; fill: HTMLElement; left: HTMLElement }>();
  private heroEl: HTMLElement | null = null;
  private heroPic: HTMLButtonElement | null = null;
  private heroHp = h('i');
  private heroLv = h('b');
  private heroXp = h('i', { class: 'xp' });
  private heroBack = h('span', { class: 'back' });
  private ult: { el: HTMLButtonElement; left: HTMLElement } | null = null;
  private next = h('div', { class: 'next' });
  private nextFoes = h('div', { class: 'foes' });
  private nextBtn: HTMLButtonElement;
  private nextTxt = h('span');
  private nextWave = -1;
  /** The corners that belong to the hero, the powers and the next wave: left, top, right. */
  /** Panels along the top and the bottom, which markers on the map must not cover. */
  private taken: { top: DOMRect[]; low: DOMRect[] } = { top: [], low: [] };
  private takenT = 0;
  private low = h('div', { class: 'low' });
  private gongs: { road: number; el: HTMLElement; btn: HTMLButtonElement; left: HTMLElement; list: HTMLElement }[] = [];
  private ring = h('div', { class: 'ring' });
  private card = h('div', { class: 'card frame-dark' });
  private items: Item[] = [];
  private armed = -1;
  private ringKey = '';
  private look = h('div', { class: 'look frame-dark' });
  private lookKey = '';
  private lookHp = h('i');
  private lookNum = h('span');
  private toasts = h('div', { class: 'toasts' });
  private shout = h('div', { class: 'shout' });
  private shouts: { big: string; small: string; mark: string; hot: boolean }[] = [];
  private shoutT = 0;
  private boss = h('div', { class: 'boss' });
  private bossHp = h('i');
  private bossId = 0;
  private bubble = h('div', { class: 'bubble' });
  private bubbleT = 0;
  private quipT = 12;
  private priceTag = h('div', { class: 'price' });
  private hurt = h('div', { class: 'hurt' });
  private paused = h('div', { class: 'paused' });
  private aimTip = h('div', { class: 'aimtip frame-dark' });
  private back = h('div', { class: 'rewind frame-dark' });
  private hint = h('div', { class: 'hint frame-paper' });
  private hintId = '';
  private hintT = 0;
  private em = 16;
  private dead = false;

  constructor(n: Night, host: HudHost) {
    this.n = n;
    this.host = host;
    const s = n.s, btn = (id: IconId, label: string, f: () => void, cls = ''): HTMLButtonElement => h('button', { class: `rb ${cls}`, 'aria-label': label, title: label, type: 'button', on: { click: f } }, icon(id));

    // Lanterns left and coins.
    this.purse = h('div', { class: 'purse frame-dark' },
      h('div', { class: 'lives', title: tr('Lanterns left', '剩余灯笼') }, icon('lamp'), this.lives),
      h('div', { class: 'gold', title: tr('Coins', '铜钱') }, icon('coin'), this.gold));

    // The night as an arc.
    const dial = svg('svg', { viewBox: '0 0 300 100', class: 'arc', 'aria-hidden': 'true' }), pts: string[] = [];
    dial.append(svg('path', { class: 'plaque', d: 'M7 -12V74A16 16 0 0 1 23 90H277A16 16 0 0 1 293 74V-12Z' }), svg('path', { class: 'plaque-in', d: 'M12 -12V71A19 19 0 0 1 28 85H272A19 19 0 0 1 288 71V-12' }));
    for (let i = 0; i <= 40; i++) pts.push(arcAt(i / 40).map((v) => v.toFixed(1)).join(' '));
    const d = `M${pts.join('L')}`;
    dial.append(svg('path', { d, class: 'track' }));
    this.dialDone = svg('path', { d, class: 'done', pathLength: 1 });
    dial.append(this.dialDone);
    let sum = 0;
    s.watches.forEach((w, i) => {
      const [x, y] = arcAt((0.55 + (4.05 * sum) / s.waves.length) / 6), g = svg('g', { class: 'watch', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
      g.append(svg('circle', { r: 9.5 }));
      const t = svg('text', { y: 4.6, 'text-anchor': 'middle' });
      t.textContent = WATCH_MARKS[i]!;
      g.append(t);
      dial.append(g);
      this.ticks.push(g);
      sum += w;
    });
    this.dialMark = svg('g', { class: 'mark' });
    const sun = svg('g', { class: 'sun' });
    sun.append(svg('circle', { r: 9 }));
    for (let i = 0; i < 8; i++) sun.append(svg('path', { d: 'M-2 -12L0 -16.500L2 -12z', transform: `rotate(${i * 45})` }));
    const moon = svg('g', { class: 'moon' });
    moon.append(svg('circle', { r: 10 }), svg('path', { d: 'M-3 -4a2 2 0 1 0 .1 0M3 2a2.600 2.600 0 1 0 .1 0M4 -5.500a1.200 1.200 0 1 0 .1 0' }));
    this.dialMark.append(sun, moon);
    dial.append(this.dialMark);

    this.speed = h('button', { class: 'rb speed', type: 'button', 'aria-label': tr('Speed', '速度'), title: `${tr('Speed', '速度')} (F)`, on: { click: () => this.cycleSpeed() } });
    this.pause = btn('pause', `${tr('Pause', '暂停')} (${tr('space', '空格')})`, () => this.togglePause());
    this.boss.append(h('span'), h('div', { class: 'bar' }, this.bossHp));

    // Powers.
    const pw = h('div', { class: 'powers' });
    s.powers.forEach((p, i) => {
      const fillEl = h('i', { class: 'fill' }), left = h('span', { class: 'left' });
      const el = h('button', { class: `lamp-btn p-${p}`, type: 'button', 'aria-label': `${tx(POWERS[p].name)}. ${tx(POWERS[p].desc)}`, title: `${tx(POWERS[p].name)} (${i + 1})\n${tx(POWERS[p].desc)}`, on: { click: () => this.power(p) } },
        h('span', { class: 'body' }, fillEl, host.pics.el(POWER_PICS[p]), left), h('span', { class: 'name' }, tx(POWERS[p].name)), h('kbd', null, String(i + 1)));
      this.powers.set(p, { el, fill: fillEl, left });
      pw.append(el);
    });

    // Hero.
    if (s.hero) {
      const k = s.hero.hero, d2 = HEROES[k];
      this.heroPic = h('button', { class: 'face', type: 'button', 'aria-label': tr(`Move ${d2.name[0]}`, `移动${d2.name[1]}`), title: `${tx(d2.name)} (H)`, on: { click: () => this.pickHero() } }, this.heroXp, host.pics.el(`bust:${k}`), this.heroLv, this.heroBack);
      const left = h('span', { class: 'left' });
      const u = h('button', { class: 'ult', type: 'button', 'aria-label': `${tx(d2.ult.name)}. ${tx(d2.ult.desc)}`, title: `${tx(d2.ult.name)} (Q)\n${tx(d2.ult.desc)}`, on: { click: () => this.useUlt() } }, h('span', { class: 'brush' }, ULT_MARKS[k]), left, h('span', { class: 'name' }, tx(d2.ult.name)));
      this.ult = { el: u, left };
      this.heroEl = h('div', { class: 'hero' }, this.heroPic, h('div', { class: 'hp' }, this.heroHp), u);
    }

    this.nextBtn = h('button', { class: 'btn call', type: 'button', on: { click: () => this.call() } }, h('span', null, tr('Call now', '提前开始')), h('em'));
    this.next.append(h('div', { class: 'top' }, h('span', null, tr('Next wave', '下一波')), this.nextTxt), this.nextFoes, this.nextBtn);

    put(this.low, this.heroEl, pw);
    this.root.append(
      this.hurt, this.paused, this.priceTag, this.bubble,
      this.purse,
      h('div', { class: 'dial' }, dial as unknown as Node, h('div', { class: 'what' }, this.wave, this.line), this.boss),
      h('div', { class: 'tools' },
        btn('rewind', tr('Go back to an earlier wave', '回到之前的波次'), () => this.toggleBack(), 'back-btn'), this.speed, this.pause, btn('menu', `${tr('Menu', '菜单')} (Esc)`, () => host.menu())),
      this.back, this.low, this.next, this.toasts, this.look, this.ring, this.card, this.aimTip, this.hint, this.shout);
    put(this.paused, h('b', null, tr('Paused', '已暂停')), h('span', null, tr('You can still give orders.', '暂停时也能下命令。')));
    this.update(0);
  }

  // Buttons -----------------------------------------------------------------

  cycleSpeed(): void {
    this.n.speed = this.n.speed === 1 ? 2 : this.n.speed === 2 ? 3 : 1;
    this.host.tick('tap');
  }
  togglePause(on = !this.n.paused): void {
    if (this.n.s.over) return;
    this.n.paused = on;
    this.host.tick('tap');
  }
  power(p: PowerId): void {
    const { n } = this;
    if (n.s.over) return;
    if (n.s.cds[p] > 0) {
      this.host.tick('no');
      const b = this.powers.get(p);
      if (b) kick(b.el, 'shakeit');
      return;
    }
    const on = n.aiming?.k === 'power' && n.aiming.p === p;
    n.aim(on ? null : { k: 'power', p });
    this.host.tick(on ? 'close' : 'aim');
  }
  pickHero(): void {
    const { n } = this, on = n.aiming?.k === 'hero';
    if (!n.s.hero || n.s.hero.st === 'down') return this.host.tick('no');
    n.aim(on ? null : { k: 'hero' });
    this.host.tick(on ? 'close' : 'aim');
  }
  useUlt(): void {
    const ok = this.n.ult();
    if (!ok) {
      this.host.tick('no');
      if (this.ult) kick(this.ult.el, 'shakeit');
    }
  }
  call(): void {
    const { n } = this;
    if (n.order({ c: 'call' })) this.host.tick('gong');
    else this.host.tick('no');
  }
  /** Looking at the past stops the clock. Closing it without a choice puts things as they were. */
  private wasPaused = false;
  private toggleBack(on = !this.back.classList.contains('on')): void {
    if (on === this.back.classList.contains('on')) return;
    if (on) {
      this.wasPaused = this.n.paused;
      this.fillBack();
    } else this.n.paused = this.wasPaused;
    flag(this.back, 'on', on);
    this.host.tick(on ? 'open' : 'close');
  }
  private fillBack(): void {
    const { n } = this;
    n.paused = true;
    put(this.back,
      h('header', null, h('b', null, tr('Turn back the night', '时光倒流')), h('button', { class: 'rb small', type: 'button', 'aria-label': tr('Close', '关闭'), on: { click: () => this.toggleBack() } }, icon('close'))),
      h('p', null, tr('Go back to just before a wave. Everything after it never happened.', '回到某一波开始之前，之后发生的事都不算数。')),
      h('div', { class: 'moments' }, n.sim.history.map((m, i) => h('button', { class: 'moment', type: 'button', on: { click: () => {
        n.back(i);
        this.reset();
        flag(this.back, 'on', false);
        this.host.store.d.totals.rewinds++;
        this.host.tick('open');
      } } }, h('b', null, m.wave === 0 ? tr('Start', '开始') : String(m.wave + 1)), h('span', null, icon('lamp'), String(m.lives)), h('span', null, icon('coin'), num(m.gold))))));
  }
  /** After going back in time. */
  reset(): void {
    this.bossId = 0;
    this.shouts.length = 0;
    this.nextWave = -1;
    this.ringKey = this.lookKey = '';
  }

  /** Close whatever is open. False if nothing was. */
  escape(): boolean {
    const { n } = this;
    if (this.back.classList.contains('on')) {
      this.toggleBack(false);
      return true;
    }
    if (n.aiming || n.open || n.looking) {
      n.aim(null);
      this.host.tick('close');
      return true;
    }
    return false;
  }

  /** The map was pressed. `was`: a menu was open before. */
  pressed(ok: boolean, was: boolean): void {
    this.toggleBack(false);
    for (const g of this.gongs) flag(g.list, 'on', false);
    if (!ok) this.host.tick('no');
    else if (was && !this.n.open) this.host.tick('close');
    else if (this.n.looking || this.n.aiming) this.host.tick('tap');
  }

  key(k: string): boolean {
    const { n } = this;
    if (n.open) {
      const i = Number(k) - 1, it = this.items[i];
      if (it) {
        this.choose(i, true);
        return true;
      }
      if (k === 'enter' && this.armed >= 0) {
        this.choose(this.armed, true);
        return true;
      }
      const t = n.open.k === 'tower' ? n.sim.tower(n.open.id) : undefined;
      if (t && k === 'u') {
        this.order({ c: 'up', id: t.id });
        return true;
      }
      if (t && (k === 'delete' || k === 'backspace')) {
        this.order({ c: 'sell', id: t.id }, 'close');
        n.close();
        return true;
      }
    }
    switch (k) {
      case ' ': this.togglePause(); return true;
      case 'f': this.cycleSpeed(); return true;
      case 'n': this.call(); return true;
      case 'h': this.pickHero(); return true;
      case 'q': this.useUlt(); return true;
      case 'r': this.toggleBack(); return true;
      case '1': case '2': case '3': {
        const p = n.s.powers[Number(k) - 1];
        if (p) this.power(p);
        return !!p;
      }
      default: return false;
    }
  }

  // The ring around a tower or an empty plot ----------------------------------

  private item(o: { a: number; cls: string; kids: (Node | null)[]; cost?: number; label: string; can?: () => boolean; act: () => void; show: () => void; sure?: boolean }): void {
    const i = this.items.length, cost = o.cost ?? 0;
    const el = h('button', { class: `it ${o.cls}`, type: 'button', 'aria-label': o.label, on: {
      click: () => this.choose(i, !this.n.touch && !o.sure),
      pointerenter: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') this.arm(i);
      },
      pointerleave: (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && this.armed === i) this.arm(-1);
      },
    } }, ...o.kids.filter((k) => k !== null), cost > 0 ? h('span', { class: 'cost' }, icon('coin'), String(cost)) : null);
    const r = 5.1;
    el.style.left = `${(Math.cos(o.a) * r).toFixed(2)}em`;
    el.style.top = `${(Math.sin(o.a) * r).toFixed(2)}em`;
    el.style.setProperty('--i', String(i));
    this.items.push({ el, cost, can: o.can ?? (() => true), act: o.act, show: o.show });
    this.ring.append(el);
  }
  private arm(i: number): void {
    if (this.armed === i) return;
    this.armed = i;
    this.items.forEach((q, k) => flag(q.el, 'armed', k === i));
    this.n.preview = null;
    if (i >= 0) this.items[i]!.show();
    else this.base();
  }
  /** Press on a ring item. The first press shows it, the second does it (one press is enough with a mouse). */
  private choose(i: number, now: boolean): void {
    const it = this.items[i];
    if (!it) return;
    if (!now && this.armed !== i) {
      this.arm(i);
      this.host.tick('card');
      return;
    }
    if (!it.can() || (it.cost > 0 && this.n.s.gold < it.cost)) {
      this.arm(i);
      kick(it.el, 'shakeit');
      if (it.cost > this.n.s.gold) kick(this.purse, 'poor');
      this.host.tick('no');
      return;
    }
    it.act();
  }
  private order(c: Command, sound: Tick = 'buy'): void {
    this.host.tick(this.n.order(c) ? sound : 'no');
  }

  private base(): void {
    const { n } = this;
    if (n.open?.k === 'tower') {
      const t = n.sim.tower(n.open.id);
      if (t) this.showTower(t);
    } else flag(this.card, 'on', false);
  }
  private setCard(...kids: Parameters<typeof put>[1][]): void {
    put(this.card, ...kids);
    flag(this.card, 'on', true);
  }
  private showTower(t: Tower, up?: { k: TowerId; lv: number; m: MasteryId | null }): void {
    const { n } = this, v = up ?? t, title = towerName(v);
    const pips = h('span', { class: 'pips' }, [1, 2, 3].map((i) => h('i', { class: i <= (v.m ? 3 : v.lv) ? 'on' : '' })), v.m ? h('i', { class: 'top on' }) : null);
    this.setCard(
      h('header', null, h('b', null, title), pips),
      h('p', null, towerLine(v)),
      rowsEl(towerRows(n.sim, t, up)),
      up ? null : h('footer', null, h('span', null, tr('Damage done ', '造成伤害 '), h('b', null, num(t.dealt))), h('span', null, icon('skull'), h('b', null, String(t.kills)))));
  }
  private showNew(k: TowerId): void {
    const v = { k, lv: 1, m: null } as const;
    this.n.preview = v;
    this.setCard(h('header', null, h('b', null, towerName(v))), h('p', null, towerLine(v)), rowsEl(towerRows(this.n.sim, v)));
  }

  private buildRing(): void {
    const { n, host } = this, S = n.sim, open = n.open;
    this.items = [];
    this.armed = -1;
    this.ring.replaceChildren(h('i', { class: 'halo' }));
    n.preview = null;
    flag(this.card, 'on', false);
    if (!open) return;
    if (open.k === 'plot') {
      const list = TOWER_IDS.filter((k) => !S.s.ban.includes(k));
      list.forEach((k, i) => {
        const a = -Math.PI / 2 + ((i - (list.length - 1) / 2) * Math.PI * 2) / Math.max(5, list.length);
        this.item({
          a, cls: 'tow', kids: [host.pics.el(`tower:${k}1`)], cost: S.buildCost(k), label: `${towerName({ k, m: null })}, ${S.buildCost(k)}`,
          act: () => {
            this.order({ c: 'build', plot: open.i, k });
            n.close();
          }, show: () => this.showNew(k),
        });
      });
      return;
    }
    const t = S.tower(open.id);
    if (!t) return n.close();
    const up = S.upCost(t), ms = n.masteriesOf(t);
    if (up) {
      const v = { k: t.k, lv: t.lv + 1, m: null };
      this.item({
        a: -Math.PI / 2, cls: 'tow up', kids: [host.pics.el(towerPic(v)), h('span', { class: 'plus' }, icon('up'))], cost: up, label: `${tr('Upgrade', '升级')}, ${up}`,
        act: () => this.order({ c: 'up', id: t.id }), show: () => {
          n.preview = v;
          this.showTower(t, v);
        },
      });
    } else if (ms.length) ms.forEach((m, i) => {
      const v = { k: t.k, lv: 3, m };
      this.item({
        a: -Math.PI / 2 + (i ? 0.62 : -0.62), cls: 'tow gold', kids: [host.pics.el(`tower:${m}`)], cost: S.masterCost(m), label: `${tx(MASTERIES[m].name)}, ${S.masterCost(m)}`,
        act: () => this.order({ c: 'master', id: t.id, m }), show: () => {
          n.preview = v;
          this.showTower(t, v);
        },
      });
    });
    else if (t.m) for (const i of [0, 1] as const) {
      const m = t.m, sk = MASTERIES[m].skills[i], cost = S.skillCost(t, i), max = sk.cost.length;
      this.item({
        a: -Math.PI / 2 + (i ? 0.62 : -0.62), cls: `skill${cost ? '' : ' full'}`, cost: cost ?? 0, label: tx(sk.name), can: () => cost !== null,
        kids: [h('span', { class: 'brush' }, SKILL_MARKS[m][i]), h('span', { class: 'lv' }, Array.from({ length: max }, (_, q) => h('i', { class: q < t.sk[i] ? 'on' : '' })))],
        act: () => this.order({ c: 'skill', id: t.id, i }),
        show: () => this.setCard(h('header', null, h('b', null, tx(sk.name)), h('span', { class: 'lvl' }, `${t.sk[i]}/${max}`)),
          t.sk[i] > 0 ? h('p', { class: cost ? 'was' : '' }, skillText(m, i, t.sk[i] - 1)) : null, cost ? h('p', { class: 'now' }, skillText(m, i, t.sk[i])) : null),
      });
    }
    else {
      const lv = t.lv < 3 ? tr('More levels open up in later nights.', '更高等级会在后面的关卡开放。') : tr('Masteries open up in later nights.', '精通会在后面的关卡开放。');
      this.item({ a: -Math.PI / 2, cls: 'locked', kids: [icon('lock')], label: tr('Not yet available', '尚未开放'), can: () => false, act: () => {}, show: () => this.setCard(h('header', null, h('b', null, tr('Not yet', '尚未开放'))), h('p', null, lv)) });
    }
    if (t.k === 'guard') this.item({
      a: Math.PI * 0.86, cls: 'small', kids: [icon('flag')], label: tr('Move the rally flag', '移动集结旗'), act: () => {
        n.aim({ k: 'rally', id: t.id });
        host.tick('aim');
      }, show: () => this.setCard(h('header', null, h('b', null, tr('Rally flag', '集结旗'))), h('p', null, tr('Choose where the fighters stand.', '选择武师守在哪里。'))),
    });
    else if (canAim(t)) this.item({
      a: Math.PI * 0.86, cls: 'small', kids: [icon('aim')], label: tr('Who to aim at', '优先目标'), act: () => {
        this.order({ c: 'aim', id: t.id, aim: AIMS[(AIMS.indexOf(t.aim) + 1) % AIMS.length]! }, 'tap');
        this.items[this.armed]?.show();
      }, show: () => this.setCard(h('header', null, h('b', null, tr('Aims at', '优先攻击')), h('span', { class: 'lvl' }, tx(AIM_TEXT[t.aim]))), h('p', null, tr('Press to change: first, last, strongest, weakest, nearest.', '点击切换：最前、最后、最强、最弱、最近。'))),
    });
    this.item({
      a: Math.PI * 0.14, cls: 'small sell', sure: true, kids: [icon('sell'), h('span', { class: 'refund' }, `+${S.refund(t)}`)], label: `${tr('Sell for', '出售')} ${S.refund(t)}`, act: () => {
        this.order({ c: 'sell', id: t.id }, 'close');
        n.close();
      }, show: () => this.setCard(h('header', null, h('b', null, tr('Sell', '出售')), h('span', { class: 'lvl' }, `+${S.refund(t)}`)), h('p', null, t.fresh ? tr('Full price back: no wave has started since you built it.', '全额退款：建好之后还没有新的一波开始。') : tr('Gives back 70% of what you paid. Press twice to sell.', '退回花费的 70%。连按两次确认。'))),
    });
    this.showTower(t);
  }

  private placeRing(): void {
    const { n } = this, o = n.open;
    const t = o?.k === 'tower' ? n.sim.tower(o.id) : undefined;
    const key = !o ? '' : o.k === 'plot' ? `p${o.i}` : t ? `t${t.id}:${t.lv}:${t.m}:${t.sk}:${t.fresh}:${n.s.cap}` : '';
    if (key !== this.ringKey) {
      const had = this.ringKey;
      this.ringKey = key;
      this.buildRing();
      flag(this.ring, 'on', key !== '');
      flag(this.root, 'ringed', key !== '');
      if (key) {
        kick(this.ring, 'pop');
        if (!had) this.host.tick('open');
      }
    }
    if (!o) {
      flag(this.card, 'on', false);
      return;
    }
    const W = innerWidth, H = innerHeight, e = this.em, [x, z] = o.k === 'plot' ? n.sim.level.plots[o.i]! : [t?.x ?? 0, t?.y ?? 0];
    const p = n.at(x, z, o.k === 'plot' ? 0.2 : 1), R = 7.3 * e, px = clamp(p.x, R, W - R), py = clamp(p.y, R + 1.5 * e, H - R);
    css(this.ring, 'transform', `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`);
    // The card goes to whichever side has room, or to the foot of a narrow screen.
    const cw = this.card.offsetWidth || 15 * e, ch = this.card.offsetHeight || 12 * e, tall = W < H;
    flag(this.card, 'foot', tall);
    if (tall) css(this.card, 'transform', py > H * 0.56 ? `translate(${((W - cw) / 2).toFixed(1)}px, ${(6.5 * e).toFixed(1)}px)` : `translate(${((W - cw) / 2).toFixed(1)}px, ${(H - ch - 8.6 * e).toFixed(1)}px)`);
    else {
      const right = px + R + cw + 8 < W;
      css(this.card, 'transform', `translate(${(right ? px + R + 0.5 * e : px - R - cw - 0.5 * e).toFixed(1)}px, ${clamp(py - ch / 2, 4.5 * e, H - ch - 0.6 * e).toFixed(1)}px)`);
    }
    for (const it of this.items) flag(it.el, 'poor', it.cost > n.s.gold);
  }

  // Each frame --------------------------------------------------------------

  update(real: number): void {
    if (this.dead) return;
    const { n } = this, s = n.s, S = n.sim;
    this.em = parseFloat(getComputedStyle(this.root).fontSize) || 16;
    say(this.lives, s.lives);
    say(this.gold, num(s.gold));
    // The arc of the night.
    const u = clamp(S.hour() / 6, 0, 1), [mx, my] = arcAt(u);
    this.dialMark.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)})`);
    this.dialMark.classList.toggle('day', S.hour() < 1.3 || S.hour() > 4.95);
    this.dialDone.setAttribute('stroke-dasharray', `${u.toFixed(3)} 1`);
    this.ticks.forEach((t, i) => {
      t.classList.toggle('on', s.watch > i);
      t.classList.toggle('here', s.watch === i + 1);
    });
    const endless = s.mode === 'endless';
    say(this.wave, s.wave === 0 ? tr('Before nightfall', '入夜之前') : endless ? `${tr('Wave', '第')} ${s.wave}${tr('', ' 波')}` : `${tr('Wave', '第')} ${s.wave}/${s.waves.length}${tr('', ' 波')}`);
    say(this.line, s.over ? '' : s.sun > 0 ? tr('The sun is up!', '太阳出来了！') : s.dawn >= 0 ? `${tr('Cockcrow in', '离鸡鸣还有')} ${clockText(s.dawn)}` : tx(WATCHES[s.watch] ?? WATCHES[0]!));
    flag(this.root, 'dawning', s.dawn >= 0);
    // Tools.
    if (this.speedAt !== n.speed) {
      this.speedAt = n.speed;
      put(this.speed, icon(n.speed === 1 ? 'play' : n.speed === 2 ? 'fast' : 'fast3'));
    }
    flag(this.speed, 'on', n.speed > 1);
    flag(this.pause, 'on', n.paused);
    flag(this.paused, 'on', n.paused && !s.over);
    // Powers.
    for (const [k, b] of this.powers) {
      const cd = s.cds[k], of = POWERS[k].cd * s.mods.powerCd;
      css(b.fill, '--p', (1 - clamp(cd / of, 0, 1)).toFixed(3));
      flag(b.el, 'ready', cd <= 0);
      flag(b.el, 'on', n.aiming?.k === 'power' && n.aiming.p === k);
      say(b.left, cd > 0 ? String(Math.ceil(cd)) : '');
    }
    this.drawHero();
    this.drawNext();
    this.placeRing();
    this.drawLook();
    this.drawSmall(real);
    this.drawBoss();
    this.drawHint(real);
  }

  private drawHero(): void {
    const { n } = this, q = n.s.hero;
    if (!q || !this.heroEl || !this.heroPic || !this.ult) return;
    const down = q.st === 'down', d = HEROES[q.hero];
    css(this.heroHp, 'width', `${((q.hp / q.max) * 100).toFixed(1)}%`);
    say(this.heroLv, q.lv);
    const a = q.lv > 1 ? HERO_XP[q.lv - 2]! : 0, b = q.lv < HERO_MAX ? HERO_XP[q.lv - 1]! : a + 1;
    css(this.heroXp, '--p', q.lv >= HERO_MAX ? '1' : clamp((q.xp - a) / (b - a), 0, 1).toFixed(3));
    flag(this.heroEl, 'down', down);
    say(this.heroBack, down ? String(Math.ceil(q.backT)) : '');
    flag(this.heroPic, 'on', n.aiming?.k === 'hero');
    css(this.ult.el, '--p', (1 - clamp(q.ult / d.ult.cd, 0, 1)).toFixed(3));
    flag(this.ult.el, 'ready', q.ult <= 0 && !down);
    flag(this.ult.el, 'on', n.aiming?.k === 'ult');
    say(this.ult.left, q.ult > 0 ? String(Math.ceil(q.ult)) : '');
  }

  private foeChips(road: number | null): HTMLElement[] {
    const list = this.n.sim.peek(), out: { e: EnemyId; n: number }[] = [];
    for (const g of list) {
      if (road !== null && g.p !== road) continue;
      const o = out.find((q) => q.e === g.e);
      if (o) o.n += g.n;
      else out.push({ e: g.e, n: g.n });
    }
    return out.map((g) => h('button', { class: `chip${ENEMIES[g.e].boss ? ' boss-chip' : ''}`, type: 'button', title: tx(ENEMIES[g.e].name), 'aria-label': `${tx(ENEMIES[g.e].name)} × ${g.n}`, on: { click: (e: MouseEvent) => {
      e.stopPropagation();
      this.host.book(g.e);
    } } }, this.host.pics.el(`foe:${g.e}`), h('b', null, `×${g.n}`)));
  }

  private drawNext(): void {
    const { n } = this, s = n.s, S = n.sim, more = s.wave < s.waves.length && !s.over;
    if (this.nextWave !== s.wave) {
      this.nextWave = s.wave;
      put(this.nextFoes, more ? this.foeChips(null) : []);
      for (const g of this.gongs) g.el.remove();
      this.gongs = [];
      if (more) for (const road of new Set(S.peek().map((g) => Math.min(g.p, S.paths.length - 1)))) {
        const left = h('span', { class: 'left' }), list = h('div', { class: 'list frame-dark' }, h('div', { class: 'foes' }, this.foeChips(road)), h('small', null, tr('Tap again to call them', '再点一次，提前开始')));
        const b = h('button', { class: 'disc', type: 'button', 'aria-label': tr('Call the next wave', '提前开始下一波'), on: { click: () => {
          if (n.touch && !list.classList.contains('on')) {
            for (const g of this.gongs) flag(g.list, 'on', g.list === list);
            this.host.tick('card');
          } else this.call();
        } } }, icon('skull'), left);
        const el = h('div', { class: 'gong' }, b, list);
        this.gongs.push({ road, el, btn: b, left, list });
        this.root.append(el);
      }
    }
    flag(this.next, 'on', more);
    if (!more) return;
    const first = s.wave === 0, bonus = S.callBonus();
    say(this.nextTxt, first ? '' : `${Math.ceil(s.nextT)} s`);
    say(this.nextBtn.firstElementChild!, first ? tr('Let the night begin', '开始守夜') : tr('Call now', '提前开始'));
    say(this.nextBtn.lastElementChild!, bonus > 0 ? `+${bonus}` : '');
    flag(this.nextBtn, 'first', first);
    const W = innerWidth, H = innerHeight, e = this.em, m = 2.9 * e;
    if (this.takenT-- <= 0) {
      this.takenT = 30;
      const at = (q: Element): DOMRect => q.getBoundingClientRect();
      this.taken = { top: [...this.root.querySelectorAll('.purse, .dial, .tools')].map(at), low: [this.low, this.next].map(at) };
    }
    for (const g of this.gongs) {
      const p = S.paths[g.road]!;
      let x = 0, y = 0;
      for (let i = 0; i < p.xs.length; i += 6) {
        const q = n.at(p.xs[i]!, p.ys[i]!, 0.9);
        x = q.x;
        y = q.y;
        if (x > m && x < W - m && y > m + 3.4 * e && y < H - m - 2 * e) break;
      }
      x = clamp(x, m, W - m);
      y = clamp(y, m + 3.4 * e, H - m - 2 * e);
      const over = (r: DOMRect): boolean => x > r.left - 2.2 * e && x < r.right + 2.2 * e;
      for (const r of this.taken.top) if (over(r)) y = Math.max(y, r.bottom + 2.4 * e);
      for (const r of this.taken.low) if (over(r)) y = Math.min(y, r.top - 2.7 * e);
      css(g.el, 'transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`);
      css(g.btn, '--p', first ? '1' : clamp(1 - s.nextT / s.nextOf, 0, 1).toFixed(3));
      flag(g.el, 'first', first);
      flag(g.el, 'soon', !first && s.nextT < 5);
      flag(g.el, 'left-side', x > W * 0.6);
      flag(g.el, 'low-side', y < H * 0.3);
      say(g.left, !first && s.nextT < 10 ? String(Math.ceil(s.nextT)) : '');
    }
  }

  private drawLook(): void {
    const { n } = this, S = n.sim, id = n.looking, e = id ? S.enemy(id) : undefined, m = id && !e ? S.man(id) : undefined;
    const hidden = e?.k === 'skin' && !e.seen, armor = e ? ENEMIES[e.k].armor * (1 - (e.shredT > 0 ? e.shred : 0)) : 0, key = e ? `e${e.id}${hidden}${grade(armor)}` : m ? `m${m.id}` : '';
    if (key !== this.lookKey) {
      this.lookKey = key;
      flag(this.look, 'on', key !== '');
      if (e) {
        const d = ENEMIES[e.k];
        put(this.look, hidden ? h('i', { class: 'pic q' }, '?') : this.host.pics.el(`foe:${e.k}`),
          h('div', null, h('b', null, hidden ? tr('A neighbour?', '邻居？') : tx(d.name)), h('div', { class: 'bar' }, this.lookHp, this.lookNum),
            h('p', null, hidden ? tr('Walks oddly.', '走路的样子有点怪。') : `${tr('Armour', '护甲')} ${grade(armor)} · ${tr('Magic resist', '法抗')} ${grade(d.resist)}`),
            hidden ? null : h('p', { class: 'dim' }, d.traits.map((t) => tx(t)).join(' · '))),
          hidden ? null : h('button', { class: 'rb small', type: 'button', 'aria-label': tr('More', '详情'), on: { click: () => this.host.book(e.k) } }, icon('info')));
      } else if (m) {
        put(this.look, this.host.pics.el(m.k === 'hero' ? `hero:${n.s.hero!.hero}` : `man:${m.k}`),
          h('div', null, h('b', null, manName(m)), h('div', { class: 'bar ours' }, this.lookHp, this.lookNum), h('p', null, `${tr('Damage', '伤害')} ${Math.round(m.lo)}–${Math.round(m.hi)} · ${tr('Armour', '护甲')} ${grade(m.armor)}`)));
      }
    }
    const o = e ?? m;
    if (o) {
      css(this.lookHp, 'width', `${((o.hp / o.max) * 100).toFixed(1)}%`);
      say(this.lookNum, `${num(Math.max(0, o.hp))} / ${num(o.max)}`);
    } else if (id) n.looking = 0;
  }

  /** Price of a cold lamp post, the hero's words, the big announcements. */
  private drawSmall(real: number): void {
    const { n } = this, s = n.s, p = n.hover;
    const show = p?.k === 'post' && !n.aiming && !n.open && !n.touch;
    flag(this.priceTag, 'on', show);
    if (show) {
      const q = s.posts[p.i]!, at = n.at(q.x, q.y, 2.3), c = n.sim.postCost(p.i);
      put(this.priceTag, h('span', null, tr('Light it', '点灯')), icon('coin'), h('b', null, String(c)));
      flag(this.priceTag, 'poor', c > s.gold);
      css(this.priceTag, 'transform', `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`);
    }
    const a = n.aiming;
    flag(this.aimTip, 'on', a !== null);
    if (a) {
      const t = a.k === 'power' ? tx(POWERS[a.p].name) : a.k === 'ult' ? tx(HEROES[s.hero!.hero].ult.name) : a.k === 'rally' ? tr('Rally flag', '集结旗') : tx(HEROES[s.hero!.hero].name);
      const w = a.k === 'hero' ? tr('Tap where to go', '点选要去的地方') : a.k === 'rally' ? tr('Tap a spot on the road', '点选路上的位置') : a.k === 'power' && a.p !== 'rain' ? tr('Tap the road', '点选道路') : tr('Tap where it should land', '点选落点');
      const key = `${t}|${w}`;
      if (this.aimTip.dataset['k'] !== key) {
        this.aimTip.dataset['k'] = key;
        put(this.aimTip, h('b', null, t), h('span', null, w), h('button', { class: 'rb small', type: 'button', 'aria-label': tr('Cancel', '取消'), on: { click: () => n.aim(null) } }, icon('close')));
      }
    }
    flag(this.root, 'aiming', a !== null);
    // Words of the hero.
    this.bubbleT -= real;
    this.quipT -= real * (n.paused ? 0 : 1);
    if (this.bubbleT > 0 && s.hero) {
      const at = n.at(s.hero.x, s.hero.y, 2.1);
      css(this.bubble, 'transform', `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`);
    } else flag(this.bubble, 'on', false);
    this.shoutT -= real;
    if (this.shoutT <= 0) {
      const next = this.shouts.shift();
      if (next) {
        put(this.shout, h('i', null, next.mark), h('b', null, next.big), next.small ? h('span', null, next.small) : null);
        flag(this.shout, 'hot', next.hot);
        kick(this.shout, 'go');
        this.shoutT = 2.5;
      }
    }
  }

  private drawBoss(): void {
    const { n } = this, b = this.bossId ? n.sim.enemy(this.bossId) : undefined;
    flag(this.boss, 'on', b !== undefined);
    flag(this.root, 'bossy', b !== undefined);
    if (!b) {
      this.bossId = n.s.enemies.find((e) => ENEMIES[e.k].boss && !e.made && !e.dead)?.id ?? 0;
      return;
    }
    say(this.boss.firstElementChild!, tx(ENEMIES[b.k].name));
    css(this.bossHp, 'width', `${((b.hp / b.max) * 100).toFixed(1)}%`);
  }

  quip(): void {
    const q = this.n.s.hero;
    if (!q || q.st === 'down' || this.quipT > 0) return;
    const list = HEROES[q.hero].quips;
    put(this.bubble, tx(list[Math.floor(Math.random() * list.length)]!));
    flag(this.bubble, 'on', true);
    this.bubbleT = 3.2;
    this.quipT = 26 + Math.random() * 20;
  }

  private call2(mark: string, big: string, small = '', hot = false): void {
    this.shouts.push({ mark, big, small, hot });
    if (this.shouts.length > 3) this.shouts.shift();
  }

  /** A painted band slides in with a face on it: a hero's big moment, or, from the other side, a boss. */
  private cut(pic: PicKey, mark: string, big: string, small: string, cls: string): void {
    for (const old of this.root.querySelectorAll('.cutin')) old.remove();
    const el = h('div', { class: `cutin ${cls}`, 'aria-hidden': 'true' }, h('div', { class: 'band' }, h('i', { class: 'rays' }), h('i', { class: 'mk' }, mark)), this.host.pics.el(pic, 'who'), h('div', { class: 'txt' }, h('span', null, small), h('b', { class: big.length > 13 ? 'long' : '' }, big)));
    el.addEventListener('animationend', (e) => {
      if (e.target === el) el.remove();
    });
    this.root.append(el);
  }

  private toast(k: EnemyId): void {
    const d = ENEMIES[k];
    const el = h('button', { class: 'toast frame-paper', type: 'button', on: { click: () => {
      el.remove();
      this.host.book(k);
    } } }, this.host.pics.el(`foe:${k}`), h('span', null, h('small', null, tr('New tonight', '新面孔')), h('b', null, tx(d.name)), h('span', null, tx(d.traits[0]!))));
    this.toasts.append(el);
    setTimeout(() => el.classList.add('out'), 6500);
    setTimeout(() => el.remove(), 7000);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
  }

  on(e: Ev): void {
    const s = this.n.s, seen = this.host.store.d.seen;
    switch (e.e) {
      case 'spawn': {
        const k = e.k as EnemyId;
        // Nobody announces the one who pretends to be a neighbour.
        if (!seen.includes(k) && k !== 'segment') {
          seen.push(k);
          this.host.store.save();
          if (k !== 'skin') {
            this.toast(k);
            this.host.tick('card');
          }
        }
        if (ENEMIES[k].boss && this.bossId !== e.id && !this.n.sim.enemy(e.id!)?.made) {
          this.bossId = e.id!;
          this.cut(`foe:${k}`, '凶', tx(ENEMIES[k].name), tx(ENEMIES[k].traits[0]!), 'foe');
        }
        break;
      }
      case 'reveal': if (this.host.store.d.told.includes('skin') === false) {
        this.host.store.d.told.push('skin');
        this.toast('skin');
      } break;
      case 'gold': case 'coin': kick(this.gold, 'bump'); break;
      case 'leak':
        kick(this.lives.parentElement!, 'bump');
        kick(this.hurt, 'go');
        break;
      case 'wave': if (s.waves.length === e.n && s.mode !== 'endless') this.call2('末', tr('The last wave', '最后一波'), tr('Hold until the rooster crows.', '撑到公鸡打鸣。')); break;
      case 'watch': if (s.mode === 'vigil' || s.mode === 'daily') this.call2(WATCH_MARKS[e.n! - 1] ?? '更', tx(WATCHES[e.n!] ?? WATCHES[1]!), tx(WATCH_LINES[e.n!] ?? WATCH_LINES[1]!)); break;
      case 'wind': this.call2('风', tr('The wind has blown out every post', '一阵大风，灯柱全灭了'), tr('Light them again for 10 coins each.', '每根 10 枚铜钱重新点亮。'), true); break;
      case 'sun': this.call2('日', tr('Cockcrow!', '鸡鸣！'), tr('The sun burns whatever is still on the road.', '阳光会烧掉路上剩下的一切。')); break;
      case 'herolv': if (this.heroPic) kick(this.heroPic, 'lvup'); break;
      case 'heroback': case 'manback': break;
      case 'cast': if (e.k?.endsWith('!') && s.hero) {
        const k = s.hero.hero, d = HEROES[k];
        this.cut(`bust:${k}`, ULT_MARKS[k], tx(d.ult.name), tx(d.name), `h-${k}`);
        this.quipT = Math.min(this.quipT, 4);
      } break;
      case 'power': kick(this.root, 'cast'); break;
      case 'end': break;
      default:
    }
    if ((e.e === 'wave' && Math.random() < 0.5) || (e.e === 'manback' && Math.random() < 0.04) || (e.e === 'post' && e.n === 0 && Math.random() < 0.3)) this.quip();
  }

  // Hints for the first nights ------------------------------------------------

  private drawHint(real: number): void {
    const { n, host } = this, s = n.s, told = host.store.d.told;
    this.hintT -= real;
    const list: { id: string; when: boolean; done: boolean; text: string; at?: readonly [number, number] }[] = host.store.d.settings.hints && s.mode === 'vigil' ? [
      { id: 'build', when: s.wave === 0 && s.towers.length === 0, done: s.towers.length > 0, text: tr('Tap a stone circle to build. Corners are good: the road passes twice.', '点石圈就能建塔。弯道旁边最好，敌人要经过两次。'), at: n.level.plots[4] },
      { id: 'call', when: s.wave === 0 && s.towers.length >= 2, done: s.wave > 0, text: tr('Ready? Strike the gong at the end of the road to begin the night.', '准备好了？敲响路口的锣，开始守夜。') },
      { id: 'light', when: s.wave >= 2 && s.posts.some((p) => !p.lit) && s.gold >= 40 && s.enemies.length > 0, done: s.tally.posts > 0, text: tr('Light a lamp post by the road (30 coins). Enemies standing in light take 20% more damage.', '花 30 铜钱点亮路边的灯柱。站在光里的敌人会多受 20% 伤害。'), at: (() => { const p = s.posts.find((q) => !q.lit); return p ? [p.x, p.y] as const : undefined; })() },
      { id: 'rain', when: s.wave >= 2 && s.enemies.length >= 4 && s.cds.rain <= 0, done: s.cds.rain > 0, text: tr('A crowd! Use Firecracker Rain, then tap the road in front of them.', '敌人成群了！选「爆竹雨」，再点它们前面的路。') },
      { id: 'up', when: s.wave >= 1 && s.towers.some((t) => t.lv === 1 && s.gold >= (n.sim.upCost(t) ?? 1e9)), done: s.towers.some((t) => t.lv > 1), text: tr('Tap a tower to upgrade it. One strong tower often beats two weak ones.', '点一座塔来升级。一座强塔往往胜过两座弱塔。') },
      { id: 'hero', when: s.wave >= 3 && s.hero !== null && s.hero.st !== 'down', done: s.hero?.going === true, text: tr('Tap your hero, then the road, to send them where help is needed.', '点英雄，再点路面，把英雄派到需要的地方。') },
    ] : [];
    const cur = list.find((q) => q.id === this.hintId);
    if (cur && (cur.done || (!cur.when && this.hintT <= 0))) {
      told.push(cur.id);
      host.store.save();
      this.hintId = '';
      this.hintT = 2.5;
      flag(this.hint, 'on', false);
    } else if (cur) {
      if (cur.at) n.view.beacon = cur.at;
    } else if (this.hintT <= 0) {
      const q = list.find((o) => o.when && !o.done && !told.includes(o.id));
      if (q) {
        this.hintId = q.id;
        this.hintT = 6;
        put(this.hint, icon('hand'), h('span', null, q.text), h('button', { class: 'rb small', type: 'button', 'aria-label': tr('Got it', '知道了'), on: { click: () => {
          told.push(q.id);
          host.store.save();
          this.hintId = '';
          this.hintT = 3;
          flag(this.hint, 'on', false);
        } } }, icon('close')));
        flag(this.hint, 'on', true);
        this.host.tick('card');
      }
    }
  }

  dispose(): void {
    this.dead = true;
    this.root.remove();
  }
}
