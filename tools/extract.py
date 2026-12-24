"""Reads the municipal street guide PDFs into entries.

fetch(dir) downloads them; entries(dir) yields {head, kind, years, map, body, src}.
Text comes from poppler in visual (left to right) order, so it is flipped here.
"""
import collections, html, pathlib, re, subprocess, unicodedata, urllib.parse
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://www.tel-aviv.gov.il/Forms/'
BOOK = ["מדריך הרחובות - האות א'", "מדריך הרחובות - האותיות ב'-ג'", "מדריך הרחובות - האותיות ד'-ה'",
        "מדריך הרחובות - האותיות ו'-ט'", "מדריך הרחובות - האות י'", "מדריך הרחובות - האותיות כ'-מ'",
        "מדריך הרחובות - האותיות נ'-ת'"]
SINCE_2005 = 'רחובות משנת 2005'
MIRROR = str.maketrans('()[]', ')(][')
# Letters with vowel points that the book's old font encodes as other characters.
FONT_FIX = str.maketrans({**dict.fromkeys('A@CIBED', 'ד'), **dict.fromkeys('MONJSKL', 'ק'),
                         **dict.fromkeys('WTXYUV\\', 'ר'), '^': 'ך', '_': 'ך', 'À': 'ל'})


def fetch(d):
    d = pathlib.Path(d)
    d.mkdir(parents=True, exist_ok=True)

    def get(name):
        out = d / f'{name}.pdf'
        if not out.exists():
            subprocess.run(['curl', '-sSf', '-m', '60', '-o', out, BASE + urllib.parse.quote(name + '.pdf')], check=True)
    with ThreadPoolExecutor(4) as x:
        list(x.map(get, BOOK + [SINCE_2005]))


def logical(token):
    """Visual order to logical order, keeping numbers and Latin words as they are."""
    if re.search('[א-ת\ufb1d-\ufb4f]', token):
        token = token.translate(FONT_FIX)
    s = unicodedata.normalize('NFKD', token)
    s = re.sub('[\u0591-\u05bd\u05bf-\u05c7]', '', s)[::-1].translate(MIRROR)
    s = re.sub(r'\d+(?:[.,:]\d+)*', lambda m: m[0][::-1], s)
    if not re.search('[א-ת]', s):
        s = re.sub(r"[A-Za-z][A-Za-z.' ]*", lambda m: m[0][::-1], s)
    return re.sub(r'(?<=[א-ת])\[(?=[א-ת])', 'ר', s)  # one more broken letter


# Pages that only continue an article or list the mayors: (file, page number).
EXTRA = {(BOOK[5], 20), (BOOK[6], 152)}


def is_article(page):
    """Articles about historic buildings have a big title and no street headings."""
    sizes = [float(b) - float(a) for a, b in re.findall(r'yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)"', page)]
    return any(h > 17 for h in sizes) and not any(16.1 < h < 16.6 for h in sizes)


def lines(pdf):
    """Yields (size, text) per printed line of the book, top to bottom."""
    xml = subprocess.run(['pdftotext', '-bbox', str(pdf), '-'], capture_output=True, text=True, check=True).stdout
    for number, page in enumerate(xml.split('<page ')[1:], 1):
        if is_article(page) or (pathlib.Path(pdf).stem, number) in EXTRA:
            continue
        rows = collections.defaultdict(list)
        for m in re.finditer(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', page):
            x, y, x2, y2 = map(float, m.groups()[:4])
            key = next((k for k in rows if abs(k - y2) < 2.5), y2)
            rows[key].append((x, x2, y2 - y, html.unescape(m[5])))
        for y in sorted(rows):
            ws = sorted(rows[y])
            marks = lambda w: not re.sub('[\u0591-\u05c7]', '', unicodedata.normalize('NFKD', w))
            sizes = collections.Counter()
            for w in ws:
                if not marks(w[3]):
                    sizes[round(w[2], 1)] += len(w[3])
            if not sizes:
                continue
            tokens, end = [], None
            for x, x2, _, w in ws:
                if marks(w):
                    continue
                if end is not None and x - end < 1.2:
                    tokens[-1] += w
                else:
                    tokens.append(w)
                end = x2
            yield sizes.most_common(1)[0][0], min(sizes), ' '.join(logical(t) for t in reversed(tokens))


def join(parts):
    """Printed lines to one paragraph. The book breaks lines after its hyphen, "–"."""
    s = ' '.join(parts).replace('*', '')
    s = re.sub(r'(?<=[א-ת\d]) ?– ?(?=[א-ת\d"(])', '-', s)
    s = re.sub(r' - ', ' – ', s)
    return re.sub(r'\s+([.,;:)])', r'\1', re.sub(r'\s+', ' ', s)).strip()


def head(text):
    """Splits a heading into name, kind of street, years and map square."""
    text = join([text])
    m = re.search(r'\(?(\d+)\)\s*([א-ד])\s*(\d)\d?\s*$', text)
    square = [int(m[1]), m[2] + m[3]] if m else None
    if m:
        text = text[:m.start()].strip()
    kind = 'רחוב'
    for k in re.findall(r'\[([^\]]*)\]', text):
        if k in KINDS:
            kind = k
            text = text.replace(f'[{k}]', ' ')
    years = ''
    for y in re.findall(r'\([^()]*(?:\([^)]*\)[^()]*)*\)', text):
        if re.search(r'\d{3}|מאה|לפנה|לספירה', y):
            years = y[1:-1]
            text = text.replace(y, ' ')
    return {'head': re.sub(r'\s+', ' ', text).strip(' ,'), 'kind': kind, 'years': years, 'map': square}


KINDS = {'סמטה', 'סמטא', 'מורד', 'רציף', 'מדרגות', 'נתיב', 'כביש', 'גן, ואתר ההעפלה', 'שדרות', 'שדרה', 'דרך', 'כיכר', 'מבוא', 'סמטת', 'רחבה', 'רחבת', 'מעבר', 'ככר', 'שדרת', 'טיילת', 'גשר', 'גן', 'שביל', 'משעול', 'מעלה', 'מעלות'}


def book(pdf):
    cur, was_head = None, False
    for size, _, text in lines(pdf):
        if 16.1 < size < 16.6:
            if was_head and not re.search(r'\)\s*[א-ד]\s*\d\s*$', cur['raw']) and 'ראו' not in cur['raw']:
                cur['raw'] += ' ' + text
            else:
                if cur:
                    yield cur
                cur = {'raw': text, 'lines': []}
            was_head = True
        elif 14.8 < size < 15.4 and cur:
            cur['lines'].append(text)
            was_head = False
    if cur:
        yield cur


def since_2005(pdf):
    """A Word document in visual order; an entry starts where a line starts in bold."""
    import pdfplumber
    cur = None
    for page in pdfplumber.open(pdf).pages:
        rows = collections.defaultdict(list)
        for c in page.chars:
            rows[next((k for k in rows if abs(k - c['bottom']) < 4), c['bottom'])].append(c)
        for y in sorted(rows):
            chars = sorted(rows[y], key=lambda c: c['x0'])
            text, end = '', None  # the file has stray space characters, so spaces are judged by real gaps
            for c in chars:
                if c['text'].strip():
                    text += (' ' if end is not None and c['x0'] - end > 1.5 else '') + c['text']
                    end = c['x1']
            text = text.translate(MIRROR)  # logical() flips brackets back
            text = ' '.join(logical(t) for t in reversed(text.split()))
            if not text or re.fullmatch(r'\d+', text) or 'אישים בשמות' in text:
                continue
            heb = [c for c in reversed(chars) if re.match('[א-ת]', c['text'])]
            if len(heb) > 2 and all('Bold' in c['fontname'] for c in heb[:2]) and not text.startswith('אברהם (1906'):
                if cur:
                    yield cur
                cur = []
            if cur is not None:
                cur.append(text)
    if cur:
        yield cur


def entries(d):
    d = pathlib.Path(d)
    for name in BOOK:
        for e in book(d / f'{name}.pdf'):
            yield {**head(e['raw']), 'raw': e['raw'], 'body': join(e['lines']), 'src': 'book'}
    for e in since_2005(d / f'{SINCE_2005}.pdf'):
        yield {'raw': join(e), 'src': '2005'}
