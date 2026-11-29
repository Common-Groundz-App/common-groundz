import React from 'react';
import { Lock, EyeOff, User } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** Card-top privacy banner; mirrors the "From Your Circle" banner layout. */
export const PRIVATE_CARD_CLASSES =
  'border border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20';

export const PrivateReviewBanner: React.FC<{ action?: React.ReactNode; className?: string }> = ({ action, className = 'mb-4' }) => (
  <div className={`flex items-center gap-2 ${action ? 'flex-nowrap' : 'flex-wrap'} ${className}`} data-testid="private-review-banner">
    <Badge className="shrink-0 bg-amber-600 text-white hover:bg-amber-600 dark:bg-amber-500 dark:text-amber-950">
      <Lock className="w-3 h-3 mr-1" aria-hidden="true" />
      Private
    </Badge>
    <EyeOff className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
    <span className="min-w-0 text-sm font-medium text-amber-800 dark:text-amber-300">Only visible to you</span>
    {action && <div className="ml-auto shrink-0">{action}</div>}
  </div>
);

/** Neutral identity banner for the signed-in author's pinned Public review. */
export const OwnerPublicBanner: React.FC<{ action?: React.ReactNode; className?: string }> = ({ action, className = 'mb-4' }) => (
  <div className={`flex flex-nowrap items-center gap-2 ${className}`} data-testid="owner-public-banner">
    <Badge variant="secondary" className="shrink-0 font-medium">
      <User className="w-3 h-3 mr-1" aria-hidden="true" />
      Your Review · Public
    </Badge>
    {action && <div className="ml-auto shrink-0">{action}</div>}
  </div>
);

export const PrivateBadge: React.FC = () => (
  <Badge className="bg-amber-600 text-white hover:bg-amber-600 dark:bg-amber-500 dark:text-amber-950 text-xs px-2 py-0" title="Only visible to you">
    <Lock className="w-3 h-3 mr-1" aria-hidden="true" />
    Private
  </Badge>
);
