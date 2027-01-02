import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_GEMINI_MODEL, GEMINI_FEATURE_MODEL_ENV, getGeminiModel, geminiEndpoint, logAIProviderFailure } from '../../../supabase/functions/_shared/aiModels';

describe('central Gemini configuration', () => {
  it('uses the requested stable default for all eleven features', () => {
    expect(Object.keys(GEMINI_FEATURE_MODEL_ENV)).toHaveLength(11);
    for (const feature of Object.keys(GEMINI_FEATURE_MODEL_ENV) as Array<keyof typeof GEMINI_FEATURE_MODEL_ENV>) {
      expect(getGeminiModel(feature, () => undefined)).toBe('gemini-3.5-flash-lite');
    }
  });
  it('keeps grounding independently configurable and feature settings ahead of general settings', () => {
    const env = { GEMINI_GROUNDED_MODEL: 'gemini-supported-grounding', GEMINI_MODEL: 'gemini-supported-general' };
    expect(getGeminiModel('search-entity-candidates', name => env[name])).toBe('gemini-supported-grounding');
    expect(getGeminiModel('smart-assistant', name => env[name])).toBe('gemini-supported-general');
  });
  it.each(['gemini-1.5-flash', 'gemini-1.5-flash-latest', 'gemini-1.5-pro', 'gemini-2.0-flash-exp', 'gemini-2.5-flash'])('cannot reintroduce retired override %s', model => {
    expect(getGeminiModel('search-entity-candidates', () => model)).toBe(DEFAULT_GEMINI_MODEL);
  });
  it('centralizes endpoint construction with optional credentials', () => {
    expect(geminiEndpoint(DEFAULT_GEMINI_MODEL)).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
    expect(geminiEndpoint('gemini-test', 'synthetic&key')).toContain('?key=synthetic%26key');
  });
  it('logs only approved status categories, not provider messages or response content', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await logAIProviderFailure('smart-assistant', 'gemini', new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED', code: 402, message: 'SENSITIVE_SYNTHETIC_TEXT' } }), { status: 402 }));
      expect(warn).toHaveBeenCalledWith('[ai-provider-failure]', { feature: 'smart-assistant', provider: 'gemini', status: 402, category: 'RESOURCE_EXHAUSTED' });
      expect(JSON.stringify(warn.mock.calls)).not.toContain('SENSITIVE_SYNTHETIC_TEXT');
    } finally { warn.mockRestore(); }
  });
  it('all affected active files use shared settings and no old model endpoints remain', () => {
    const root = join(process.cwd(), 'supabase/functions');
    for (const feature of Object.keys(GEMINI_FEATURE_MODEL_ENV)) {
      const dir = join(root, feature);
      for (const file of readdirSync(dir).filter(name => name.endsWith('.ts') && !name.includes('test'))) {
        const src = readFileSync(join(dir, file), 'utf8');
        expect(src).not.toMatch(/gemini-(?:1\.5|2\.0|2\.5)/);
        if (src.includes('geminiEndpoint(')) expect(src).toContain("../_shared/aiModels.ts");
      }
    }
  });
});

// Execute the real summary functions in an isolated runtime. The HTTP handler is
// registered but never invoked; all fetches use synthetic responses, not keys.
function loadSummary(feature: string, fetchMock: ReturnType<typeof vi.fn>) {
  const source = readFileSync(join(process.cwd(), 'supabase/functions', feature, 'index.ts'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const context: any = {
    exports: {}, Response, Date, fetch: fetchMock,
    console: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
    Deno: { serve: vi.fn(), env: { get: () => 'synthetic-test-credential' } },
    require: (name: string) => name.includes('aiModels') ? { getGeminiModel: () => DEFAULT_GEMINI_MODEL, geminiEndpoint, logAIProviderFailure: vi.fn() } : {},
  };
  runInNewContext(code, context);
  return context;
}
const review = { title: 'Synthetic test review', description: 'Synthetic test content', rating: 4, created_at: '2026-01-01T00:00:00Z' };
const update = { comment: 'Still useful after a month', created_at: '2026-02-01T00:00:00Z', review_id: 'synthetic-review' };
function callSummary(ctx: any, feature: string) {
  return feature === 'generate-ai-summary' ? ctx.generateAISummary(review, [update]) : ctx.generateEntityAISummary({ name: 'Synthetic entity', type: 'product' }, [review], [update]);
}
for (const feature of ['generate-ai-summary', 'generate-entity-ai-summary']) {
  describe(`${feature} real provider fallback`, () => {
    it('falls back once from Gemini failure to the unchanged GPT-4o-mini model', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 402 })).mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: 'Synthetic fallback summary' } }] })));
      const ctx = loadSummary(feature, fetchMock);
      expect(await callSummary(ctx, feature)).toEqual({ text: 'Synthetic fallback summary', model: 'gpt-4o-mini' });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(JSON.parse(fetchMock.mock.calls[1][1].body).model).toBe('gpt-4o-mini');
    });
    it('reports no summary when both providers fail, with no retry loop', async () => {
      const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}', { status: 429 })));
      expect(await callSummary(loadSummary(feature, fetchMock), feature)).toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    it('joins answer parts and excludes thinking text without invoking the fallback', async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, text: 'Hidden reasoning' }, { text: 'Synthetic ' }, { text: 'summary' }] } }] })));
      expect(await callSummary(loadSummary(feature, fetchMock), feature)).toEqual({ text: 'Synthetic summary', model: DEFAULT_GEMINI_MODEL });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    it('keeps the existing no-data gate ahead of any provider expenditure', async () => {
      const fetchMock = vi.fn(); const ctx = loadSummary(feature, fetchMock);
      const result = feature === 'generate-ai-summary' ? await ctx.generateAISummary(review, []) : await ctx.generateEntityAISummary({ name: 'Synthetic' }, [], []);
      expect(result).toBeNull(); expect(fetchMock).not.toHaveBeenCalled();
    });
  });
}

describe('grounded discovery fails closed without source evidence', () => {
  function loadDiscovery(groundingMetadata: object) {
    const source = readFileSync(join(process.cwd(), 'supabase/functions/search-entity-candidates/index.ts'), 'utf8');
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const context: any = {
      exports: {}, Response, URL, AbortController, setTimeout, clearTimeout,
      fetch: vi.fn().mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"candidates":[]}' }] }, groundingMetadata }] }))),
      console: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
      Deno: { env: { get: () => undefined } },
      require: (name: string) => name.includes('aiModels') ? { getGeminiModel, geminiEndpoint, logAIProviderFailure } : { serve: vi.fn() },
    };
    runInNewContext(code, context);
    return context;
  }
  it('rejects an HTTP 200 without actual grounded sources', async () => {
    const ctx = loadDiscovery({});
    const result = await ctx.callGemini('synthetic-key', DEFAULT_GEMINI_MODEL, 'synthetic query', null);
    expect(result.errorCode).toBe('grounding_unavailable');
    expect(result.candidates).toHaveLength(0);
    expect(result.hasSearchEntryPoint).toBe(false);
  });
  it('accepts genuine source metadata without inventing candidates', async () => {
    const ctx = loadDiscovery({ groundingChunks: [{ web: { uri: 'https://example.com', title: 'Synthetic public source' } }] });
    const result = await ctx.callGemini('synthetic-key', DEFAULT_GEMINI_MODEL, 'synthetic query', null);
    expect(result.errorCode).toBeNull();
    expect(result.groundingSources).toHaveLength(1);
    expect(result.candidates).toHaveLength(0);
  });
});
