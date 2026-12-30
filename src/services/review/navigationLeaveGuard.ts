/**
 * Review Experience Step 2 — one opt-in leave guard for shared navigation.
 *
 * The app's navigation (sidebar, logo, account menu, notifications) lives
 * outside the review form and the router cannot block navigation. While the
 * main review form is open it registers its own leave path here; shared
 * navigation then asks it before going anywhere. With nothing registered,
 * every caller behaves exactly as before.
 *
 * Only the main review form (new review / edit review) registers. Timeline
 * Updates and every other page never do.
 */
import type { MouseEvent } from 'react';

export type LeaveAction = () => void | Promise<void>;
export type LeaveGuard = (action: LeaveAction) => void;

let current: { guard: LeaveGuard } | null = null;

/** Registers the open form's leave path. Returns the matching unregister. */
export function registerLeaveGuard(guard: LeaveGuard): () => void {
  const entry = { guard };
  current = entry;
  return () => {
    // A newer form may have registered meanwhile; never remove someone else's.
    if (current === entry) current = null;
  };
}

export const hasLeaveGuard = (): boolean => current !== null;

/** Runs `action` through the open form's leave path, or at once when there is none. */
export function runWithLeaveGuard(action: LeaveAction): void {
  if (current) current.guard(action);
  else void action();
}

/**
 * For links: with no form open, or for a click that opens a new tab or
 * window, does nothing and the link works normally. Otherwise the link's own
 * navigation is stopped and `go` runs once leaving is allowed.
 */
export function guardLinkClick(event: MouseEvent<HTMLElement>, go: LeaveAction): void {
  if (!current) return;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  current.guard(go);
}
