export type Lang = 'en' | 'zh';
/** English and Simplified Chinese, always written side by side. */
export type Text = readonly [en: string, zh: string];

let lang: Lang = 'en';
export const getLang = (): Lang => lang;
export const setLang = (l: Lang): void => {
  lang = l;
};
export const tr = (en: string, zh: string): string => (lang === 'zh' ? zh : en);
export const tx = (t: Text): string => (lang === 'zh' ? t[1] : t[0]);
/** Fill {name} slots. */
export const fill = (s: string, vars: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
