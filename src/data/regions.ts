import type { Text } from '../core/i18n.ts';

/** The four stretches of the campaign scroll. `x` is where the title hangs, 0..1. */
export const REGIONS: readonly { name: Text; mark: string; x: number }[] = [
  { name: ['Lantern Village', '灯村'], mark: '灯村', x: 0.115 },
  { name: ['River Town', '水乡'], mark: '水乡', x: 0.39 },
  { name: ['The Western Pass', '西关'], mark: '西关', x: 0.665 },
  { name: ['Kunlun', '昆仑'], mark: '昆仑', x: 0.885 },
];
