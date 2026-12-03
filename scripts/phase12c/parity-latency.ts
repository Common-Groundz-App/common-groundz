// Phase 12C read-only parity + latency audit (guest/anon REST). No writes.
// Usage: bun scripts/phase12c/parity-latency.ts <entityId>...
const URL = process.env.VITE_SUPABASE_URL!; const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
const h = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const rpc = async (fn: string, body: unknown) => {
  const t = performance.now();
  const r = await fetch(`${URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { ...h, 'Accept-Encoding': 'gzip' }, body: JSON.stringify(body) });
  const text = await r.text(); return { ms: performance.now() - t, status: r.status, bytes: text.length, json: JSON.parse(text) };
};
const pct = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return { p50: +s[Math.floor(s.length * .5)].toFixed(0), p95: +s[Math.min(s.length - 1, Math.floor(s.length * .95))].toFixed(0) }; };
const out: any[] = [];
for (const id of process.argv.slice(2)) {
  const live = (await rpc('get_entity_live_stats', { p_entity_id: id })).json[0];
  const sig = (await rpc('get_entity_decision_signals', { p_entity_id: id })).json;
  const rv = await (await fetch(`${URL}/rest/v1/reviews?select=rating,latest_rating,user_id&entity_id=eq.${id}&status=eq.published&visibility=eq.public`, { headers: h })).json();
  // useTrustMetrics breakdown: all public rows, floor(effective), percentage of rows
  const b: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rv.forEach((r: any) => { const e = r.latest_rating ?? r.rating; if (e >= 1 && e <= 5) b[Math.floor(e)]++; });
  const c = sig.community; const n = c.rating.respondents;
  const newPct = Object.fromEntries(['1','2','3','4','5'].map(k => [k, n ? Math.round(c.rating.distribution[k] / n * 100) : 0]));
  const oldPct = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, rv.length ? Math.round(v / rv.length * 100) : 0]));
  const lat: number[] = []; let bytes = 0;
  for (let i = 0; i < 10; i++) { const r = await rpc('get_entity_decision_signals', { p_entity_id: id }); lat.push(r.ms); bytes = r.bytes; }
  const latOld: number[] = []; for (let i = 0; i < 10; i++) latOld.push((await rpc('get_entity_live_stats', { p_entity_id: id })).ms);
  out.push({ id, live_count: live?.review_count, new_total: c.total_reviews, new_rating_n: n,
    live_avg: live?.average_rating, new_avg: c.rating.average, new_avg_1dp: c.rating.average == null ? null : Math.round(c.rating.average * 10) / 10,
    old_dist_pct: oldPct, new_dist_pct: newPct, old_rows: rv.length,
    rec_live_is_recommended: live?.recommendation_count, rec_new: c.recommendation,
    circle: sig.circle, eligible: sig.entity_eligible,
    signals_ms: pct(lat), live_ms: pct(latOld), payload_bytes: bytes });
}
console.log(JSON.stringify(out, null, 1));
