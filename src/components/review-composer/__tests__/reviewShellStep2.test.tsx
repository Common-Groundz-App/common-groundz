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
  it('has the sidebar, phone top bar and bottom navigation, without a footer', () => {
    const { container } = open('hub');
    expect(screen.getByText('page content')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar').parentElement).toHaveClass('hidden', 'xl:block');
    expect(screen.getByTestId('logo')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav').parentElement).toHaveClass('xl:hidden');
    expect(container.querySelector('footer')).toBeNull();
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
  it('keeps the sidebar but has no phone top bar, bottom navigation or footer', () => {
    const { container } = open('composer');
    expect(screen.getByText('page content')).toBeInTheDocument();
    expect(screen.getByTestId('sidebar').parentElement).toHaveClass('hidden', 'xl:block');
    expect(screen.queryByTestId('bottom-nav')).toBeNull();
    expect(screen.queryByTestId('logo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
    expect(container.querySelector('footer')).toBeNull();
  });

  it('does not reserve a compact footer or render its legal links', () => {
    const { container } = open('composer');
    expect(container.querySelector('footer')).toBeNull();
    expect(screen.queryByRole('link', { name: /Privacy/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Terms/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Cookies/ })).toBeNull();
  });
});
