// Generation only. Embedding models and OpenAI fallbacks are intentionally separate.
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_FEATURE_MODEL_ENV = {
  'generate-ai-summary': 'GEMINI_REVIEW_SUMMARY_MODEL',
  'generate-entity-ai-summary': 'GEMINI_ENTITY_SUMMARY_MODEL',
  'smart-assistant': 'GEMINI_ASSISTANT_MODEL',
  'extract-product-relationships': 'GEMINI_RELATIONSHIPS_MODEL',
  'update-user-memory': 'GEMINI_MEMORY_MODEL',
  'search-products': 'GEMINI_PRODUCT_SEARCH_MODEL',
  'classify-search-query': 'GEMINI_CLASSIFICATION_MODEL',
  'enrich-brand-data': 'GEMINI_BRAND_MODEL',
  'analyze-entity-url': 'GEMINI_URL_MODEL',
  'analyze-entity-url-v2': 'GEMINI_URL_V2_MODEL',
  'search-entity-candidates': 'GEMINI_GROUNDED_MODEL',
} as const;
export type GeminiFeature = keyof typeof GEMINI_FEATURE_MODEL_ENV;
type ReadEnv = (name: string) => string | undefined;
const readRuntimeEnv: ReadEnv = (name) =>
  (globalThis as typeof globalThis & { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env.get(name);

export function getGeminiModel(feature: GeminiFeature, readEnv: ReadEnv = readRuntimeEnv): string {
  const configured = readEnv(GEMINI_FEATURE_MODEL_ENV[feature])?.trim() || readEnv('GEMINI_MODEL')?.trim();
  // An old override must not silently undo the compatibility upgrade.
  if (!configured || /^gemini-(?:1\.5(?:-|$)|2\.0(?:-|$)|2\.5-flash(?:-latest)?$)/i.test(configured)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

export function geminiEndpoint(model: string, apiKey?: string): string {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  return apiKey ? `${endpoint}?key=${encodeURIComponent(apiKey)}` : endpoint;
}

// Log only enumerated provider categories; never provider messages, request URLs,
// prompts, responses, headers, identifiers or credentials.
export async function logAIProviderFailure(feature: GeminiFeature, provider: 'gemini' | 'openai', response: Response): Promise<void> {
  let category = 'provider_error';
  try {
    const body = await response.clone().json();
    const known = ['RESOURCE_EXHAUSTED', 'INVALID_ARGUMENT', 'UNAUTHENTICATED', 'PERMISSION_DENIED', 'NOT_FOUND', 'UNAVAILABLE', 'insufficient_quota', 'credit_balance_exhausted', 'invalid_api_key'];
    const code = [body?.error?.status, body?.error?.code].find(value => known.includes(value));
    if (code) category = code;
  } catch { /* Non-JSON errors are still represented by HTTP status. */ }
  console.warn('[ai-provider-failure]', { feature, provider, status: response.status, category });
}
