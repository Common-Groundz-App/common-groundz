import { lazy } from 'react';

// Vite preview serves a build: it must never enable this route, even in --mode development.
export const DecisionSignalsDiagnosticPage =
  import.meta.env.DEV && !import.meta.env.PROD && import.meta.env.MODE === 'development'
    ? lazy(() => import('./DecisionSignalsDiagnostics'))
    : null;