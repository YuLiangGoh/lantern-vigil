type Child = Node | string | number | null | undefined | false | readonly Child[];
interface Attrs {
  class?: string;
  style?: string;
  /** Raw markup, only ever from our own icons. */
  html?: string;
  title?: string;
  on?: Partial<Record<keyof HTMLElementEventMap, (e: never) => void>>;
  [k: `aria-${string}`]: string | undefined;
  [k: `data-${string}`]: string | undefined;
  role?: string;
  type?: string;
  disabled?: boolean;
  tabindex?: string;
  href?: string;
  target?: string;
  rel?: string;
  value?: string;
  min?: string;
  max?: string;
  step?: string;
  lang?: string;
  accept?: string;
}

const add = (e: Element, c: Child): void => {
  if (c === null || c === undefined || c === false) return;
  if (Array.isArray(c)) for (const q of c as readonly Child[]) add(e, q);
  else e.append(c instanceof Node ? c : String(c));
};

/** Make an element. */
export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, a?: Attrs | null, ...kids: Child[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a ?? {})) {
    if (v === undefined || v === false) continue;
    if (k === 'class') e.className = v as string;
    else if (k === 'html') e.innerHTML = v as string;
    else if (k === 'on') for (const [n, f] of Object.entries(v as object)) e.addEventListener(n, f as EventListener);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  add(e, kids);
  return e;
};

/** Set text only when it changed. */
export const say = (e: Element, s: string | number): void => {
  const t = String(s);
  if (e.textContent !== t) e.textContent = t;
};
export const flag = (e: Element, cls: string, on: boolean): void => {
  if (e.classList.contains(cls) !== on) e.classList.toggle(cls, on);
};
const vars = new WeakMap<HTMLElement, Map<string, string>>();
/** Set a style value only when it changed. */
export const css = (e: HTMLElement, name: string, v: string): void => {
  let m = vars.get(e);
  if (!m) vars.set(e, (m = new Map()));
  if (m.get(name) === v) return;
  m.set(name, v);
  e.style.setProperty(name, v);
};
/** Replace everything inside. */
export const put = (e: Element, ...kids: Child[]): void => {
  e.replaceChildren();
  add(e, kids);
};
/** Restart a CSS animation class. */
export const kick = (e: HTMLElement, cls: string): void => {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
};
