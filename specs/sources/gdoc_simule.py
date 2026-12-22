# -*- coding: utf-8 -*-
"""Rejoue les requêtes sur un modèle simplifié du document pour contrôler les index."""
import json, sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_digifactory_doc as G
START = int(sys.argv[1]); lots_dir = sys.argv[2]
buf = ['x'] * (START - 1) + ['\n'] + list('Annexes') + ['\n'] + ['y'] * 50          # une unité UTF-16 par élément
reqs = []
for f in sorted(os.listdir(lots_dir)):
    if f.startswith('digi_'): reqs += json.load(open(os.path.join(lots_dir, f), encoding='utf-8'))
def units(t): 
    b = t.encode('utf-16-le'); return [b[i:i + 2].decode('utf-16-le', 'surrogatepass') for i in range(0, len(b), 2)]
errors = []; styles = []
def para_bounds(i):
    a = i
    while a > 0 and buf[a - 1] not in ('\n', '<C>', '<T>', '<R>', '</T>'): a -= 1
    return a
for n, r in enumerate(reqs):
    k = list(r)[0]; v = r[k]
    if k == 'insertText':
        i = v['location']['index']
        if buf[i] in ('<T>', '<R>', '<C>', '</T>'): errors.append((n, 'insertText sur une borne de tableau', i))
        buf[i:i] = units(v['text'])
    elif k == 'insertTable':
        i = v['location']['index']; t = ['\n', '<T>']
        for _ in range(v['rows']):
            t.append('<R>')
            for _ in range(v['columns']): t += ['<C>', '\n']
        t.append('</T>'); buf[i:i] = t
    elif k in ('updateTextStyle', 'updateParagraphStyle', 'createParagraphBullets'):
        a, b = v['range']['startIndex'], v['range']['endIndex']
        seg = buf[a:b]
        if b <= a or b > len(buf): errors.append((n, 'plage vide ou hors document', a, b))
        styles.append((n, k, a, b, v, ''.join(seg)))
        if k == 'updateTextStyle' and v['textStyle'].get('weightedFontFamily', {}).get('fontFamily') == 'JetBrains Mono' and len(v['fields'].split(',')) == 1:
            if any(x in ('\n', '<C>', '<R>', '<T>', '</T>') for x in seg): errors.append((n, 'plage de code à cheval', ''.join(seg)[:40]))
    elif k == 'insertSectionBreak':
        i = v['location']['index']
        if i and buf[i - 1] not in ('\n', '<S>'): errors.append((n, 'saut de section hors début de paragraphe', i))
        buf[i:i] = ['\n', '<S>']
    elif k == 'deleteContentRange':
        a, b = v['range']['startIndex'], v['range']['endIndex']
        if any(x in ('<T>', '<R>', '<C>', '</T>', '<S>') for x in buf[a:b]) or buf[b] == '<S>': errors.append((n, 'suppression interdite', a, b))
        del buf[a:b]
    elif k == 'updateSectionStyle':
        if buf[v['range']['startIndex'] - 1] != '<S>': errors.append((n, 'pas de début de section à cet index', v['range']['startIndex']))
    elif k in ('updateTableCellStyle', 'updateTableColumnProperties', 'pinTableHeaderRows', 'updateTableRowStyle'):
        loc = v.get('tableStartLocation') or v['tableRange']['tableCellLocation']['tableStartLocation']
        if buf[loc['index']] != '<T>': errors.append((n, 'pas de tableau à cet index', loc['index']))
    else: errors.append((n, 'requête inconnue', k))
# le chapitre tel qu'écrit
end = max(i for i in range(len(buf) - 8) if ''.join(buf[i:i + 8]) == 'Annexes\n')
chap = buf[START:end]
text = ''.join(chap)
print('erreurs :', errors[:10], '| unités écrites :', len(chap), '| Annexes à', end)
# contrôle des plages mises en forme, sur le tampon final (les styles suivent les insertions : on relit la plage au moment de la requête)
code = [s for s in styles if s[1] == 'updateTextStyle' and s[4]['textStyle'].get('weightedFontFamily', {}).get('fontFamily') == 'JetBrains Mono' and s[4]['fields'] == 'weightedFontFamily']
print('plages de code :', len(code), '| exemples :', [c[5] for c in code[:6]], [c[5] for c in code[-4:]])
heads = [s for s in styles if s[1] == 'updateParagraphStyle' and str(s[4]['paragraphStyle'].get('namedStyleType', '')).startswith('HEADING')]
print('titres :', len(heads)); print([h[5].strip() for h in heads])
bold = [s for s in styles if s[1] == 'updateTextStyle' and s[4]['textStyle'].get('weightedFontFamily', {}).get('weight') == 600 and s[4]['fields'] == 'weightedFontFamily,foregroundColor']
print('gras :', len(bold), [b[5] for b in bold[:8]])
bul = [s for s in styles if s[1] == 'createParagraphBullets']; print('listes :', len(bul), [b[5][:30].replace('\n', '¶') for b in bul[:4]])
# texte attendu : chaque ligne du Markdown débalisée doit se retrouver
md = open(G.MD, encoding='utf-8').read()
for a, b in G.REFS: md = md.replace(a, b)
missing = []
for l in md.splitlines():
    if not l.strip() or l.startswith(('#', '![', '|---')) or l.startswith('Version'): continue
    parts = [c.strip() for c in l.strip()[1:-1].split('|')] if l.startswith('|') else [re.sub(r'^(- |\d+\. )', '', l)]
    for p in parts:
        t = G.inline(p)[0]
        if t and t not in text and t.upper() not in text: missing.append(t[:50])
print('textes manquants :', missing[:10], len(missing))
print('repères :', re.findall(r'\[\[IMG:\w+\]\]', text))
print('sections :', [(i, ''.join(buf[i + 1:i + 30]).split(chr(10))[0]) for i in range(START, end + 1) if buf[i] == '<S>'])
print(text[:400].replace('\n', '¶'))
print('…', text[-300:].replace('\n', '¶'))
