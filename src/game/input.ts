import { clamp } from '../core/math.ts';
import type { Hud } from '../ui/hud.ts';
import type { Night } from './night.ts';

export interface InputHost {
  /** The battle that takes orders now, or null in the menus. */
  play(): { night: Night; hud: Hud } | null;
  /** Escape with nothing open. */
  menu(): void;
  /** Any first touch: browsers only let sound start then. */
  wake(): void;
}

/** Mouse, touch and keys, turned into orders. */
export const listen = (view: HTMLCanvasElement, host: InputHost): void => {
  const down = new Map<number, { x: number; y: number; x0: number; y0: number; drag: boolean; at: number }>();
  let pinch = 0, pinched = false;
  const pair = (): [number, number, number] => {
    const [a, b] = [...down.values()];
    return [Math.hypot(a!.x - b!.x, a!.y - b!.y), (a!.x + b!.x) / 2, (a!.y + b!.y) / 2];
  };

  view.addEventListener('pointerdown', (e) => {
    host.wake();
    const p = host.play();
    if (!p) return;
    e.preventDefault();
    view.setPointerCapture(e.pointerId);
    const touch = e.pointerType !== 'mouse';
    p.night.touch = touch;
    p.night.pointer = { x: e.clientX, y: e.clientY };
    if (e.button === 2) {
      // Right button: put the order away, or send the hero.
      if (p.night.aiming || p.night.open) p.night.aim(null);
      else {
        const g = p.night.stage.rig.pick(e.clientX, e.clientY);
        if (g) p.night.order({ c: 'move', x: clamp(g.x, -21, 21), y: clamp(g.z, -13, 13) });
      }
      return;
    }
    if (down.size === 0) pinched = false;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, drag: false, at: performance.now() });
    if (down.size === 2) {
      pinch = pair()[0];
      pinched = true;
    }
  });
  view.addEventListener('pointermove', (e) => {
    const p = host.play();
    if (!p) return;
    const { night } = p, rig = night.stage.rig, d = down.get(e.pointerId);
    if (e.pointerType === 'mouse') {
      night.touch = false;
      night.pointer = { x: e.clientX, y: e.clientY };
    }
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (down.size === 2) {
      const [len, cx, cy] = pair();
      if (pinch > 0) rig.zoomAt(len / pinch, cx, cy);
      rig.dragBy(dx / 2, dy / 2);
      pinch = len;
      return;
    }
    if (night.touch) night.pointer = { x: e.clientX, y: e.clientY };
    if (!d.drag && Math.hypot(d.x - d.x0, d.y - d.y0) > (night.touch ? 12 : 6)) d.drag = true;
    // While choosing a place by touch the finger moves the circle, not the map.
    if (d.drag && rig.zoomed && !(night.touch && night.aiming)) rig.dragBy(dx, dy);
  });
  const up = (e: PointerEvent, gone: boolean): void => {
    const p = host.play(), d = down.get(e.pointerId);
    down.delete(e.pointerId);
    if (down.size < 2) pinch = 0;
    if (!p || !d || gone || pinched) return;
    const { night, hud } = p;
    if (d.drag && !(night.touch && night.aiming)) {
      if (night.touch) night.pointer = null;
      return;
    }
    const was = night.open, ok = night.press(e.clientX, e.clientY);
    hud.pressed(ok, was !== null);
    if (night.touch) night.pointer = null;
  };
  view.addEventListener('pointerup', (e) => up(e, false));
  view.addEventListener('pointercancel', (e) => up(e, true));
  view.addEventListener('pointerleave', (e) => {
    const p = host.play();
    if (p && e.pointerType === 'mouse' && !down.size) p.night.pointer = null;
  });
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('wheel', (e) => {
    const p = host.play();
    if (!p) return;
    e.preventDefault();
    p.night.stage.rig.zoomAt(Math.exp(-clamp(e.deltaY, -60, 60) * 0.0045), e.clientX, e.clientY);
  }, { passive: false });
  // Two fingers on a trackpad or a phone must not zoom the page itself.
  for (const n of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(n, (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    host.wake();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase(), p = host.play();
    if (k === 'escape') {
      e.preventDefault();
      if (!p || !p.hud.escape()) host.menu();
      return;
    }
    if (!p) return;
    // Space and Enter press a focused button; everywhere else they are orders.
    if ((k === ' ' || k === 'enter') && t && t.tagName === 'BUTTON' && t.matches(':focus-visible')) return;
    if (p.hud.key(k)) e.preventDefault();
  });
};
