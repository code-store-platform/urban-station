# -*- coding: utf-8 -*-
"""Compare le chapitre réellement écrit dans le Google Doc à ce que les requêtes devaient produire.
Usage : gdoc_controle.py <lecture du doc.json> <index de départ> <dossier des lots> <nombre de lots appliqués> [--images]
--images : les images sont déjà à la place des repères [[IMG:clé]]."""
import json, sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_digifactory_doc as G
path, START, lots_dir, n_lots = sys.argv[1], int(sys.argv[2]), sys.argv[3], int(sys.argv[4])
c, tab = G.body_of(path)
print('révision', c['revisionId'])
# flux attendu, d'après le modèle simplifié
buf = ['x'] * START + list('Annexes') + ['\n']
def units(t):
    b = t.encode('utf-16-le'); return [b[i:i + 2].decode('utf-16-le', 'surrogatepass') for i in range(0, len(b), 2)]
files = sorted(f for f in os.listdir(lots_dir) if f.startswith('digi_'))[:n_lots]
heads_exp, mono_exp = [], 0
for f in files:
    for r in json.load(open(os.path.join(lots_dir, f), encoding='utf-8')):
        k = list(r)[0]; v = r[k]
        if k == 'insertText': i = v['location']['index']; buf[i:i] = units(v['text'])
        elif k == 'insertTable':
            i = v['location']['index']; t = ['\n', '<T>']
            for _ in range(v['rows']):
                t.append('<R>')
                for _ in range(v['columns']): t += ['<C>', '\n']
            t.append('</T>'); buf[i:i] = t
        elif k == 'insertSectionBreak': i = v['location']['index']; buf[i:i] = ['\n', '<S>']
        elif k == 'deleteContentRange': del buf[v['range']['startIndex']:v['range']['endIndex']]
        elif k == 'updateParagraphStyle' and str(v['paragraphStyle'].get('namedStyleType', '')).startswith('HEADING'):
            heads_exp.append((v['range']['startIndex'], v['paragraphStyle']['namedStyleType']))
        elif k == 'updateTextStyle' and v['fields'] == 'weightedFontFamily' and v['textStyle']['weightedFontFamily']['fontFamily'] == 'JetBrains Mono':
            mono_exp += 1
# une fois les images posées, chaque repère [[IMG:clé]] ne compte plus que pour une unité : on décale d'autant les index attendus
IMAGES_IN = '--images' in sys.argv
shift = {}
if IMAGES_IN:
    out, i, lost = [], 0, 0
    while i < len(buf):
        m = re.match(r'\[\[IMG:\w+\]\]', ''.join(buf[i:i + 14])) if buf[i] == '[' else None
        shift[i] = lost
        if m: out.append('<O>'); lost += len(m.group(0)) - 1; i += len(m.group(0))
        else: out.append(buf[i]); i += 1
    buf = out
    heads_exp = [(i - shift[i], t) for i, t in heads_exp]
end = max(i for i in range(len(buf) - 7) if ''.join(buf[i:i + 8]) == 'Annexes\n')
# flux réel : même codage
real = {}
def put(content):
    for el in content:
        s = el.get('startIndex', 0)
        if 'paragraph' in el:
            for e in el['paragraph']['elements']:
                a = e['startIndex']
                if 'textRun' in e:
                    for j, ch in enumerate(units(e['textRun']['content'])): real[a + j] = ch
                else:
                    for j in range(a, e['endIndex']): real[j] = '<O>'
        elif 'table' in el:
            real[s] = '<T>'
            for row in el['table']['tableRows']:
                real[row['startIndex']] = '<R>'
                for cell in row['tableCells']:
                    real[cell['startIndex']] = '<C>'; put(cell['content'])
            real[el['endIndex'] - 1] = '</T>'
        elif 'sectionBreak' in el: real[s] = '<S>'
put(tab['body']['content'])
diff = [(i, buf[i], real.get(i)) for i in range(START, end + 8) if buf[i] != real.get(i)]
print('unités comparées :', end + 8 - START, '| écarts :', len(diff), diff[:8])
# titres et styles
heads = {}; mono = 0; fonts = {}
for el in G.walk(tab['body']['content']):
    p = el['paragraph']; s = el['startIndex']
    if not (START <= s < end + 8): continue
    st = p.get('paragraphStyle', {})
    if st.get('namedStyleType', '').startswith('HEADING'): heads[s] = (st['namedStyleType'], st.get('headingId'), st.get('pageBreakBefore'))
    for e in p['elements']:
        f = e.get('textRun', {}).get('textStyle', {}).get('weightedFontFamily', {}).get('fontFamily')
        if f: fonts[f] = fonts.get(f, 0) + 1
bad = [(i, t) for i, t in heads_exp if heads.get(i, ('',))[0] != t]
print('titres attendus :', len(heads_exp), '| trouvés dans la plage :', len(heads), '| écarts :', bad[:5])
print('polices des plages :', fonts, '| plages de code attendues :', mono_exp)
ann = [(el['startIndex'], el['paragraph']['paragraphStyle'].get('namedStyleType'), el['paragraph']['paragraphStyle'].get('headingId'), el['paragraph']['paragraphStyle'].get('pageBreakBefore'))
       for el in tab['body']['content'] if 'paragraph' in el and ''.join(e.get('textRun', {}).get('content', '') for e in el['paragraph']['elements']).strip() == 'Annexes']
print('Annexes :', ann, '| attendu à', end)
anc = [el for el in tab['body']['content'] if el.get('startIndex') == end - 1]
print('ancre :', [(el['startIndex'], el['endIndex'], el.get('paragraph', {}).get('paragraphStyle', {}).get('namedStyleType'), el.get('paragraph', {}).get('paragraphStyle', {}).get('pageBreakBefore')) for el in anc])
