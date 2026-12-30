/**
 * Review Experience Step 2 — the app shell around the Review Hub and the main
 * review form (new review / edit review). Timeline Updates do not use it.
 *
 * - hub: a normal Common Groundz page (sidebar on desktop; top bar and bottom
 *   navigation on smaller screens), without a footer.
 * - composer: sidebar on desktop only; on smaller screens the form's own
 *   header is the only bar and there is no bottom navigation or footer.
 *
 * Leaving the form through the sidebar is protected by the form itself
 * (`navigationLeaveGuard`); the shell adds no leave logic of its own.
 */
import React from 'react';
import { Bell } from 'lucide-react';
import { VerticalTubelightNavbar } from '@/components/ui/vertical-tubelight-navbar';
import { BottomNavigation } from '@/components/navigation/BottomNavigation';
import Logo from '@/components/Logo';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { useNotificationsContext } from '@/contexts/NotificationsContext';
import { cn } from '@/lib/utils';

export type ReviewShellVariant = 'hub' | 'composer';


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

      <div className={cn('min-w-0 flex-1 xl:ml-64', isHub && 'pt-16 xl:pt-0')}>{children}</div>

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
