import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const oauth = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signInWithOAuth: oauth, setSession: async () => ({ error: null }) } } }));
vi.mock('@/components/Logo', () => ({ default: () => null }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
vi.mock('@/services/feedbackService', () => ({ feedbackActions: { signin: vi.fn() } }));
vi.mock('@/lib/authGateway', () => ({ loginViaGateway: async () => ({ data: { session: { access_token: 'mock', refresh_token: 'mock' } } }), formatRateLimitError: vi.fn() }));
import { AuthPromptProvider } from '@/contexts/AuthPromptContext';
import { useReviewDiscoveryControls } from '@/hooks/reviews/use-review-discovery-controls';
import { readReviewDiscoveryIntent, reviewDiscoveryReturnPath, REVIEW_DISCOVERY_INTENT_KEY } from '@/utils/reviewDiscoveryAuthIntent';
import GoogleSignInButton from '@/components/auth/GoogleSignInButton';
import SignInForm from '@/components/auth/SignInForm';
const path = '/entity/isha-foundation-chikkaballapura';
function Harness() {
  const controls = useReviewDiscoveryControls('entity', path, auth.user?.id ?? null, false, () => {});
  const location = useLocation();
  return <><button onClick={() => controls.selectSort('forYou')}>Choose For You</button>
    <button onClick={controls.toggleCircle}>Choose Circle</button>
    <output data-testid="choice">{controls.sortBy}:{String(controls.networkOnly)}</output>
    <output data-testid="location">{location.pathname}</output>
    <output data-testid="return-path">{reviewDiscoveryReturnPath(location.state)}</output>
  </>;
}
const view = () => <MemoryRouter initialEntries={[path]}><AuthPromptProvider><Harness /></AuthPromptProvider></MemoryRouter>;
afterEach(() => { cleanup(); auth.user = null; sessionStorage.clear(); oauth.mockClear(); });

describe('real authentication prompt lifecycle for review discovery', () => {
  it.each(['Not now', 'Close'])('dismissal through %s preserves the current sort and cancels continuation', label => {
    render(view()); fireEvent.click(screen.getByRole('button', { name: 'Choose For You' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByTestId('choice').textContent).toBe('mostRecent:false');
    expect(readReviewDiscoveryIntent()).toBeNull();
  });
  it('email login persists the intent and carries a validated entity return destination', () => {
    render(view()); fireEvent.click(screen.getByRole('button', { name: 'Choose Circle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByTestId('location').textContent).toBe('/auth');
    expect(screen.getByTestId('return-path').textContent).toBe(path);
    expect(readReviewDiscoveryIntent()?.kind).toBe('circle');
  });
  it('Google login preserves the entity return path and pending For You request', async () => {
    render(view()); fireEvent.click(screen.getByRole('button', { name: 'Choose For You' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(oauth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}${path}` } }));
    expect(readReviewDiscoveryIntent()?.kind).toBe('forYou');
  });
  it('successful in-place sign-in closes the actual prompt and applies the requested sort', () => {
    const ui = render(view()); fireEvent.click(screen.getByRole('button', { name: 'Choose For You' }));
    auth.user = { id: 'me' }; ui.rerender(view());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByTestId('choice').textContent).toBe('forYou:false');
  });
  it('email sign-in returns to the requesting entity rather than home', async () => {
    sessionStorage.setItem(REVIEW_DISCOVERY_INTENT_KEY, JSON.stringify({ entityId: 'entity', path, kind: 'circle', sort: 'highestRated' }));
    function Location() { const location = useLocation(); return <output data-testid="destination">{location.pathname}</output>; }
    render(<MemoryRouter initialEntries={[{ pathname: '/auth', state: { reviewDiscoveryReturnPath: path } }]}><SignInForm /><Location /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Email' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'fixture-only' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    await waitFor(() => expect(screen.getByTestId('destination').textContent).toBe(path));
  });
  it('rejects an external pending return path and preserves normal OAuth destination', async () => {
    sessionStorage.setItem(REVIEW_DISCOVERY_INTENT_KEY, JSON.stringify({ entityId: 'entity', path: '//example.invalid', kind: 'forYou', sort: 'mostRecent' }));
    expect(readReviewDiscoveryIntent()).toBeNull();
    expect(reviewDiscoveryReturnPath({ reviewDiscoveryReturnPath: '//example.invalid' })).toBeUndefined();
    render(<GoogleSignInButton redirectPath="//example.invalid" />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => expect(oauth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/` } }));
  });
});
