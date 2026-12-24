"""python3 tools/meets.py : tools/short.txt + tools/pairs.txt -> data/meets.js"""
import json, re
from pathlib import Path

ROOT = Path(__file__).parent
rows = lambda f: [[c.strip() for c in l.split('|')] for l in (ROOT / f).read_text().splitlines() if l.strip() and l[0] != '#']
src = (ROOT.parent / 'data/streets.js').read_text()
guide = {s['n'] for s in json.loads(src[src.index('['):src.rindex(']') + 1])}

short = {}
for name, sign, clue in rows('short.txt'):
    assert name in guide, 'not in the guide: ' + name
    assert name not in short, 'twice: ' + name
    assert clue and len(clue) <= 70, f'clue too long: {name}'
    short[name] = [name, sign or name, clue]

# a clue must not hold a word of its own street name, in any inflection we can see
root = lambda w: re.sub('^[והבלמשכ]{1,2}(?=.{3})|[ויא"\']', '', w)
for name, sign, clue in short.values():
    names = {root(w) for w in re.findall(r'[א-ת"\']{3,}', name + ' ' + sign)} - {''}
    hit = [w for w in re.findall(r'[א-ת"\']{3,}', clue) for r in names if len(r) > 2 and (r in root(w) or root(w) == r)]
    if hit:
        print('CHECK', sign, '=', clue, hit)

# nor may it name the street it meets
def tells(a, b):
    text = {root(w) for w in re.findall(r'[א-ת"\']{3,}', short[a][2])}
    return any(root(w) in text for w in re.findall(r'[א-ת"\']{3,}', short[b][1]) if len(root(w)) > 1)


pairs = [p for p in rows('pairs.txt') if p[0] in short and p[1] in short]
told = [p for p in pairs if tells(*p) or tells(*p[::-1])]
print('left out, one clue names the other street:', [' x '.join(short[n][1] for n in p) for p in told])
pairs = [p for p in pairs if p not in told]
used = sorted({n for p in pairs for n in p})
at = {n: i for i, n in enumerate(used)}
print('no junction:', [n for n in short if n not in at])
out = {'streets': [short[n] for n in used], 'pairs': [[at[a], at[b]] for a, b in pairs]}
(ROOT.parent / 'data/meets.js').write_text('const MEETS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(used), 'streets,', len(pairs), 'junctions')
