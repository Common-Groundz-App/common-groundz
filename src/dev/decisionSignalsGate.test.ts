import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('Decision Signals diagnostic environment authorization', () => {
  it('permits only the explicit Vite development server', async () => {
    vi.stubEnv('DEV', true); vi.stubEnv('PROD', false); vi.stubEnv('MODE', 'development');
    expect((await import('./decisionSignalsGate')).DecisionSignalsDiagnosticPage).not.toBeNull();
  });
  it('excludes the route in production builds and vite preview', async () => {
    vi.stubEnv('DEV', false); vi.stubEnv('PROD', true); vi.stubEnv('MODE', 'production');
    expect((await import('./decisionSignalsGate')).DecisionSignalsDiagnosticPage).toBeNull();
  });
  it('does not authorize a production build using --mode development', async () => {
    vi.stubEnv('DEV', false); vi.stubEnv('PROD', true); vi.stubEnv('MODE', 'development');
    expect((await import('./decisionSignalsGate')).DecisionSignalsDiagnosticPage).toBeNull();
  });
  it('does not authorize arbitrary custom modes', async () => {
    vi.stubEnv('DEV', true); vi.stubEnv('PROD', false); vi.stubEnv('MODE', 'test');
    expect((await import('./decisionSignalsGate')).DecisionSignalsDiagnosticPage).toBeNull();
  });
});