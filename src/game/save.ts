import type { Lang } from '../core/i18n.ts';
import type { Difficulty } from '../data/perks.ts';
import { LEVELS } from '../data/levels/index.ts';
import { BRANCHES } from '../data/perks.ts';
import type { EnemyId, HeroId } from '../data/types.ts';
import type { Mode, State } from '../sim/types.ts';

const KEY = 'lantern-vigil:v1', NOTE = 'lantern-vigil:note';

export interface Settings {
  lang: Lang;
  /** Whether the language was chosen by hand. */
  langSet: boolean;
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Steps that 'auto' stays below its first guess, because this device was too slow for it. */
  weak: number;
  music: number;
  sound: number;
  shake: boolean;
  hints: boolean;
  /** Pause when the tab or the app loses focus. */
  autoPause: boolean;
}
export interface Mark {
  /** Lanterns from the main night, 0..3. */
  stars: number;
  /** Hardest difficulty won. */
  diff: Difficulty | null;
  trial: boolean;
  /** Best wave of the endless night. */
  endless: number;
}
export interface Totals {
  kills: number;
  posts: number;
  built: number;
  nights: number;
  won: number;
  rewinds: number;
  bosses: number;
  clean: number;
  sealed: number;
  sunburnt: number;
  time: number;
}
export interface SaveData {
  v: 1;
  settings: Settings;
  levels: Record<string, Mark>;
  /** Perks bought in each branch, in order. */
  perks: number[];
  hero: HeroId;
  diff: Difficulty;
  seen: EnemyId[];
  told: string[];
  feats: Record<string, number>;
  totals: Totals;
  daily: Record<string, number>;
  /** Heroes a night was won with. */
  wonWith: HeroId[];
  /** Masteries built at least once. */
  masters: string[];
  resume: { mode: Mode; level: string; state: State; at: number; day?: string } | null;
}

const fresh = (): SaveData => ({
  v: 1,
  settings: { lang: 'en', langSet: false, quality: 'auto', weak: 0, music: 0.7, sound: 0.8, shake: true, hints: true, autoPause: true },
  levels: {}, perks: BRANCHES.map(() => 0), hero: 'mei', diff: 'normal', seen: [], told: [], feats: {},
  totals: { kills: 0, posts: 0, built: 0, nights: 0, won: 0, rewinds: 0, bosses: 0, clean: 0, sealed: 0, sunburnt: 0, time: 0 },
  daily: {}, wonWith: [], masters: [], resume: null,
});

/** Keep what is known, fill in what is missing, drop what is broken. */
const mend = (raw: unknown): SaveData => {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<SaveData>;
  Object.assign(d.settings, r.settings);
  d.settings.weak = Math.min(2, Math.max(0, Number(d.settings.weak) || 0));
  Object.assign(d.totals, r.totals);
  if (r.levels && typeof r.levels === 'object') d.levels = r.levels;
  if (Array.isArray(r.perks)) d.perks = d.perks.map((_, i) => Math.min(5, Math.max(0, Number(r.perks![i]) || 0)));
  for (const k of ['seen', 'told', 'wonWith', 'masters'] as const) if (Array.isArray(r[k])) (d[k] as unknown[]) = r[k] as unknown[];
  for (const k of ['feats', 'daily'] as const) if (r[k] && typeof r[k] === 'object') (d[k] as object) = r[k] as object;
  if (typeof r.hero === 'string') d.hero = r.hero;
  if (r.diff === 'easy' || r.diff === 'hard') d.diff = r.diff;
  if (r.resume && typeof r.resume === 'object' && r.resume.state?.v === 1 && LEVELS.some((l) => l.id === r.resume!.level)) d.resume = r.resume;
  return d;
};

/** Everything the game remembers. Lives in this browser only. */
export class Store {
  d: SaveData;
  /** False when the browser won't let us keep anything, for example in a locked-down frame. */
  works = true;
  private late = 0;

  constructor() {
    let raw: unknown = null;
    try {
      raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      this.works = false;
    }
    this.d = mend(raw);
  }
  /** Write soon. Many calls in a row write once. */
  save(): void {
    clearTimeout(this.late);
    this.late = setTimeout(() => this.now(), 250) as unknown as number;
  }
  now(): void {
    clearTimeout(this.late);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch {
      this.works = false;
    }
  }
  /** A word for the next time this tab loads the page. `find` reads it once. */
  leave(word: string): void {
    try {
      sessionStorage.setItem(NOTE, word);
    } catch { /* Then the game starts as usual. */ }
  }
  find(): string | null {
    try {
      const word = sessionStorage.getItem(NOTE);
      sessionStorage.removeItem(NOTE);
      return word;
    } catch {
      return null;
    }
  }
  mark(id: string): Mark {
    return (this.d.levels[id] ??= { stars: 0, diff: null, trial: false, endless: 0 });
  }
  /** Lanterns earned in total. */
  earned(): number {
    let n = 0;
    for (const m of Object.values(this.d.levels)) n += m.stars + (m.trial ? 1 : 0) + (m.endless >= 15 ? 1 : 0);
    return n;
  }
  spent(): number {
    let n = 0;
    BRANCHES.forEach((b, i) => {
      for (let k = 0; k < (this.d.perks[i] ?? 0); k++) n += b.perks[k]!.cost;
    });
    return n;
  }
  /** Highest level number finished on the main road. */
  reached(order: readonly { id: string; num: number }[]): number {
    let n = 0;
    for (const l of order) if ((this.d.levels[l.id]?.stars ?? 0) > 0) n = Math.max(n, l.num);
    return n;
  }
  /** The save as text to carry to another device, and back. */
  export(): string {
    const { resume: _drop, ...rest } = this.d;
    const bytes = new TextEncoder().encode(JSON.stringify(rest));
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return `LV1.${btoa(s)}`;
  }
  import(text: string): boolean {
    try {
      const t = text.trim();
      if (!t.startsWith('LV1.')) return false;
      const bytes = Uint8Array.from(atob(t.slice(4)), (c) => c.charCodeAt(0));
      const raw = JSON.parse(new TextDecoder().decode(bytes)) as SaveData;
      if (raw.v !== 1) return false;
      // Picture quality belongs to the device, not to the player.
      const { quality, weak } = this.d.settings;
      this.d = mend(raw);
      Object.assign(this.d.settings, { quality, weak });
      this.now();
      return true;
    } catch {
      return false;
    }
  }
  wipe(): void {
    const keep = this.d.settings;
    this.d = fresh();
    this.d.settings = keep;
    this.now();
  }
}
