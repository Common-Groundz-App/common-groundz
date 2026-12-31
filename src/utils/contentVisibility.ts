/** Validate database values at the application boundary without promoting unknown visibility to Public. */
export type ContentVisibility = 'public' | 'private';

export function parseContentVisibility(value: unknown): ContentVisibility {
  if (value === 'public' || value === 'private') return value;
  throw new Error('Unsupported content visibility');
}
