/**
 * Review Experience Step 2 — the opt-in leave guard used by shared navigation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardLinkClick, hasLeaveGuard, registerLeaveGuard, runWithLeaveGuard } from '@/services/review/navigationLeaveGuard';

const click = (over: Record<string, unknown> = {}) =>
  ({ defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, preventDefault: vi.fn(), ...over }) as any;

let off: Array<() => void> = [];
const register = (g: Parameters<typeof registerLeaveGuard>[0]) => {
  const u = registerLeaveGuard(g);
  off.push(u);
  return u;
};
afterEach(() => {
  off.forEach((u) => u());
  off = [];
});

describe('no form open (every other page)', () => {
  it('actions run at once and links are left alone', () => {
    expect(hasLeaveGuard()).toBe(false);
    const action = vi.fn();
    runWithLeaveGuard(action);
    expect(action).toHaveBeenCalledTimes(1);
    const e = click();
    const go = vi.fn();
    guardLinkClick(e, go);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });
});

describe('a form is open', () => {
  it('hands the action to the form instead of running it', () => {
    const guard = vi.fn();
    register(guard);
    const action = vi.fn();
    runWithLeaveGuard(action);
    expect(action).not.toHaveBeenCalled();
    expect(guard).toHaveBeenCalledWith(action);
  });

  it('a plain link click is stopped and handed over; new-tab clicks are not', () => {
    const guard = vi.fn();
    register(guard);
    const go = vi.fn();
    const plain = click();
    guardLinkClick(plain, go);
    expect(plain.preventDefault).toHaveBeenCalled();
    expect(guard).toHaveBeenCalledWith(go);
    for (const over of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
      const e = click(over);
      guardLinkClick(e, go);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
    expect(guard).toHaveBeenCalledTimes(1);
  });

  it('unregistering restores normal behaviour', () => {
    const guard = vi.fn();
    const unregister = register(guard);
    unregister();
    expect(hasLeaveGuard()).toBe(false);
    const action = vi.fn();
    runWithLeaveGuard(action);
    expect(action).toHaveBeenCalledTimes(1);
    expect(guard).not.toHaveBeenCalled();
  });

  it('an older form closing late never removes the newer form\'s guard', () => {
    const older = vi.fn();
    const newer = vi.fn();
    const unregisterOlder = register(older);
    register(newer);
    unregisterOlder();
    expect(hasLeaveGuard()).toBe(true);
    const action = vi.fn();
    runWithLeaveGuard(action);
    expect(newer).toHaveBeenCalledWith(action);
    expect(older).not.toHaveBeenCalled();
  });
});
