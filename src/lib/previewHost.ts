const PREVIEW_SUFFIXES = ['.lovable.app', '.gpt-eng.com', '.gptengineer.run'];
const LIVE_PREVIEW_SUFFIXES = ['.lovableproject.com', '.lovableproject-dev.com'];
const STATIC_PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const DEV_PROJECT_LABEL = /^project--[0-9a-f-]{36}-dev$/;
const BRANDED_LIVE_LABEL = /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/;

/** True for Lovable preview hosts only; the published site and custom domains are never previews. */
export function isLovablePreviewHost(hostname: string | null | undefined): boolean {
  const host = (hostname ?? '').toLowerCase();
  if (!host) return false;
  if (LIVE_PREVIEW_SUFFIXES.some(suffix => host.endsWith(suffix))) return true;
  const suffix = PREVIEW_SUFFIXES.find(s => host.endsWith(s));
  if (!suffix) return false;
  const labels = host.slice(0, -suffix.length).split('.');
  const first = labels[0];
  if (STATIC_PREVIEW_LABEL.test(first)) return labels.length <= 2;
  if (DEV_PROJECT_LABEL.test(first)) return labels.length === 1;
  if (BRANDED_LIVE_LABEL.test(first)) return labels.length === 2;
  return false;
}

/**
 * Preview-only experiments: the local dev server or a Lovable preview host.
 * Built previews are production builds, so the host decides there. Never true under tests.
 */
export function isPreviewEnvironment(): boolean {
  if (import.meta.env.MODE === 'test') return false;
  if (import.meta.env.DEV && import.meta.env.MODE === 'development') return true;
  return typeof window !== 'undefined' && isLovablePreviewHost(window.location.hostname);
}
