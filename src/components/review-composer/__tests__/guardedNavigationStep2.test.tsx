/**
 * Review Experience Step 2 — every way out through the shared navigation asks
 * the open review form first, and behaves exactly as before on other pages.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  signOut: vi.fn(async () => undefined),
  openNotifications: vi.fn(),
  closeNotifications: vi.fn(),
  markAsRead: vi.fn(),
  toast: vi.fn(),
  destination: { kind: 'route', path: '/post/p1' } as any,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.co' }, signOut: m.signOut }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: m.toast }) }));
vi.mock('@/hooks/use-profile-cache', () => ({ useProfile: () => ({ data: { displayName: 'Asha', username: 'asha', initials: 'A' }, isLoading: false }) }));
vi.mock('@/hooks/useCanonicalProfileUrl', () => ({ useCanonicalProfileUrl: () => ({ profileUrl: '/u/asha' }) }));
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ getThemedValue: (a: unknown) => a }) }));
vi.mock('@/components/SearchDialog', () => ({ SearchDialog: () => null }));
vi.mock('@/components/notifications/NotificationBadge', () => ({ NotificationBadge: () => null }));
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: any) => <>{children}</>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuSeparator: () => null,
  DropdownMenuItem: ({ children, asChild, onClick }: any) => (asChild ? <>{children}</> : <button onClick={onClick}>{children}</button>),
}));
vi.mock('@/contexts/NotificationsContext', () => ({
  useNotificationsContext: () => ({
    notifications: [], unreadNotifications: [], all: {}, unread: {}, unreadCount: 0, countStatus: 'ready', loadedUnreadCount: 0,
    markAsRead: m.markAsRead, markAllAsRead: vi.fn(), markAllPending: false, historyStale: false, isRevalidating: false,
    refreshUnreadHistory: vi.fn(), setUnreadLaneActive: vi.fn(), isRecovering: false, loading: false, isUnreadInitialLoad: false,
    markingAsRead: false, lastRefresh: null, isOnline: true, isRefreshing: false, fetchAll: vi.fn(), realtimeStatus: 'ok',
    isNotificationsOpen: true, closeNotifications: m.closeNotifications, setNotificationsOpen: vi.fn(), openNotifications: m.openNotifications,
  }),
}));
vi.mock('@/components/ui/sheet', () => {
  const Pass = ({ children }: any) => <div>{children}</div>;
  return { Sheet: Pass, SheetContent: Pass, SheetHeader: Pass, SheetTitle: Pass, SheetDescription: Pass };
});
vi.mock('@/components/notifications/NotificationList', () => ({
  NotificationList: (p: any) =>
    p.emptyMessage ? null : (
      <button onClick={(e) => p.onNotificationClick({ unreadEventIds: ['n1'], representative: {} }, e)}>a notification</button>
    ),
}));
vi.mock('@/utils/notificationDestination', () => ({
  resolveNotificationDestination: () => m.destination,
  destinationUnavailableMessage: () => 'gone',
}));

import { VerticalTubelightNavbar } from '@/components/ui/vertical-tubelight-navbar';
import { NotificationDrawer } from '@/components/notifications/NotificationDrawer';
import { registerLeaveGuard, type LeaveAction } from '@/services/review/navigationLeaveGuard';

let path = '';
function Probe() {
  const l = useLocation();
  path = l.pathname + l.search;
  return null;
}
function open(ui: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={['/review/write/toit']}>
      <Probe />
      {ui}
      <Routes>
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>,
  );
}

/** Stands in for the open review form: it holds the request until decided. */
let held: LeaveAction[] = [];
let unregister: (() => void) | null = null;
const openForm = () => {
  unregister = registerLeaveGuard((action) => {
    held.push(action);
  });
};
const confirmLeave = async () => {
  const a = held.shift()!;
  await act(async () => {
    await a();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  held = [];
  m.destination = { kind: 'route', path: '/post/p1' };
});
afterEach(() => {
  unregister?.();
  unregister = null;
  cleanup();
});

const START = '/review/write/toit';
const sidebarExits: Array<[string, () => HTMLElement, string]> = [
  ['Home', () => screen.getByRole('link', { name: 'Home' }), '/home'],
  ['Explore', () => screen.getByRole('link', { name: 'Explore' }), '/explore'],
  ['My Stuff', () => screen.getByRole('link', { name: 'My Stuff' }), '/my-stuff'],
  ['Profile', () => screen.getByRole('link', { name: 'Profile' }), '/u/asha'],
  ['Settings', () => screen.getAllByRole('link', { name: 'Settings' })[0], '/settings'],
  ['the logo', () => screen.getByRole('link', { name: 'Common Groundz Logo' }), '/'],
  ['View Profile (account menu)', () => screen.getByRole('link', { name: 'View Profile' }), '/u/asha'],
  ['Settings (account menu)', () => screen.getAllByRole('link', { name: 'Settings' })[1], '/settings'],
];

describe('sidebar while a review form is open', () => {
  it.each(sidebarExits)('%s asks the form first; staying keeps the address, leaving goes there', async (_name, find, to) => {
    openForm();
    open(<VerticalTubelightNavbar />);
    fireEvent.click(find());
    expect(path).toBe(START);
    expect(held).toHaveLength(1);
    // "Keep editing": the request is simply dropped — nothing moved.
    held = [];
    expect(path).toBe(START);
    fireEvent.click(find());
    await confirmLeave();
    expect(path).toBe(to);
  });

  it('a click that opens a new tab is left alone', () => {
    openForm();
    open(<VerticalTubelightNavbar />);
    fireEvent.click(screen.getByRole('link', { name: 'Home' }), { ctrlKey: true });
    expect(held).toHaveLength(0);
  });

  it('Sign out waits for the form: staying keeps the session, leaving signs out', async () => {
    openForm();
    open(<VerticalTubelightNavbar />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(m.signOut).not.toHaveBeenCalled();
    expect(held).toHaveLength(1);
    await confirmLeave();
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it('opening notifications is not leaving', () => {
    openForm();
    open(<VerticalTubelightNavbar />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(m.openNotifications).toHaveBeenCalled();
    expect(held).toHaveLength(0);
    expect(path).toBe(START);
  });
});

describe('sidebar on every other page (no form open)', () => {
  it.each(sidebarExits)('%s navigates at once', (_name, find, to) => {
    open(<VerticalTubelightNavbar />);
    fireEvent.click(find());
    expect(path).toBe(to);
  });

  it('Sign out runs at once', () => {
    open(<VerticalTubelightNavbar />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('notifications panel', () => {
  it('a notification that goes somewhere asks the open form first', async () => {
    openForm();
    open(<NotificationDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'a notification' }));
    expect(path).toBe(START);
    expect(held).toHaveLength(1);
    await confirmLeave();
    expect(path).toBe('/post/p1');
  });

  it('a notification with nowhere to go only shows its message', () => {
    openForm();
    m.destination = { kind: 'unavailable', reason: 'deleted' };
    open(<NotificationDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'a notification' }));
    expect(held).toHaveLength(0);
    expect(m.toast).toHaveBeenCalled();
    expect(path).toBe(START);
  });

  it('with no form open it navigates at once, as before', () => {
    open(<NotificationDrawer />);
    fireEvent.click(screen.getByRole('button', { name: 'a notification' }));
    expect(path).toBe('/post/p1');
    expect(m.markAsRead).toHaveBeenCalledWith(['n1']);
    expect(m.closeNotifications).toHaveBeenCalled();
  });
});
