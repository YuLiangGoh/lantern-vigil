import { clamp } from '../core/math.ts';
import { ENEMIES } from '../data/enemies.ts';
import type { Biome, EnemyId } from '../data/types.ts';
import type { Listener, Night } from '../game/night.ts';
import type { Ev } from '../sim/types.ts';
import type { Tick } from '../ui/hud.ts';
import { bpmOf, compose, type Note, play, type SongId, voiceKey, VOICES } from './score.ts';
import { bell, boom, clapper, coins, cymbal, drum, finish, gong, hall, layer, paper, pluck, pop, rim, roar, rooster, run, squeak, thunder, type Wave, whoosh } from './tones.ts';

/** 32 kHz is plenty for these sounds and a third less work than 48. */
const SR = 32000;

const tail = (w: Wave): Wave => finish(w, SR, 0.9, 0.05);
/** Every effect: how to make it. */
export const EFFECTS = {
  tap: () => clapper(SR, 1500), no: () => layer(SR, 0.2, [[drum(SR, 140, 0.16, 0.5), 0, 1], [rim(SR), 0, 0.3]]), open: () => paper(SR, true), close: () => paper(SR, false, 2), card: () => paper(SR, true, 3),
  aim: () => pluck(SR, 880, { secs: 0.4, bright: 0.8, t60: 0.4 }), buy: () => coins(SR, 3), gongtap: () => gong(SR, 147, 2, -1.2, 0.5, 2),
  build: () => layer(SR, 0.9, [[clapper(SR, 520), 0, 0.9], [clapper(SR, 640), 0.09, 0.8], [clapper(SR, 540), 0.18, 1], [bell(SR, 784, 0.6), 0.27, 0.5]]),
  up: () => run(SR, [587, 740, 880, 1175], 0.06, 0.5), master: () => layer(SR, 2.4, [[gong(SR, 196, 2.2, 0, 0.6, 4), 0, 0.8], [run(SR, [587, 740, 880, 1175, 1480], 0.08, 0.9), 0.05, 0.7]]), sell: () => coins(SR, 7, 2), skill: () => run(SR, [880, 1175, 1480], 0.05, 0.4),
  arrow: () => layer(SR, 0.2, [[pluck(SR, 262, { secs: 0.18, bright: 0.35, t60: 0.14, pick: 0.3 }), 0, 0.8], [whoosh(SR, 0.13, 2200, 5200), 0.01, 0.35]]), bolt: () => layer(SR, 0.12, [[clapper(SR, 700), 0, 0.5], [whoosh(SR, 0.1, 3000, 6000), 0, 0.4]]),
  moon: () => layer(SR, 0.6, [[bell(SR, 1568, 0.55, true), 0, 0.8], [whoosh(SR, 0.25, 1500, 4200), 0, 0.3]]), charm: () => layer(SR, 0.4, [[paper(SR, true, 5), 0, 0.6], [bell(SR, 1244, 0.32, true), 0.03, 0.4]]),
  mortar: () => layer(SR, 0.35, [[drum(SR, 86, 0.28, 0.6), 0, 1], [whoosh(SR, 0.3, 500, 1700), 0.02, 0.3]]), rocket: () => whoosh(SR, 0.42, 800, 3600, 0.9, 0.2, 4), sky: () => layer(SR, 0.7, [[whoosh(SR, 0.6, 300, 900, 1, 0.5, 6), 0, 0.6], [bell(SR, 988, 0.5, true), 0.05, 0.35]]),
  hex: () => layer(SR, 0.5, [[whoosh(SR, 0.4, 1800, 500, 3, 0.3, 7), 0, 0.7], [bell(SR, 466, 0.4), 0, 0.25]]), blade: () => layer(SR, 0.3, [[whoosh(SR, 0.18, 2600, 7000, 2, 0.25, 8), 0, 0.7], [bell(SR, 3100, 0.22), 0.03, 0.18]]),
  blast0: () => boom(SR, 0.22, 1), blast1: () => boom(SR, 0.45, 2), blast2: () => boom(SR, 1, 3), pop0: () => pop(SR, 1), pop1: () => pop(SR, 2), pop2: () => pop(SR, 3), pop3: () => pop(SR, 4), pop4: () => pop(SR, 5),
  beat: () => drum(SR, 72, 0.7, 0.4, 4), chain: () => layer(SR, 1.1, [[thunder(SR, 1, 1), 0, 1]]), quake: () => layer(SR, 1.4, [[boom(SR, 1, 5), 0, 0.8], [drum(SR, 44, 1.1, 0.2), 0, 1]]), thunder: () => thunder(SR, 2.4, 3),
  small0: () => squeak(SR, 520, 0.16, 1), small1: () => squeak(SR, 610, 0.14, 2), small2: () => squeak(SR, 450, 0.19, 3), beast0: () => squeak(SR, 230, 0.26, 4), beast1: () => squeak(SR, 270, 0.22, 5),
  ghost0: () => whoosh(SR, 0.42, 1500, 320, 5, 0.12, 1), ghost1: () => whoosh(SR, 0.5, 1150, 260, 6, 0.12, 2), stone: () => layer(SR, 0.6, [[boom(SR, 0.3, 7), 0, 0.8], [clapper(SR, 330), 0.03, 0.5], [clapper(SR, 410), 0.11, 0.4]]),
  large: () => roar(SR, 88, 0.6, 1), hugeend: () => layer(SR, 3, [[roar(SR, 52, 1.6, 2), 0, 0.9], [boom(SR, 1, 8), 0.9, 1], [gong(SR, 98, 2.4, -3, 0.5, 6), 1, 0.7]]),
  leak: () => layer(SR, 1.7, [[whoosh(SR, 0.36, 2100, 260, 1, 0.1, 3), 0, 0.7], [gong(SR, 131, 1.6, -4, 0.3, 7), 0.04, 0.8]]), tick: () => bell(SR, 2637, 0.14, true), coin: () => coins(SR, 2, 4),
  wave: () => layer(SR, 2.7, [[gong(SR, 116, 2.6, -1, 0.5, 8), 0.25, 1], [drum(SR, 66, 0.5), 0, 0.7], [drum(SR, 66, 0.5), 0.13, 0.8]]), clap2: () => layer(SR, 0.7, [[clapper(SR, 900), 0, 0.9], [clapper(SR, 900), 0.24, 1]]), watchgong: () => gong(SR, 208, 1.9, -0.8, 0.45, 9),
  lit: () => layer(SR, 0.8, [[whoosh(SR, 0.26, 420, 2500, 1, 0.3, 9), 0, 0.6], [bell(SR, 1319, 0.7, true), 0.07, 0.55]]), out: () => layer(SR, 0.4, [[whoosh(SR, 0.32, 2400, 280, 1, 0.08, 10), 0, 0.9], [bell(SR, 330, 0.3, true), 0, 0.2]]),
  wind: () => whoosh(SR, 2.6, 260, 760, 0.8, 0.45, 11), crow: () => rooster(SR), ice: () => run(SR, [2093, 2489, 3136, 3729], 0.03, 0.3), zap: () => thunder(SR, 0.5, 5), gulp: () => layer(SR, 0.7, [[squeak(SR, 130, 0.4, 7), 0, 0.9], [boom(SR, 0.3, 9), 0.2, 0.6]]),
  reveal: () => layer(SR, 1, [[gong(SR, 392, 0.8, 1.5, 0.5, 10), 0, 0.7], [roar(SR, 150, 0.5, 4), 0.05, 0.8]]), heal: () => run(SR, [784, 988], 0.07, 0.4), seal: () => layer(SR, 0.9, [[whoosh(SR, 0.5, 300, 2600, 3, 0.8, 12), 0, 0.7], [bell(SR, 659, 0.6), 0.4, 0.6]]),
  charge: () => roar(SR, 105, 0.55, 5), summon: () => layer(SR, 0.6, [[paper(SR, true, 7), 0, 0.8], [bell(SR, 622, 0.4, true), 0.06, 0.5]]), roar: () => layer(SR, 2.8, [[roar(SR, 47, 2.2, 6), 0, 1], [gong(SR, 92, 2.6, -2, 0.4, 11), 0.1, 0.5]]), leap: () => whoosh(SR, 0.3, 500, 1800, 1, 0.4, 13),
  thud: () => drum(SR, 170, 0.1, 0.8, 6), clang: () => layer(SR, 0.2, [[bell(SR, 2200, 0.16), 0, 0.5], [clapper(SR, 1200), 0, 0.4]]), down: () => squeak(SR, 300, 0.3, 8),
  call: () => layer(SR, 1, [[clapper(SR, 800), 0, 0.8], [clapper(SR, 800), 0.12, 0.8], [drum(SR, 96, 0.4), 0.26, 1], [drum(SR, 96, 0.4), 0.42, 0.8]]),
  liondance: () => layer(SR, 4, [...Array.from({ length: 4 }, (_, b) => [0, 0.25, 0.5, 0.625, 0.75].map((t, i): [Wave, number, number] => [drum(SR, i % 2 ? 104 : 74, 0.34, 0.5, 3), b * 0.95 + t * 0.95, i ? 0.7 : 1])).flat(), ...Array.from({ length: 8 }, (_, b): [Wave, number, number] => [cymbal(SR, 0.4, 3), b * 0.475 + 0.24, 0.4])]),
  ult: () => layer(SR, 2.2, [[gong(SR, 147, 2, 0, 0.6, 12), 0, 0.7], [whoosh(SR, 0.9, 260, 3200, 1, 0.6, 14), 0, 0.7]]), dragon: () => layer(SR, 2.4, [[roar(SR, 70, 1.5, 7), 0, 0.9], [whoosh(SR, 2, 400, 1400, 0.8, 0.3, 15), 0, 0.7], [gong(SR, 147, 2, 0, 0.6, 12), 0, 0.5]]),
  swords: () => layer(SR, 2.4, Array.from({ length: 11 }, (_, i): [Wave, number, number] => [layer(SR, 0.3, [[whoosh(SR, 0.18, 2600 + i * 90, 7000, 2, 0.25, 20 + i), 0, 0.7], [bell(SR, 2600 + (i % 4) * 330, 0.22), 0.03, 0.3]]), i * 0.17, 0.5 + (i % 3) * 0.2])),
  // A ladle on the edge of the wok, hot oil, and dinner is ready.
  feast: () => layer(SR, 2.6, [...[0, 0.17, 0.44].map((t, i): [Wave, number, number] => [layer(SR, 0.6, [[bell(SR, 540 + i * 40, 0.55), 0, 0.8], [clapper(SR, 1150), 0, 0.5]]), t, 0.8]), [whoosh(SR, 1.5, 3600, 7600, 0.7, 0.18, 31), 0.5, 0.42], [run(SR, [659, 784, 988, 1319], 0.075, 0.7), 1.0, 0.7]]),
  // The moon comes out from behind the clouds.
  moonrise: () => layer(SR, 3.2, [[run(SR, [587, 784, 988, 1175, 1568, 1976], 0.13, 1.4), 0, 0.75], [gong(SR, 294, 2.8, 0.3, 0.3, 21), 0.05, 0.35], [whoosh(SR, 1.9, 700, 2600, 1, 0.65, 22), 0, 0.3]]),
  // A heavy old door, and a draught from the other side.
  hellgate: () => layer(SR, 3, [[squeak(SR, 96, 1.1, 23), 0, 0.55], [squeak(SR, 74, 0.8, 24), 0.5, 0.45], [gong(SR, 82, 2.7, -2, 0.45, 25), 0.75, 0.9], [whoosh(SR, 1.9, 950, 170, 4, 0.45, 26), 0.7, 0.8]]),
  levelup: () => run(SR, [587, 659, 880, 988, 1175], 0.055, 0.6), sad: () => run(SR, [587, 494, 440, 330], 0.11, 0.6, 'pluck'), happy: () => run(SR, [659, 880], 0.08, 0.5, 'pluck'), seal2: () => layer(SR, 1.4, [[drum(SR, 110, 0.3, 0.7), 0, 1], [run(SR, [784, 988, 1175, 1568], 0.07, 0.8), 0.1, 0.7]]),
} satisfies Record<string, () => Wave>;
export type Effect = keyof typeof EFFECTS;

/** Six seconds of the place itself, made to loop. */
const bed = (b: Biome): Wave => {
  const secs = 6, o = new Float32Array(SR * secs), n = o.length;
  if (b === 'village') {
    // Crickets, each with its own habit.
    for (const [f, rate, on, vol, at] of [[4150, 34, 0.42, 0.5, 0], [4620, 41, 0.3, 0.35, 0.55], [3870, 29, 0.5, 0.3, 0.2]] as const) for (let i = 0; i < n; i++) {
      const t = i / SR, k = (t * 1 + at) % 1;
      if (k < on) o[i]! += Math.sin(6.2832 * f * t) * vol * Math.max(0, Math.sin(6.2832 * rate * t)) ** 2 * Math.sin((Math.PI * k) / on);
    }
  } else {
    const [a, c] = b === 'river' ? [420, 1500] : b === 'desert' ? [180, 520] : [240, 900];
    for (let j = 0; j < 4; j++) {
      const w = whoosh(SR, secs * 0.62, a * (1 + j * 0.18), c * (0.7 + j * 0.16), b === 'snow' ? 3 : 0.8, 0.5, 30 + j), at = Math.floor((j * n) / 4);
      for (let i = 0; i < w.length; i++) o[(at + i) % n]! += w[i]! * (0.6 + (j % 2) * 0.4);
    }
  }
  let m = 0;
  for (const v of o) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < n; i++) o[i]! /= m || 1;
  return o;
};

const TICKS: Record<Tick, [Effect, number]> = { tap: ['tap', 0.22], no: ['no', 0.5], open: ['open', 0.45], close: ['close', 0.35], aim: ['aim', 0.4], buy: ['buy', 0.4], card: ['card', 0.35], gong: ['gongtap', 0.5] };
const ULTS: Record<string, Effect> = { 'mei!': 'dragon', 'bai!': 'swords', 'fong!': 'roar', 'wok!': 'feast', 'rabbit!': 'moonrise', 'zhong!': 'hellgate' };
const VOICE: Partial<Record<EnemyId, readonly Effect[]>> = {};
const SMALL: readonly Effect[] = ['small0', 'small1', 'small2'], BEAST: readonly Effect[] = ['beast0', 'beast1'], GHOST: readonly Effect[] = ['ghost0', 'ghost1'];
for (const k of ['boar', 'wolf', 'centipede', 'segment', 'toad', 'jiangshi', 'skin'] as const) VOICE[k] = BEAST;
for (const k of ['shade', 'ghost', 'wraith', 'drowned', 'bride', 'paperman', 'witch'] as const) VOICE[k] = GHOST;
VOICE.lion = ['stone'];
VOICE.ogre = VOICE.ninehead = VOICE.kui = ['large'];

interface Deck {
  song: SongId;
  out: GainNode;
  bar: number;
  next: number;
}

/** Plays effects where they happen and lets the music follow the night. */
export class Sound implements Listener {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private tune!: GainNode;
  private air!: GainNode;
  private room!: GainNode;
  private kept = new Map<string, AudioBuffer>();
  private queue: string[] = [];
  private lastAt = new Map<string, number>();
  private deck: Deck | null = null;
  private want: SongId | null = null;
  private power = 0;
  private bedOf: Biome | null = null;
  private bedNode: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private live = 0;
  music = 0.7;
  sound = 0.8;
  private duck = 1;

  /** Browsers only allow sound after a touch or a key. */
  wake(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const c = this.ctx = new Ctx({ latencyHint: 'interactive' });
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14;
    press.ratio.value = 5;
    press.attack.value = 0.004;
    press.release.value = 0.18;
    this.master = c.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(press).connect(c.destination);
    this.fx = c.createGain();
    this.tune = c.createGain();
    this.air = c.createGain();
    this.air.gain.value = 0;
    this.fx.connect(this.master);
    this.tune.connect(this.master);
    this.air.connect(this.master);
    this.room = c.createGain();
    const echo = c.createConvolver(), ir = c.createBuffer(2, Math.ceil(c.sampleRate * 1.9), c.sampleRate);
    for (const ch of [0, 1]) ir.copyToChannel(hall(c.sampleRate, 1.9, 7 + ch * 5) as Float32Array<ArrayBuffer>, ch);
    echo.buffer = ir;
    this.room.connect(echo).connect(this.master);
    this.volume(this.music, this.sound);
    void c.resume();
    // The everyday sounds first, so the first shot isn't late.
    this.queue.push(...(['tap', 'open', 'close', 'card', 'no', 'build', 'buy', 'arrow', 'charm', 'mortar', 'blast0', 'small0', 'small1', 'tick', 'wave', 'clap2', 'watchgong', 'lit', 'pop0', 'pop1', 'pop2', 'pop3', 'pop4', 'thud', 'leak', 'up', 'coin',
      // The long ones take a moment to make, and nobody should notice when.
      'blast1', 'blast2', 'rocket', 'roar', 'dragon', 'swords', 'feast', 'moonrise', 'hellgate', 'liondance', 'call', 'crow', 'hugeend', 'seal2'] satisfies Effect[]).map((k) => `fx:${k}`));
  }
  volume(music: number, sound: number): void {
    this.music = music;
    this.sound = sound;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(sound ** 1.6 * 0.9, t, 0.05);
    this.tune.gain.setTargetAtTime(music ** 1.6 * 0.62 * this.duck, t, 0.25);
    this.air.gain.setTargetAtTime(sound ** 1.6 * 0.05, t, 0.4);
    this.room.gain.value = 0.5;
  }
  /** The page is hidden or shown. */
  sleep(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private buffer(key: string): AudioBuffer {
    let b = this.kept.get(key);
    if (!b) {
      const w = key.startsWith('fx:') ? tail(EFFECTS[key.slice(3) as Effect]()) : key.startsWith('bed:') ? bed(key.slice(4) as Biome) : play(key, SR);
      b = this.ctx!.createBuffer(1, w.length, SR);
      b.copyToChannel(w as Float32Array<ArrayBuffer>, 0);
      this.kept.set(key, b);
    }
    return b;
  }
  private start(b: AudioBuffer, out: AudioNode, at: number, vol: number, pan: number, wet: number, rate = 1): void {
    const c = this.ctx!, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = vol;
    s.connect(g);
    let end: AudioNode = g;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      end = p;
    }
    end.connect(out);
    if (wet > 0) {
      const w = c.createGain();
      w.gain.value = wet * (out === this.fx ? this.sound ** 1.6 : this.music ** 1.6 * 0.7 * this.duck);
      end.connect(w).connect(this.room);
    }
    this.live++;
    s.onended = () => {
      this.live--;
      g.disconnect();
    };
    s.start(Math.max(at, c.currentTime));
  }

  /** Play an effect. `gap` is the shortest time between two of the same. */
  hit(k: Effect, vol = 0.5, o: { pan?: number; gap?: number; spread?: number; wet?: number; at?: number } = {}): void {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.sound <= 0 || this.live > 42) return;
    const now = c.currentTime + (o.at ?? 0), last = this.lastAt.get(k) ?? -9;
    if (!o.at && now - last < (o.gap ?? 0.03)) return;
    this.lastAt.set(k, now);
    this.start(this.buffer(`fx:${k}`), this.fx, now, vol, o.pan ?? 0, o.wet ?? 0.12, 1 + (Math.random() - 0.5) * (o.spread ?? 0.08));
  }
  tick(k: Tick): void {
    this.wake();
    const [e, v] = TICKS[k];
    this.hit(e, v, { gap: 0.05, wet: 0.04 });
  }

  // The battle --------------------------------------------------------------

  on(e: Ev, n: Night): void {
    if (!this.ctx) return;
    const pan = e.x !== undefined && e.y !== undefined ? clamp((n.at(e.x, e.y).x / innerWidth) * 2 - 1, -1, 1) * 0.65 : 0, one = (l: readonly Effect[]): Effect => l[Math.floor(Math.random() * l.length)]!;
    switch (e.e) {
      case 'build': this.hit('build', 0.6, { pan }); break;
      case 'up': this.hit(e.n === 4 ? 'master' : 'up', e.n === 4 ? 0.7 : 0.5, { pan }); break;
      case 'sell': this.hit('sell', 0.5, { pan }); break;
      case 'skill': this.hit('skill', 0.5, { pan }); break;
      case 'shoot': switch (e.k) {
        case 'arrow': this.hit('arrow', 0.2, { pan, gap: 0.05, spread: 0.2 }); break;
        case 'bolt': this.hit('bolt', 0.16, { pan, gap: 0.05, spread: 0.2 }); break;
        case 'moon': case 'sun': this.hit('moon', 0.34, { pan, wet: 0.3 }); break;
        case 'charm': case 'seal': case 'moth': this.hit('charm', 0.2, { pan, gap: 0.06, spread: 0.14 }); break;
        case 'cracker': this.hit('mortar', 0.36, { pan, gap: 0.07 }); break;
        case 'rocket': case 'crow': this.hit('rocket', e.k === 'crow' ? 0.4 : 0.15, { pan, gap: 0.05, spread: 0.2 }); break;
        case 'sky': this.hit('sky', 0.26, { pan }); break;
        case 'sword': this.hit('blade', 0.2, { pan, gap: 0.05, spread: 0.2 }); break;
        case 'hex': case 'ice': this.hit('hex', 0.26, { pan }); break;
        case 'pill': case 'mooncake': case 'oil': this.hit('leap', 0.18, { pan, spread: 0.2 }); break;
        default:
      } break;
      case 'hit':
        if (e.k === 'rain') this.hit(one(['pop0', 'pop1', 'pop2', 'pop3', 'pop4']), 0.6, { pan, gap: 0.02, spread: 0.3 });
        else if ((e.r ?? 0) > 1.7) this.hit('blast1', 0.42, { pan, gap: 0.07, spread: 0.14 });
        else if ((e.r ?? 0) > 0.7) this.hit('blast0', 0.32, { pan, gap: 0.06, spread: 0.2 });
        break;
      case 'die': {
        const d = ENEMIES[e.k as EnemyId];
        if (d.boss) this.hit('hugeend', 1, { wet: 0.4 });
        else if (e.n === 3) this.hit('seal', 0.4, { pan });
        else this.hit(one(VOICE[d.id] ?? SMALL), d.big ? 0.4 : 0.17, { pan, gap: 0.06, spread: 0.24 });
        break;
      }
      case 'gold': this.hit('tick', 0.1, { pan, gap: 0.08, spread: 0.12 }); break;
      case 'coin': this.hit('coin', 0.4); break;
      case 'leak': this.hit('leak', 0.75, { pan, gap: 0.2, wet: 0.3 }); break;
      case 'wave': this.hit('wave', 0.45, { wet: 0.4 }); break;
      case 'watch': {
        // The watchman goes round: two knocks, then one stroke for each watch gone by.
        this.hit('clap2', 0.42, { at: 1.1, wet: 0.5, spread: 0 });
        for (let i = 0; i < (e.n ?? 1); i++) this.hit('watchgong', 0.4, { at: 1.95 + i * 0.62, wet: 0.5, spread: 0.01 });
        break;
      }
      case 'post': this.hit(e.n ? 'lit' : 'out', e.n ? 0.42 : 0.4, { pan, gap: 0.06 }); break;
      case 'wind': this.hit('wind', 0.9, { wet: 0.3 }); break;
      case 'sun': this.hit('crow', 0.6, { wet: 0.5 }); break;
      case 'chain': this.hit('chain', 0.36, { pan, gap: 0.09 }); break;
      case 'thunder': this.hit('thunder', 0.6, { pan, gap: 0.2 }); break;
      case 'quake': this.hit('quake', 0.65, { pan, gap: 0.2 }); break;
      case 'beat': this.hit('beat', 0.5, { pan, gap: 0.08 }); break;
      case 'freeze': this.hit(e.k === 'ice' ? 'ice' : e.k === 'swallow' ? 'gulp' : 'zap', 0.45, { pan, gap: 0.1 }); break;
      case 'reveal': this.hit('reveal', 0.6, { pan }); break;
      case 'heal': this.hit('heal', 0.15, { pan, gap: 0.35 }); break;
      case 'charge': this.hit('charge', 0.4, { pan, gap: 0.4 }); break;
      case 'crack': this.hit('stone', 0.5, { pan }); break;
      case 'summon': this.hit('summon', 0.24, { pan, gap: 0.2 }); break;
      case 'roar': this.hit('roar', 0.95, { pan, gap: 0.5, wet: 0.4 }); break;
      case 'leap': this.hit('leap', 0.26, { pan, gap: 0.1 }); break;
      case 'strike': if ((e.n ?? 0) > 0) this.hit(Math.random() < 0.4 ? 'clang' : 'thud', 0.11, { pan, gap: 0.09, spread: 0.3 }); break;
      case 'mandown': this.hit('down', 0.2, { pan, gap: 0.1 }); break;
      case 'power': this.hit(e.k === 'dance' ? 'liondance' : e.k === 'militia' ? 'call' : 'leap', e.k === 'dance' ? 0.75 : 0.5, { pan }); break;
      case 'cast': if (e.k?.endsWith('!')) this.hit(ULTS[e.k] ?? 'ult', 0.7, { pan, wet: 0.3 }); break;
      case 'herolv': this.hit('levelup', 0.45, { pan }); break;
      case 'herodown': this.hit('sad', 0.55, { pan }); break;
      case 'heroback': this.hit('happy', 0.45, { pan }); break;
      case 'end': if (e.k === 'won' && n.s.sun <= 0 && !n.last) this.crow(0.9); break;
      default:
    }
  }

  crow(at = 0): void {
    this.hit('crow', 0.6, { at, wet: 0.5 });
  }
  /** Strings of firecrackers at the gate. */
  crackers(): void {
    for (let i = 0; i < 26; i++) this.hit((['pop0', 'pop1', 'pop2', 'pop3', 'pop4'] as const)[i % 5]!, 0.22 + Math.random() * 0.2, { at: 0.02 + i * 0.075 + Math.random() * 0.05, pan: i % 2 ? 0.3 : -0.3, spread: 0.3, wet: 0.25 });
  }
  /** Fireworks: a whistle on the way up, the bang a moment after the light. */
  firework(k: 'rise' | 'burst' | 'word', x: number): void {
    const pan = clamp(x / 34, -0.75, 0.75);
    if (k === 'rise') this.hit('rocket', 0.15, { pan, gap: 0.1, spread: 0.4, wet: 0.4 });
    else {
      this.hit(k === 'word' ? 'blast2' : 'blast1', k === 'word' ? 0.4 : 0.3, { pan, at: 0.13, spread: 0.3, wet: 0.7 });
      for (let i = 0; i < (k === 'word' ? 9 : 4); i++) this.hit((['pop0', 'pop1', 'pop2', 'pop3', 'pop4'] as const)[i % 5]!, 0.09, { pan, at: 0.7 + i * 0.07 + Math.random() * 0.06, spread: 0.5, wet: 0.5 });
    }
  }

  // Music -------------------------------------------------------------------

  /** What should be playing. `power` 0..3 sets how many players join in. */
  mood(song: SongId | null, power: number, duck = 1, place: Biome | null = null): void {
    this.want = song;
    this.power = power;
    if (Math.abs(duck - this.duck) > 0.01) {
      this.duck = duck;
      this.volume(this.music, this.sound);
    }
    if (this.ctx?.state !== 'running') return;
    if (place !== this.bedOf) {
      const t = this.ctx.currentTime;
      if (this.bedNode) {
        const old = this.bedNode;
        old.g.gain.setTargetAtTime(0, t, 0.5);
        old.src.stop(t + 3);
      }
      this.bedNode = null;
      this.bedOf = place;
      if (place) {
        const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
        src.buffer = this.buffer(`bed:${place}`);
        src.loop = true;
        g.gain.value = 0;
        g.gain.setTargetAtTime(place === 'village' ? 0.5 : 1, t, 1.2);
        src.connect(g).connect(this.air);
        src.start();
        this.bedNode = { src, g };
      }
    }
  }

  /** Once per picture frame: make a few samples ahead of time and hand the next bar to the speakers. */
  frame(): void {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.deck?.song !== this.want) {
      const t = c.currentTime;
      if (this.deck) {
        const old = this.deck.out;
        old.gain.setTargetAtTime(0, t, this.want === 'boss' ? 0.25 : 0.7);
        setTimeout(() => old.disconnect(), 6000);
      }
      this.deck = null;
      if (this.want) {
        const out = c.createGain();
        out.gain.value = 0;
        out.gain.setTargetAtTime(1, t + 0.1, 0.35);
        out.connect(this.tune);
        this.deck = { song: this.want, out, bar: 0, next: t + (this.want === 'dawn' ? 1.4 : 0.5) };
        this.ready(this.deck.song, 0);
      }
    }
    const d = this.deck;
    if (d && this.music > 0) {
      const beat = 60 / bpmOf(d.song), bar = beat * 4;
      if (d.next < c.currentTime - 0.4) d.next = c.currentTime + 0.15;
      if (d.next - c.currentTime < 0.28 && !(d.song === 'lost' && d.bar > 3)) {
        for (const n of compose(d.song, d.bar, this.power)) this.note(n, d, beat);
        d.bar++;
        d.next += bar;
        this.ready(d.song, d.bar);
      }
    } else if (d) d.next = c.currentTime + 0.3;
    const until = performance.now() + 3;
    while (this.queue.length && performance.now() < until) this.buffer(this.queue.shift()!);
  }
  private ready(song: SongId, bar: number): void {
    const beat = 60 / bpmOf(song), keys = new Set(compose(song, bar, this.power).sort((a, b) => a.at - b.at).map((n) => voiceKey(n, beat)));
    this.queue.unshift(...[...keys].filter((k) => !this.kept.has(k)));
    // Long songs use many different notes; forget the oldest ones.
    if (this.kept.size > 260) for (const k of this.kept.keys()) {
      if (this.kept.size <= 220) break;
      if (!k.startsWith('fx:') && !k.startsWith('bed:') && !keys.has(k)) this.kept.delete(k);
    }
  }
  private note(n: Note, d: Deck, beat: number): void {
    const v = VOICES[n.v], late = n.v === 'big' ? 0 : Math.random() * 0.008;
    this.start(this.buffer(voiceKey(n, beat)), d.out, d.next + n.at * beat + late, n.vol * v.gain, v.pan, v.hall);
  }
}
