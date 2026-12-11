"""Step 3B real-data parity. Read-only: copies PUBLIC published reviews (as any
guest can read them) into the throwaway local database and compares outputs.
  fetch   -> /tmp/step3b/live.sql + /tmp/step3b/live-rpc.json (guest RPC results)
  compare -> live RPC vs local CURRENT functions, then CURRENT vs Step 3B draft
"""
import json, os, sys, urllib.request, urllib.parse
OUT = '/tmp/step3b'
def env():
    vals = dict(os.environ)
    for line in open('.env'):
        if '=' in line and not line.startswith('#'):
            k, v = line.strip().split('=', 1); vals.setdefault(k, v.strip('"'))
    return vals['VITE_SUPABASE_URL'], vals['VITE_SUPABASE_PUBLISHABLE_KEY']
def call(path, body=None):
    url, key = env()
    req = urllib.request.Request(url + '/rest/v1/' + path, headers={'apikey': key, 'Content-Type': 'application/json'},
                                 data=None if body is None else json.dumps(body).encode())
    return json.load(urllib.request.urlopen(req, timeout=30))
def chunks(xs, n=40):
    for i in range(0, len(xs), n): yield xs[i:i + n]
def fetch():
    reviews = call('reviews?select=id,user_id,entity_id,category,rating,latest_rating,status,visibility,created_at,metadata'
                   '&visibility=eq.public&status=eq.published&entity_id=not.is.null&order=id&limit=1000')
    assert len(reviews) < 1000
    for r in reviews:
        m = r['metadata'] if isinstance(r['metadata'], dict) else None
        r['metadata'] = None if m is None else {k: m[k] for k in ('questionnaire', 'food_tags') if k in m}
    ids = sorted({r['entity_id'] for r in reviews})
    entities, updates = [], []
    for c in chunks(ids): entities += call('entities?select=id,type,is_deleted,approval_status&id=in.(%s)' % ','.join(c))
    for c in chunks([r['id'] for r in reviews]):
        updates += call('review_updates?select=id,review_id,user_id,rating,would_recommend,created_at&review_id=in.(%s)' % ','.join(c))
    visible = {e['id'] for e in entities}
    reviews = [r for r in reviews if r['entity_id'] in visible]
    kept = {r['id'] for r in reviews}
    updates = [u for u in updates if u['review_id'] in kept]
    q = lambda rows: "$live$" + json.dumps(rows) + "$live$::jsonb"
    sql = f"""ALTER TABLE public.reviews ALTER COLUMN rating TYPE numeric;
ALTER TABLE public.review_updates ALTER COLUMN rating TYPE numeric;
INSERT INTO public.entities SELECT * FROM jsonb_to_recordset({q(entities)}) AS e(id uuid,type public.entity_type,is_deleted boolean,approval_status text);
INSERT INTO public.reviews(id,user_id,entity_id,category,rating,latest_rating,metadata,status,visibility,created_at)
 SELECT id,user_id,entity_id,category,rating,latest_rating,metadata,status,visibility,created_at FROM jsonb_to_recordset({q(reviews)})
 AS r(id uuid,user_id uuid,entity_id uuid,category text,rating numeric,latest_rating numeric,metadata jsonb,status text,visibility public.recommendation_visibility,created_at timestamptz);
INSERT INTO public.review_updates SELECT id,review_id,user_id,rating,would_recommend,created_at FROM jsonb_to_recordset({q(updates)})
 AS u(id uuid,review_id uuid,user_id uuid,rating numeric,would_recommend text,created_at timestamptz);
"""
    open(f'{OUT}/live.sql', 'w').write(sql)
    rpc = {i: call('rpc/get_entity_decision_signals', {'p_entity_id': i}) for i in sorted(visible)}
    json.dump(rpc, open(f'{OUT}/live-rpc.json', 'w'))
    print(f'fetched {len(entities)} entities, {len(reviews)} public reviews, {len(updates)} updates, {len(rpc)} live RPC results')
def strip(scope):
    """Remove everything Step 3B is allowed to change, leaving the protected output."""
    if scope is None: return None
    s = json.loads(json.dumps(scope))
    for field, group in s['curated'].items():
        group['tags'] = [{k: v for k, v in t.items() if k != 'source'} for t in group['tags'] if not t['id'].startswith('custom:')]
    return s
def compare():
    live = json.load(open(f'{OUT}/live-rpc.json')); before = json.load(open(f'{OUT}/live-before.json')); after = json.load(open(f'{OUT}/live-after.json'))
    mism = [i for i in live if live[i] != before[i]]
    print(f'live RPC == local CURRENT functions: {len(live) - len(mism)}/{len(live)} entities identical')
    assert not mism, mism
    same = changed = 0
    for i in sorted(before):
        b, a = before[i]['community'], after[i]['community']
        if strip(b) == strip(a) and {k: v for k, v in before[i].items() if k != 'community'} == {k: v for k, v in after[i].items() if k != 'community'}:
            same += 1
        else:
            changed += 1; print('PROTECTED OUTPUT CHANGED', i)
            for f in a['curated']:
                bf, af = b['curated'][f], a['curated'][f]
                if strip({'curated': {f: bf}}) != strip({'curated': {f: af}}):
                    print('  ', f, 'respondents', bf['respondents'], '->', af['respondents'], '| eligible', bf['display_eligible'], '->', af['display_eligible'])
                    old = {t['id']: t for t in bf['tags']}
                    for t in af['tags']:
                        o = old.get(t['id'])
                        if o and (o['reviewers'], o['display_eligible']) != (t['reviewers'], t['display_eligible']):
                            print('     ', t['label'], (o['reviewers'], o['display_eligible']), '->', (t['reviewers'], t['display_eligible']))
        new = [(f, t['label'], t['reviewers'], t['display_eligible']) for f, g in a['curated'].items() for t in g['tags'] if t['id'].startswith('custom:')]
        if new: print('custom', i, new)
    print(f'CURRENT vs Step 3B (custom tags and source removed): {same} identical, {changed} changed')
{'fetch': fetch, 'compare': compare}[sys.argv[1]]()
