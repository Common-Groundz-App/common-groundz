"""Step 3B.1 parity. compare-fixtures A B | compare-live
Non-food output must be byte-identical; food output may change only in curated.food_tags."""
import json, sys
def food_only_diff(b, a):
    """True when two scope payloads differ at most inside curated.food_tags."""
    if b is None or a is None: return b == a
    b = json.loads(json.dumps(b)); a = json.loads(json.dumps(a))
    b['curated'].pop('food_tags', None); a['curated'].pop('food_tags', None)
    return b == a
def show(name, b, a):
    bf, af = b['curated']['food_tags'], a['curated']['food_tags']
    print(f'   {name}: respondents {bf["respondents"]} -> {af["respondents"]}, eligible {bf["display_eligible"]} -> {af["display_eligible"]}')
    old = {t['id']: t for t in bf['tags']}
    for t in af['tags']:
        o = old.get(t['id'])
        mark = 'NEW' if o is None else ('same' if o == t else f'was {o["reviewers"]}/{o["display_eligible"]}')
        print(f'      {t["label"]!r} reviewers={t["reviewers"]} shown={t["display_eligible"]} source={t["source"]} [{mark}]')
if sys.argv[1] == 'compare-fixtures':
    b, a = json.load(open(sys.argv[2])), json.load(open(sys.argv[3]))
    same = [k for k in b if k.startswith('same:')]
    bad = [k for k in same if b[k] != a[k]]
    print(f'synthetic fixtures: {len(same) - len(bad)}/{len(same)} protected outputs byte-identical ({len([k for k in same if ":food:" not in k])} non-food types + predefined-only food)')
    assert not bad, bad
    assert food_only_diff(b['food:typed'], a['food:typed']); show('food with typed descriptors', b['food:typed'], a['food:typed'])
else:
    D = '/tmp/step3b'
    live = json.load(open(f'{D}/live-rpc.json')); b = json.load(open(f'{D}/b1-before.json')); a = json.load(open(f'{D}/b1-after.json'))
    types = json.load(open(f'{D}/b1-types.json'))
    mism = [i for i in live if live[i] != b[i]]
    print(f'live RPC == local Step 3B functions: {len(live) - len(mism)}/{len(live)} entities identical'); assert not mism, mism
    nonfood = [i for i in b if types[i] != 'food']; food = [i for i in b if types[i] == 'food']
    bad = [i for i in nonfood if b[i] != a[i]]
    print(f'Step 3B vs Step 3B.1, non-food entities: {len(nonfood) - len(bad)}/{len(nonfood)} byte-identical'); assert not bad, bad
    for i in food:
        assert {k: v for k, v in b[i].items() if k != 'community'} == {k: v for k, v in a[i].items() if k != 'community'}
        assert food_only_diff(b[i]['community'], a[i]['community'])
        print(f'food entity {i}: {"byte-identical" if b[i] == a[i] else "changed only inside food descriptors"} (reviews: {a[i]["community"]["total_reviews"]})')
        show('community', b[i]['community'], a[i]['community'])
