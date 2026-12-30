/**
 * Review Experience Step 2 — the app shell around the Review Hub and the main
 * review form (new review / edit review). Timeline Updates do not use it.
 *
 * - hub: a normal Common Groundz page (sidebar on desktop; top bar, bottom
 *   navigation and the standard footer on smaller screens).
 * - composer: sidebar on desktop only; on smaller screens the form's own
 *   header is the only bar and there is no bottom navigation. The compact
 *   footer opens its links in a new tab so an unfinished review is never lost.
 *
 * Leaving the form through the sidebar is protected by the form itself
 * (`navigationLeaveGuard`); the shell adds no leave logic of its own.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { VerticalTubelightNavbar } from '@/components/ui/vertical-tubelight-navbar';
import { BottomNavigation } from '@/components/navigation/BottomNavigation';
import Footer from '@/components/Footer';
import Logo from '@/components/Logo';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { useNotificationsContext } from '@/contexts/NotificationsContext';
import { cn } from '@/lib/utils';

export type ReviewShellVariant = 'hub' | 'composer';

const LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy' },
  { to: '/terms', label: 'Terms' },
  { to: '/cookies', label: 'Cookies' },
] as const;

export function ReviewShell({ variant, children }: { variant: ReviewShellVariant; children: React.ReactNode }) {
  const isHub = variant === 'hub';
  return (
    <div
      data-review-shell={variant}
      className={cn('flex min-h-[100dvh] flex-col bg-background', isHub && 'pb-[calc(4rem+env(safe-area-inset-bottom))] xl:pb-0')}
    >
      {isHub && <HubMobileHeader />}

      <div className="hidden xl:block">
        {/* No sidebar item stands for the review pages, so none is highlighted. */}
        <VerticalTubelightNavbar initialActiveTab="Review" className="fixed left-0 top-0 z-50 h-screen pl-4 pt-4" />
      </div>

      <div className={cn('flex min-w-0 flex-1 flex-col xl:ml-64', isHub && 'pt-16 xl:pt-0')}>
        <div className="flex-1">{children}</div>
        {isHub ? <Footer /> : <ComposerFooter />}
      </div>

      {isHub && (
        <div className="xl:hidden">
          <BottomNavigation />
        </div>
      )}
    </div>
  );
}

/** Same top bar as the other main pages on phones and tablets. */
function HubMobileHeader() {
  const { unreadCount, openNotifications } = useNotificationsContext();
  return (
    <div className="fixed left-0 right-0 top-0 z-40 border-b bg-background/90 backdrop-blur-sm xl:hidden">
      <div className="container mx-auto flex items-center justify-between p-3">
        <Logo size="sm" />
        <button
          type="button"
          onClick={openNotifications}
          aria-label="Notifications"
          className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-accent"
        >
          <Bell size={20} />
          <NotificationBadge count={unreadCount} variant="overlay" />
        </button>
      </div>
    </div>
  );
}

function ComposerFooter() {
  return (
    <footer className="border-t border-border px-4 py-2">
      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-x-4 text-xs text-muted-foreground">
        <span>© 2026 Common Groundz</span>
        <nav aria-label="Legal" className="flex items-center gap-1">
          {LEGAL_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-foreground"
            >
              {l.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
