"""python3 tools/junctions.py <work dir>   (pip install pyarrow shapely)

Finds which streets of the guide really meet, from the OpenStreetMap roads that
Overture Maps publishes, and writes tools/pairs.txt. Downloads once into <work dir>.
Needed again only when the map or the list of streets changes.
"""
import collections, json, os, re, sys, urllib.request
from pathlib import Path
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, shapely

ROOT, WORK = Path(__file__).parent, Path(sys.argv[1])
BUCKET = 'overturemaps-us-west-2'
WEST, EAST, SOUTH, NORTH = 34.735, 34.86, 32.02, 32.15
CITY = 'תל־אביב–יפו'
# paths and service roads carry names of parks, car parks and bridges
SKIP = {'service', 'cycleway', 'track', 'motorway', 'path'}

# name on the map: name in the guide, where the rule below finds none, several or the wrong one
FIX = {
    'בן יהודה': 'אליעזר בן יהודה', 'שדרות בן ציון': "ש' בן ציון", 'בר כוכבא': 'שמעון בר כוכבא', 'חיים ברלב': 'חיים בר-לב',
    'וילסון': 'וודרו תומס וילסון', 'רופין': 'ד"ר ארתור שמעון רופין', 'סלומון': 'יואל משה סלומון', 'קלאוזנר': 'ד"ר יוסף גדליה קלוזנר',
    'ש"ץ': 'בוריס ש"ץ', 'מנדלסון': 'משה מנדלסון', 'קפלן': 'אליעזר קפלן', 'י. ל. גורדון': 'י"ל גורדון', 'דאנטה': 'דאנטה אליגיירי',
    'וילנה': 'וילנה (וילנא)', 'חבקוק הנביא': 'חבקוק', 'טאגור': 'רבינדרנאת טאגור', 'ירמיהו': 'ירמיהו הנביא', 'כורש': 'כורש המלך',
    'מיכה': 'מיכה הנביא', "מיכאלאנג'לו": "מיכלאנג'לו בואונרוטי", 'האלוף עוזי נרקיס': 'עוזי נרקיס', 'עמוס': 'עמוס הנביא',
    'י.ל. פרץ': 'י"ל פרץ', 'כיכר דיזנגוף (צינה)': 'צינה (כיכר)', 'שדרות רוקח': 'ישראל רוקח', 'שמשון': 'שמשון הגיבור',
    'שלוש': 'אהרן שלוש', 'וילי ברנדט': 'וילי בראנדט', 'נאמן יובל פרופסור': "פרופ' יובל נאמן", 'דרך נמיר': 'מרדכי נמיר',
    'לוינסקי': 'אלחנן לייב לוינסקי', 'שדרות וושינגטון': "ג'ורג' וושינגטון",
    'חסידי האומות': None, 'מוסינזון': None, 'לאה גולדברג': None, 'ברזילי': None, 'הרודיון': None, 'היסוד': None,
}
# real corners that the map draws a few metres apart (a square or a path between them)
ADD = [('ח"ן', 'ד"ר אלעזר (לודוויג) זמנהוף'), ('אדמונד היינמן הנרי אלנבי', 'מנחם שיינקין')]


def s3():
    proxy = os.environ.get('HTTPS_PROXY')
    extra = {'proxy_options': proxy} if proxy else {}
    if os.environ.get('SSL_CERT_FILE'):
        extra['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
    return fs.S3FileSystem(anonymous=True, region='us-west-2', **extra)


def fetch(kind, columns):
    """Rows of an Overture layer inside the box; only the matching parts are read."""
    out = WORK / (kind.split('=')[-1] + '.parquet')
    if out.exists():
        return pq.read_table(out)
    listing = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    release = max(re.findall(r'<Prefix>release/(\d[^/<]+)/', listing))
    print('map release', release)
    s, tables = s3(), []
    for f in s.get_file_info(fs.FileSelector(f'{BUCKET}/release/{release}/{kind}')):
        if not f.is_file:
            continue
        p = pq.ParquetFile(s.open_input_file(f.path))
        ix = {p.metadata.schema.column(i).path: i for i in range(p.metadata.num_columns)}
        for g in range(p.metadata.num_row_groups):
            st = lambda c: p.metadata.row_group(g).column(ix['bbox.' + c]).statistics
            if st('xmin').min <= EAST and st('xmax').max >= WEST and st('ymin').min <= NORTH and st('ymax').max >= SOUTH:
                t = p.read_row_group(g, columns=columns + ['bbox'])
                b = t['bbox'].combine_chunks()
                tables.append(t.filter(pc.and_(
                    pc.and_(pc.less(b.field('xmin'), EAST), pc.greater(b.field('xmax'), WEST)),
                    pc.and_(pc.less(b.field('ymin'), NORTH), pc.greater(b.field('ymax'), SOUTH)))))
    table = pa.concat_tables(tables)
    WORK.mkdir(parents=True, exist_ok=True)
    pq.write_table(table, out)
    return table


TITLES = {'דר', 'הרב', 'רבי', 'פרופ', 'סר', 'לורד', 'כיכר', 'ככר', 'שדרות', 'שדרת', 'שד', 'רחוב', 'דרך', 'סמטת', 'רב', 'השופט', 'מבוא'}
norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[()\-–־]', ' ', re.sub('["\'׳״”“’]', '', s))).strip()
words = lambda s: [re.sub('[וי]', '', w) for w in norm(s).split() if w not in TITLES]


def matcher(names):
    same = {norm(n): n for n in names}
    lists = [(n, words(n)) for n in names if words(n)]
    exact = {}
    for n, w in lists:
        exact.setdefault(' '.join(sorted(w)), n)

    def match(name):
        if name in FIX:
            return FIX[name]
        if name.startswith(('סמטת', 'סםטת', 'גשר', 'מנהרת')):
            return None
        w = words(name)
        hit = same.get(norm(name)) or exact.get(' '.join(sorted(w)))
        if hit or not w:
            return hit
        found = [n for n, l in lists if set(w) <= set(l) and (len(w) > 1 or l[-1] == w[0])]
        return found[0] if len(found) == 1 else None
    return match


def main():
    src = (ROOT.parent / 'data/streets.js').read_text()
    names = [s['n'] for s in json.loads(src[src.index('['):src.rindex(']') + 1])]
    assert all(n in names for n in filter(None, FIX.values())), 'FIX names a street that is not in the guide'
    match = matcher(names)
    city = shapely.unary_union([shapely.from_wkb(r['geometry']) for r in
                                fetch('theme=divisions/type=division_area', ['geometry', 'names', 'subtype']).to_pylist()
                                if r['subtype'] == 'locality' and r['names']['primary'] == CITY])
    assert not city.is_empty
    at, found = collections.defaultdict(set), set()
    for r in fetch('theme=transportation/type=segment', ['geometry', 'subtype', 'class', 'names', 'connectors']).to_pylist():
        if r['subtype'] != 'road' or not r['names'] or r['class'] in SKIP:
            continue
        if not city.contains(shapely.from_wkb(r['geometry']).interpolate(.5, normalized=True)):
            continue
        n = match(r['names']['primary'])
        if n:
            found.add(n)
            for c in r['connectors']:
                at[c['connector_id']].add(n)
    pairs = {tuple(sorted(p)) for p in ADD}
    for v in at.values():
        pairs |= {(a, b) for a in v for b in v if a < b}
    (ROOT / 'pairs.txt').write_text('# נוצר על ידי tools/junctions.py. לא לערוך ביד.\n' + ''.join(f'{a} | {b}\n' for a, b in sorted(pairs)))
    print(len(found), 'streets on the map,', len(pairs), 'junctions')


main()
