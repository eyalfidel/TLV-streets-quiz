"""Builds data/streets.js for the game from the municipal street guide.

  python3 tools/build.py [folder for the downloaded PDFs]     needs poppler-utils and pdfplumber
"""
import json, pathlib, re, sys
import extract

ROOT = pathlib.Path(__file__).resolve().parent.parent
TITLES = {'הרב', 'רב', 'רבי', 'ד"ר', "פרופ'", 'סר', 'לורד', 'פקד', 'עו"ד', 'שופט', 'השופט', 'אלוף', 'הברון', 'ברון', 'האדריכל', 'סא"ל',
          'רס"ן', 'סרן', 'סגן', 'אינג\'', 'מהנדס', 'קולונל', 'גנרל', 'הגנרל', 'מרשל', 'הדוקטור', 'רס"ל', 'רב"ט'}
AFTER = {'המלך', 'הקיסר', 'הנביא', 'הנביאה', 'המלכה', 'הנשיא', 'הכהן'}  # goes after the name
COMMON = AFTER | {'של', 'בן', 'בת', 'בית', 'אל', 'הר', 'עין', 'רב', 'הרב', 'רבי', 'הרבי', 'רבנו', 'את', 'על', 'גן', 'דרך', 'שדה', 'אבן', 'אבו', 'או', 'כפר', 'יום', 'באר',
          'משפחת', 'האחים', 'ה', 'ו', 'ראש', 'דה', 'סר', 'בני', 'ד"ר', "פרופ'", 'עיר', 'לורד', 'רחוב', 'נוה', 'קרית', 'קריית', 'גבעת', 'מגדל', 'מעלה', 'שבט', 'נחל', 'נהר'}
FINALS = str.maketrans('ךםןףץ', 'כמנפצ')

# The earliest match in the opening words wins; streets in one group serve as wrong answers for each other.
GROUPS = [
    ('bible', r'לפנה"ס|תנ"כי|מקראי|בתנ"ך|\((?:בראשית|שמות|במדבר|דברים|יהושע|שופטים|שמואל|מלכים|ישעיה|ירמיה|יחזקאל|דברי הימים|נחמיה|עזרא)'),
    ('music', r'מלחין|מלחינה|זמר|זמרת|מנצח|פסנתרן|מוסיקאי|מוזיקאי|פזמונא'),
    ('stage', r'שחקן|שחקנית|במאי|תיאטרון|תאטרון|רקדנית|כוראוגרף'),
    ('art', r'צייר|פסל|אדריכל|אמן |גרפיקאי|מאייר|קריקטוריסט'),
    ('rabbi', r'רב\b|רבה של|רבו של|מרבני|אדמו"ר|חסידות|תלמודי|מחכמי|פוסק|תנא|אמורא|ראש ישיבה|פייטן|מקובל|הלכה|גאון'),
    ('writer', r'סופר|משורר|עיתונאי|מתרגם|מחזאי|פובליציסט|מבקר|עורך|הוצאת|מו"ל|בלשן|לשון'),
    ('science', r'רופא|מדען|פיזיקאי|פיסיקאי|כימאי|ממציא|מהנדס|חוקר|פילוסוף|היסטוריון|פרופסור|ארכיאולוג|ארכאולוג|מתמטיקאי'),
    ('founder', r'ממייסדי|ממקימי|מראשוני|מבוני|מייסד|ממניחי|תעשיין|בנקאי|סוחר|נדבן'),
    ('army', r'מפקד|לוחם|לוחמת|לח"י|אצ"ל|ההגנה|הגנה|פלמ"ח|צה"ל|אלוף|קצין|מצביא|צנחן|ניל"י|מחתרת|גדוד|חטיבה|מבצע|קרב'),
    ('leader', r'מנהיג|מדינאי|נשיא|שר |ראש ממשלה|פוליטיקאי|חבר כנסת|חבר הכנסת|ציוני|עסקן|פעיל|שופט|משפטן|מלך|קיסר'),
    ('nature', r'צמח|עץ|עצי|שיח|פרח|ציפור|עוף|פרי|בעל חיים|יונק|דגן|תבלין|ירק|אבן חן|מתכת|יסוד |מזל|כוכב|חודש'),
    ('place', r'יישוב|ישוב|קיבוץ|מושב|מושבה|עיר|עיירה|נהר|נחל|\bהר\b|ארץ|אגם|בקעה|עמק|מדבר|אי ב|חבל|שכונ|מדינ'),
    ('book', r'ספר|שיר|כתב עת|עיתון|מחזה|סיפור|רומן|מסכת'),
]


# Names of one form. The wrong answers come from the same family, so the form itself gives nothing away.
MONTHS = 'תשרי חשון כסלו טבת שבט אדר ניסן אייר סיוון תמוז אב אלול'.split()
FAMILIES = [
    ('year', lambda n, t: re.fullmatch(r'ת[רש][א-ת]?"[א-ת]', n)),
    ('month', lambda n, t: n in MONTHS),
    ('sign', lambda n, t: n.startswith('מזל ')),
    ('community', lambda n, t: re.match('קהיל(ת|ות) ', n)),
    ('tribe', lambda n, t: n.startswith('שבט ')),
    ('rebbe', lambda n, t: n.startswith('הרבי מ')),
    ('prophet', lambda n, t: n.endswith(' הנביא') or re.match('מ(שלושת )?נביאי הכתב', t)),
    ('king', lambda n, t: n.endswith(' המלך')),
    ('heroine', lambda n, t: n in ('אסתר המלכה', 'שלומציון המלכה', 'דבורה הנביאה', 'יעל', 'רות', 'שולמית', 'פועה', 'בת יפתח')),
    ('doctor', lambda n, t: n.endswith(' הרופא')),
    ('stream', lambda n, t: n in ('נחל איילון', 'נחל הבשור', 'נחל שורק', 'הירקון', 'הקישון', 'הירדן', 'ארנון', 'קדרון')),
    ('mountain', lambda n, t: n in ('הר נבו', 'הר סיני', 'הר ציון', 'התבור', 'החרמון', 'הגלבוע', 'גריזים', 'עצמון', 'הכרמל')),
    ('short', lambda n, t: ACRONYM.fullmatch(n)),
]


# A word that all the names of a family share stays visible: every answer has it.
SHARED = {'community': 'קהיל(?:ה|ת|ות)', 'doctor': 'רופאו?|רפואה', 'tribe': 'שבט(?:י)?', 'sign': 'מזל(?:ות)?', 'king': 'מלך'}


def show_shared(family, text):
    if family not in SHARED:
        return text
    word = re.compile('(?<![א-ת])[ובלמהשכ]{0,3}(?:' + SHARED[family] + ')(?![א-ת])')
    s = re.sub(r'\[\[(.*?)\]\]', lambda m: '[[' + word.sub(lambda w: ']]' + w[0] + '[[', m[1]) + ']]', text)
    return re.sub(r'\[\[(\s*)\]\]', r'\1', re.sub(r'\[\[(\s+)', r'\1[[', re.sub(r'(\s+)\]\]', r']]\1', s)))


def person_name(head):
    """'אבולעפיה, חיים, ד"ר' -> 'ד"ר חיים אבולעפיה'."""
    head = {'טייב יצחק, הרב': 'טייב, יצחק, הרב', 'האדריכל ברוך (ספיר)': 'ספיר, ברוך, האדריכל'}.get(head, head)
    head = re.sub(r'\s*—\s*\(.*', '', head)
    parts = [p.strip() for p in re.split(r',(?![^(]*\))', head) if p.strip()]
    titles = [p for p in parts[1:] if all(w in TITLES for w in p.split())]
    after = [p for p in parts[1:] if p in AFTER]
    given = [p for p in parts[1:] if p not in titles and p not in after]
    return ' '.join(titles + given + parts[:1] + after)


def book_entry(e):
    aliases = re.findall(r'\[([^\]]*)\]|\(([^)]*)\)', e['head'])
    head = re.sub(r'\s*\[[^\]]*\]', '', e['head'])
    return {**e, 'name': person_name(head), 'hide': e['head'] + ' ' + ' '.join(a or b for a, b in aliases)}


# In the 2005 supplement the family name comes first with no comma; these do not follow that.
KEEP = {'אהרון שלום לוי', "ג'ובראן חליל ג'ובראן", 'ילדי טהרן', 'מרד גטו ורשה', 'רחל דוד שרעבי', 'משפחת חלפי', 'יהודה הצעיר'}
FAMILY = ['בן אברהם', 'דה פיליפ', 'לוי תנאי', 'מילר כהן', 'ליפקין שחק', 'פופר לינקאוס', 'כ"ץ', 'חנאניא']
FIXED = {'משפחת חלפי': 'משפחת חלפי', "ח'לדון אבן": "אבן ח'לדון", 'אבולעפיה': 'שלמה ורבקה אבולעפיה', 'אדלר יש"י וברכה': 'יש"י וברכה אדלר',
         'ברלין סר ישעיה': 'סר ישעיה ברלין', 'אטאטורק כמאל מוסטפא': 'מוסטפא כמאל אטאטורק', 'האחים ביילסקי': 'האחים ביילסקי',
         'האחים אל-כוויתי': 'האחים אל-כוויתי', 'אל-רשיד הארון': 'הארון אל-רשיד', 'טרומן הרי ס': 'הרי ס. טרומן'}


# Entries for couples and siblings, by how they open.
WHOLE = {'גילוץ דבורה': 'דבורה ומנחם גילוץ', 'וייסר חנה': 'חנה ומרדכי וייסר', "טאג'יר שמואל": "שמואל וסולטנה טאג'יר", 'מוהר': 'יחיאל מוהר',
         'האחים אל': 'האחים אל-כוויתי'}


def later_entry(e):
    raw = e['raw'].replace('( ', '(').replace('קניגסברג)', 'קניגסברג').replace('בלונמנפלד', 'בלומנפלד')
    m = re.match(r'(.{3,75}?)\s*(?: [–-]+\s*|(?<=\))\s*[–-]?\s*|:\s*|-(?=קבוצת|נולד|התקוממות|עלה))(?=[א-ת"\d])(?![^(]*\))(.*)', raw, re.S)
    if not m:
        return {**e, 'body': ''}
    head, body = m[1], m[2]
    years = re.findall(r'\(([^)]*\d{3}[^)]*)\)', head)
    if 'וברכה' in body[:8]:  # the couple Adler: years sit in the middle of the names
        head, body = head + ' וברכה', re.sub(r'^וברכה\s*–\s*', '', body)
    plain = re.sub(r'\s*\([^)]*\)', '', head).replace('"יהודה הצעיר"', 'יהודה הצעיר').replace('"ביילסקי"', 'ביילסקי').strip(' ,.–')
    title = ''
    if ',' in plain:
        plain, title = (x.strip() for x in plain.split(',', 1))
        title = {'רב': 'הרב', 'שופט': 'השופט'}.get(title, title) + ' '
    whole = next((v for k, v in WHOLE.items() if raw.startswith(k)), None)
    if whole:
        name = whole
    elif plain in FIXED:
        name = FIXED[plain]
    elif plain in KEEP or ' ו' in plain and ' ' not in plain:
        name = plain
    else:
        fam = next((f for f in FAMILY if plain.startswith(f + ' ')), plain.split()[0])
        name = title + (plain[len(fam):].strip() + ' ' + fam).strip()
    y = years[0] if years and re.fullmatch(r'\s*\d{3,4}\s*[-–]\s*\d{3,4}\s*', years[0]) else ''
    return {'name': name, 'kind': 'רחוב', 'years': y, 'map': None, 'body': body, 'hide': head, 'src': '2005'}


ENDINGS = {'מ', 'ת', 'ה', 'נ', 'תמ', 'נמ', 'א', 'נת'}  # as they look after bones()


def bones(w):
    """A word without the letters that spelling varies on."""
    w = re.sub('["\'׳״]', '', w).translate(FINALS)
    return w[:1] + re.sub('[וי]', '', w[1:])


def hide(name, text):
    """Wraps in [[ ]] every word of the text that gives the name away."""
    words = [w for w in re.findall('[א-ת]["\'א-ת]*', name)]
    keys = {bones(w[i:]) for w in words if w not in COMMON for i in ((0, 1) if w[0] == 'ה' and len(w) > 3 else (0,))}
    keys = {k for k in keys if len(k) > 1} or {bones(w) for w in words}
    lead = {a for a, b in zip(words, words[1:]) if a in COMMON and b not in COMMON}

    def gives_away(w):
        for i in range(min(4, len(w) - 1)):
            if i and w[i - 1] not in 'ובלמהשכ':
                break
            b = bones(w[i:])
            for k in keys:
                if b == k or len(k) >= 3 and b.startswith(k) and b[len(k):] in ENDINGS or len(k) > 4 and b.startswith(k[:-1]):
                    return True
        return False
    out = []
    for t in re.split('([א-ת](?:["\'א-ת]*[א-ת\'])?)', text):
        out.append((t, bool(re.match('[א-ת]', t)) and gives_away(t)))
    for i in range(2, len(out)):
        w = out[i - 2][0]
        if out[i][1] and out[i - 1][0] in ' -' and any(w == p or w[1:] == p and w[0] in 'ובלמהשכ' for p in lead):
            out[i - 2] = (w, True)
    s = ''.join(f'[[{t}]]' if h else t for t, h in out)
    return re.sub(r'\]\]([ -]|, )\[\[', r'\1', s)


def hide_spans(text, spans):
    """Adds [[ ]] around text[a:b] for each span; positions are in the text without marks."""
    plain, on, inside = [], [], False
    for part in re.split(r'(\[\[|\]\])', text):
        if part in ('[[', ']]'):
            inside = part == '[['
        else:
            plain += part
            on += [inside] * len(part)
    for a, b in spans:
        on[a:b] = [True] * (b - a)
    out = ''
    for i, c in enumerate(plain):
        if on[i] and (i == 0 or not on[i - 1]):
            out += '[['
        out += c
        if on[i] and (i + 1 == len(on) or not on[i + 1]):
            out += ']]'
    return re.sub(r'\]\]([ -]|, )\[\[', r'\1', out)


WORD = '[א-ת](?:["\'א-ת]*[א-ת\'])?'
ACRONYM = re.compile('ה?([א-ת\']+"[א-ת])')


def acronym_spans(name, text):
    """The words an acronym stands for, or the acronym of a full name: either one gives the name away."""
    plain = re.sub(r'\[\[|\]\]', '', text)
    words = [(m[0], m.start(), m.end()) for m in re.finditer(WORD, plain)]
    spans = [m.span() for m in re.finditer(r'[ובה]?ראשי[- ]ה?תיבות(?: (?:שמו|שמה|כינויו))?(?: של)?', plain)]
    names = [w for w in re.findall(WORD, name) if w not in TITLES]
    short = [w for w in names if ACRONYM.fullmatch(w)]
    for w in short:
        for letters in {re.sub('[^א-ת]', '', w), re.sub('[^א-ת]', '', w[1:]) if w[0] == 'ה' else re.sub('[^א-ת]', '', w)}:
            letters = letters.translate(FINALS)
            found = None
            for i in range(min(len(words), 60)):
                j, last = 0, i
                for k in range(i, min(i + len(letters) + 3, len(words))):
                    if j < len(letters) and words[k][0][0] == letters[j] and '"' not in words[k][0]:
                        j, last = j + 1, k
                    elif k == i:
                        break
                size = last - i
                if j == len(letters) and (found is None or size < found[1] - found[0]):
                    found = (i, last)
            if found:
                spans.append((words[found[0]][1], words[found[1]][2]))
                break
    if not short:
        first = ''.join(w[0] for w in names if w not in ('בן', 'אבן', 'די', 'דה', 'של'))
        for w, a, b in words:
            letters = re.sub('^(?:מהר|ה?ר)', '', w.replace('"', '')).replace('ב', '') if '"' in w else ''
            if len(letters) > 1 and letters.translate(FINALS) in (first.translate(FINALS).replace('ב', ''), first.translate(FINALS)):
                spans.append((a, b))
    return spans


def leaks():
    """tools/leaks.txt: {name: [words to hide]}, or None for a street that stays out of the game."""
    out = {}
    for ln in (ROOT / 'tools/leaks.txt').read_text(encoding='utf8').splitlines():
        if ln.strip() and not ln.startswith('#'):
            name, what = (x.strip() for x in ln.split('|'))
            if name in out:
                raise SystemExit(f'tools/leaks.txt has {name} twice')
            out[name] = None if what == 'בחוץ' else [w.strip() for w in what.split(';')]
    return out


MISSING = []  # words in tools/leaks.txt that the definition does not have


def leak_spans(name, words, text):
    plain, spans = re.sub(r'\[\[|\]\]', '', text), []
    for w in words:
        hits = [m.span() for m in re.finditer('(?<![א-ת])' + re.escape(w) + '(?![א-ת])', plain)]
        if not hits:
            MISSING.append(f'{name}: {w}')
        spans += hits
    return spans


def excerpt(t, most=270):
    """(clue, rest): whole sentences up to about `most` characters."""
    parts = re.split(r'(?<=[א-ת\d)"\]]{2}\.)\s+(?=[א-ת"(\[\d])', t)
    clue = parts.pop(0)
    while parts and (len(clue) + len(parts[0]) < most or clue.count('(') != clue.count(')') or len(clue) < 60):
        clue += ' ' + parts.pop(0)
    if len(clue) > 420:
        cut = max(clue.rfind(c, 120, 330) for c in ';,–')
        clue, tail = clue[:cut].rstrip() + '…', clue[cut + 1:].strip()
        parts.insert(0, '…' + tail)
    return clue, ' '.join(parts)


def fix_years(y):
    m = re.fullmatch(r'\s*(\d{3,4})\s*[-–]\s*(\d{3,4})\s*', y)
    return '–'.join(sorted(m.groups(), key=int)) if m else re.sub(r'\s+', ' ', y)


def main(folder):
    extract.fetch(folder)
    streets, skipped, names, manual = [], [], set(), leaks()
    used = set()
    for e in extract.entries(folder):
        e = book_entry(e) if e['src'] == 'book' else later_entry(e)
        if not e or not e['body']:
            skipped.append(('ref' if e and 'ראו' in e['raw'] else 'no text', e and e.get('raw')))
            continue
        name = re.sub(r'\s+', ' ', re.sub(r'\s*[\[\]]', '', e['name'])).strip()
        text = re.sub(r'\s+', ' ', e['body']).strip()
        masked = hide(e['hide'] + ' ' + name, text)
        if text.startswith('ראו לעיל'):
            skipped.append(('ref', name))
            continue
        if name in manual:
            used.add(name)
            if manual[name] is None:
                skipped.append(('too easy', name))
                continue
            masked = hide_spans(masked, leak_spans(name, manual[name], masked))
        masked = hide_spans(masked, acronym_spans(name, masked))
        family = next((f for f, test in FAMILIES if test(name, text)), None)
        masked = show_shared(family, masked)
        clue, rest = excerpt(masked)
        visible = re.sub(r'\[\[.*?\]\]', '', clue)
        if 'בשיטת הספירה' in text or len(re.sub('[^א-ת]', '', visible)) < 25 or (name, e['kind']) in names:
            skipped.append(('thin or double', name + ' | ' + text[:70]))
            continue
        names.add((name, e['kind']))
        years = fix_years(e['years'])
        start = re.sub(r'[\[\]]', '', masked)[:130] + (' לפנה"ס' if 'לפנה"ס' in years else '')
        who = ''
        if years or re.search('(?<![א-ת])(?:נולדה? |ילידת? |בנו של|בתו של|שם העט|כינויו של|על שמו של)', text[:300]):
            who = 'f' if len(re.findall('נולדה|ילידת|עלתה|היתה|הייתה|למדה', text)) > len(re.findall('נולד |יליד |עלה |היה |למד ', text)) else 'm'
        # A person's town or book says little about them, so those topics are only for places and things.
        skip = {'place', 'nature', 'book'} if who else set()
        hits = [(m.start(), i) for i, (g, rx) in enumerate(GROUPS) for m in [re.search(r'(?<![א-ת])[ובלהמש]{0,2}(?:' + rx + ')', start)] if m and g not in skip]
        group = GROUPS[min(hits)[1]][0] if hits else 'other'
        s = {'n': name, 'k': {'ככר': 'כיכר', 'סמטא': 'סמטה', 'גן, ואתר ההעפלה': 'גן'}.get(e['kind'], e['kind']), 't': clue, 'g': group}
        if who: s['w'] = who
        if family == 'short':
            family += '-m' if who or name == 'ח"ן' else ''
        if family: s['f'] = family
        if years: s['y'] = years
        if rest: s['r'] = re.sub(r'\[\[|\]\]', '', rest)
        if e['map']: s['m'] = e['map']
        streets.append(s)
    lines = (ROOT / 'tools/easy.txt').read_text(encoding='utf8').splitlines()
    easy = {n for ln in lines if not ln.startswith('#') for n in ln.split('|') if n}
    if MISSING:
        raise SystemExit('tools/leaks.txt has words that are not in the definition: ' + ', '.join(MISSING))
    if set(manual) - used:
        raise SystemExit(f'tools/leaks.txt has names that are not in the guide: {set(manual) - used}')
    unknown = easy - {s['n'] for s in streets}
    if unknown:
        raise SystemExit(f'tools/easy.txt has names that are not in the guide: {unknown}')
    for s in streets:
        if s['n'] in easy:
            s['e'] = 1
    body = ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in streets)
    (ROOT / 'data/streets.js').write_text('// נבנה על ידי tools/build.py מתוך מדריך הרחובות, באדיבות עיריית תל אביב-יפו\n'
                                          f'const STREETS = [\n{body}\n];\n', encoding='utf8')
    return streets, skipped


if __name__ == '__main__':
    s, k = main(sys.argv[1] if len(sys.argv) > 1 else ROOT / '.guide')
    print(len(s), 'streets,', len(k), 'skipped')
