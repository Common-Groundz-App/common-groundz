/**
 * Review Experience Step 2 — what surrounds the Review Hub and the main
 * review form at each screen size (classes decide visibility by breakpoint).
 */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const openNotifications = vi.fn();
const navbarProps = vi.fn();
vi.mock('@/components/ui/vertical-tubelight-navbar', () => ({
  VerticalTubelightNavbar: (p: any) => {
    navbarProps(p);
    return <nav data-testid="sidebar" />;
  },
}));
vi.mock('@/components/navigation/BottomNavigation', () => ({ BottomNavigation: () => <div data-testid="bottom-nav" /> }));
vi.mock('@/components/Footer', () => ({ default: () => <footer data-testid="standard-footer" /> }));
vi.mock('@/components/Logo', () => ({ default: () => <span data-testid="logo" /> }));
vi.mock('@/components/notifications/NotificationBadge', () => ({ NotificationBadge: () => null }));
vi.mock('@/contexts/NotificationsContext', () => ({ useNotificationsContext: () => ({ unreadCount: 2, openNotifications }) }));

import { ReviewShell } from '../screen/ReviewShell';

const open = (variant: 'hub' | 'composer') =>
  render(
    <MemoryRouter>
      <ReviewShell variant={variant}>
        <p>page content</p>
      </ReviewShell>
    </MemoryRouter>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Review Hub shell', () => {
  it('has the sidebar, the phone top bar, bottom navigation and the standard footer', () => {
    open('hub');
    expect(screen.getByText('page content')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar').parentElement).toHaveClass('hidden', 'xl:block');
    expect(screen.getByTestId('logo')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav').parentElement).toHaveClass('xl:hidden');
    expect(screen.getByTestId('standard-footer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(openNotifications).toHaveBeenCalledTimes(1);
  });

  it('no sidebar item is highlighted for the review pages', () => {
    open('hub');
    const { initialActiveTab } = navbarProps.mock.calls[0][0];
    expect(['Home', 'Explore', 'My Stuff', 'Profile', 'Notifications', 'Settings']).not.toContain(initialActiveTab);
    expect(initialActiveTab).toBeTruthy();
  });
});

describe('main review form shell', () => {
  it('keeps the sidebar but has no phone top bar and no bottom navigation', () => {
    open('composer');
    expect(screen.getByText('page content')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar').parentElement).toHaveClass('hidden', 'xl:block');
    expect(screen.queryByTestId('bottom-nav')).toBeNull();
    expect(screen.queryByTestId('logo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
    expect(screen.queryByTestId('standard-footer')).toBeNull();
  });

  it('footer links open in a new tab, so the unfinished review stays open', () => {
    open('composer');
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/privacy', '/terms', '/cookies']);
    for (const l of links) {
      expect(l).toHaveAttribute('target', '_blank');
      expect(l.getAttribute('rel')).toContain('noopener');
    }
  });
});
