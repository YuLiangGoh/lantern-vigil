import { fill, tr, tx } from '../core/i18n.ts';
import type { Text } from '../core/i18n.ts';
import { ENEMIES } from '../data/enemies.ts';
import { type DmgType, MASTERIES, TOWERS } from '../data/towers.ts';
import type { EnemyId, HeroId, MasteryId, PowerId, TowerId } from '../data/types.ts';
import type { PicKey } from '../render/portraits.ts';
import type { Sim } from '../sim/sim.ts';
import type { Aim, Man, Tower } from '../sim/types.ts';
import { levelOf, statsOf } from '../sim/works.ts';
import type { IconId } from './icons.ts';

/** One brush character for each thing that has no picture. */
export const SKILL_MARKS: Record<MasteryId, readonly [string, string]> = {
  repeater: ['火', '雨'], moonbow: ['日', '月'], monks: ['钟', '气'], clay: ['窑', '将'], thunder: ['雷', '铜'], pagoda: ['收', '山'], hive: ['鸦', '药'], drum: ['鼓', '震'], sky: ['愿', '烬'], mirror: ['形', '分'],
};
export const ULT_MARKS: Record<HeroId, string> = { mei: '龙', wok: '饭', fong: '吼', rabbit: '月', bai: '剑', zhong: '门' };
export const POWER_MARKS: Record<PowerId, string> = { rain: '爆', militia: '勇', dance: '狮' };
export const PERK_MARKS: readonly string[] = ['眼羽破高双', '饱甲起马撑', '稳朱纸湿印', '筒燥亲响晖', '油罩芯明长', '鞭盖众兄年'];
export const BRANCH_MARKS = '弓拳笔药灯乡';
export const WATCH_MARKS = '一二三四五';
/** For the font script: every mark used above and in the picture. */
export const MARKS = '火雨日月钟气窑将雷铜收山鸦药鼓震愿烬形分龙饭吼剑门爆勇狮眼羽破高双饱甲起马撑稳朱纸湿印筒燥亲响晖油罩芯明长鞭盖众兄年弓拳笔灯乡一二三四五守岁福更灭亮胜败天地人春夏秋冬梅婶方玉白钟馗';

export const POWER_PICS: Record<PowerId, PicKey> = { rain: 'thing:cracker', militia: 'man:militia', dance: 'thing:lion' };

export const WATCHES: readonly Text[] = [['Dusk', '黄昏'], ['First Watch', '一更'], ['Second Watch', '二更'], ['Midnight', '三更'], ['Fourth Watch', '四更'], ['Last Watch', '五更']];
export const WATCH_LINES: readonly Text[] = [
  ['', ''],
  ['Lamps lit, doors barred.', '点灯，关门。'],
  ['Something is whistling in the hills.', '山里有东西在吹口哨。'],
  ['The dark is at its deepest.', '夜最深的时候。'],
  ['Even the dogs are quiet.', '连狗都不叫了。'],
  ['Hold on. The rooster is stirring.', '再撑一会儿，公鸡快醒了。'],
];

const TYPE: Record<DmgType, Text> = { phys: ['Physical', '物理'], magic: ['Magic', '法术'], blast: ['Blast', '爆炸'], fire: ['Fire', '火焰'], true: ['Light', '灯火'] };
export const AIM_TEXT: Record<Aim, Text> = { first: ['First', '最前'], last: ['Last', '最后'], strong: ['Strongest', '最强'], weak: ['Weakest', '最弱'], near: ['Nearest', '最近'] };

export const towerPic = (t: { k: TowerId; lv: number; m: MasteryId | null }): PicKey => (t.m ? `tower:${t.m}` : (`tower:${t.k}${t.lv}` as PicKey));
export const towerName = (t: { k: TowerId; m: MasteryId | null }): string => tx(t.m ? MASTERIES[t.m].name : TOWERS[t.k].name);
export const towerLine = (t: { k: TowerId; m: MasteryId | null }): string => tx(t.m ? MASTERIES[t.m].desc : TOWERS[t.k].role);

export interface Row {
  icon: IconId;
  label: string;
  now: string;
  next?: string;
}
const n1 = (v: number): string => (Math.round(v * 10) / 10).toString();
const range = (a: number, b: number): string => `${Math.round(a)}–${Math.round(b)}`;

/** Numbers for a tower, and what the next step would make of them. */
export const towerRows = (S: Sim, t: { k: TowerId; lv: number; m: MasteryId | null }, up?: { k: TowerId; lv: number; m: MasteryId | null } | null): Row[] => {
  const a = statsOf(S, t), b = up ? statsOf(S, up) : null, la = levelOf(t), lb = up ? levelOf(up) : null, rows: Row[] = [];
  const row = (icon: IconId, label: string, now: string, next?: string): void => {
    rows.push(next !== undefined && next !== now ? { icon, label, now, next } : { icon, label, now });
  };
  if (la.men) {
    const hp = (l: typeof la): string => String(Math.round((l.men?.hp ?? 0) * S.s.mods.menHp)), ar = (l: typeof la): string => `${Math.round(Math.min(0.8, (l.men?.armor ?? 0) + S.s.mods.menArmor) * 100)}%`;
    row('heart', tr('Health', '生命'), hp(la), lb ? hp(lb) : undefined);
    row('sword', tr('Damage', '伤害'), range(a.lo, a.hi), b ? range(b.lo, b.hi) : undefined);
    row('shield', tr('Armor', '护甲'), ar(la), lb ? ar(lb) : undefined);
    row('clock', tr('Back in', '归队'), `${n1(la.men.back * S.s.mods.menBack)} s`);
    return rows;
  }
  if (t.k === 'lantern') {
    row('lamp', tr('Light', '光照'), n1(a.light), b ? n1(b.light) : undefined);
    row('fire', tr('Burn', '灼烧'), `${n1(a.burn)}/s`, b ? `${n1(b.burn)}/s` : undefined);
  }
  if (a.hi > 0 || (b && b.hi > 0)) {
    const icon: IconId = a.type === 'magic' ? 'bolt' : a.type === 'blast' || a.type === 'fire' ? 'blast' : 'sword';
    row(icon, tx(TYPE[(b ?? a).type]), a.hi > 0 ? range(a.lo, a.hi) : '–', b ? range(b.lo, b.hi) : undefined);
    const every = (s: typeof a): string => (s.rate > 0 ? `${n1(s.rate)} s` : tr('steady', '持续'));
    row('clock', tr('Every', '间隔'), a.hi > 0 ? every(a) : '–', b ? every(b) : undefined);
  }
  if (t.k !== 'lantern') row('range', tr('Reach', '射程'), n1(a.range), b ? n1(b.range) : undefined);
  row('wing', tr('Flyers', '对空'), a.air ? tr('yes', '能') : tr('no', '不能'), b ? (b.air ? tr('yes', '能') : tr('no', '不能')) : undefined);
  return rows;
};

export const skillText = (m: MasteryId, i: 0 | 1, lv: number): string => {
  const s = MASTERIES[m].skills[i], k = Math.min(lv, s.a.length - 1);
  return fill(tx(s.desc), { a: s.a[k]!, b: s.b?.[k] ?? 0 });
};

/** Words for how much armor or resistance something has. */
export const grade = (v: number): string => (v <= 0 ? tr('None', '无') : v < 0.3 ? tr('Low', '低') : v < 0.5 ? tr('Medium', '中') : v < 0.7 ? tr('High', '高') : tr('Very high', '极高'));
export const pace = (v: number): string => (v < 0.7 ? tr('Slow', '慢') : v < 1.15 ? tr('Normal', '普通') : v < 1.7 ? tr('Quick', '快') : tr('Very fast', '极快'));
export const foeRows = (k: EnemyId): Row[] => {
  const e = ENEMIES[k];
  return [
    { icon: 'heart', label: tr('Health', '生命'), now: String(e.hp) },
    { icon: 'shield', label: tr('Armor', '护甲'), now: grade(e.armor) },
    { icon: 'bolt', label: tr('Magic resist', '法抗'), now: grade(e.resist) },
    { icon: 'foot', label: tr('Speed', '速度'), now: pace(e.speed) },
    { icon: 'sword', label: tr('Damage', '伤害'), now: e.dmg[1] > 0 ? range(e.dmg[0], e.dmg[1]) : '–' },
    { icon: 'lamp', label: tr('Costs', '漏过'), now: e.boss ? tr('everything', '全部') : `-${e.lives}` },
  ];
};

export const manName = (m: Man): string => {
  switch (m.k) {
    case 'guard1': return tr('Apprentice', '学徒');
    case 'guard2': return tr('Fighter', '武师');
    case 'guard3': return tr('Master fighter', '老师傅');
    case 'monk': return tr('Staff monk', '棍僧');
    case 'clay': return tr('Clay soldier', '陶俑');
    case 'general': return tr('Clay general', '将军俑');
    case 'militia': return tr('Neighbour with a torch', '举火把的乡亲');
    case 'warden': return tr('Warden of the dead', '阴差');
    default: return '';
  }
};

export const canAim = (t: Tower): boolean => t.k === 'archer' || t.k === 'shrine' || (t.k === 'cracker' && t.m !== 'drum') || t.m === 'sky' || t.m === 'mirror';
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const num = (n: number): string => Math.round(n).toLocaleString('en-US');
