# Достаёт русские строки из исходников: литералы '…', "…" и куски шаблонов `…${x}…` (→ {0}),
# разрезанные по HTML-тегам, как их увидит DOM. Печатает JSON-список.
import re, json, sys, glob
CYR = re.compile('[А-Яа-яЁё]')
out = []
def add(s):
    s = re.sub(r'\s+', ' ', s).strip()
    if not CYR.search(s): return
    # куски на границах разметки
    for part in re.split(r'<[^>]*>|&[a-z]+;|\\n', s):
        part = part.strip()
        if CYR.search(part): out.append(part)
def templ(body):
    # ${...} с вложенными скобками → {n}
    res, i, n, depth = '', 0, 0, 0
    while i < len(body):
        if body.startswith('${', i):
            j, d = i + 2, 1
            while j < len(body) and d:
                if body[j] == '{': d += 1
                elif body[j] == '}': d -= 1
                j += 1
            inner = body[i+2:j-1]
            # вложенный шаблон — тоже кандидат
            for m in re.finditer(r'`((?:[^`\\]|\\.)*)`', inner): templ(m.group(1))
            for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'", inner): add(m.group(1))
            res += '{%d}' % n; n += 1; i = j
        else:
            res += body[i]; i += 1
    for part in re.split(r'<[^>]*>|&[a-z]+;|\\n', res):
        p = re.sub(r'\s+', ' ', part).strip()
        if CYR.search(p):
            # перенумеровать {n} с нуля
            k = iter(range(99)); p = re.sub(r'\{\d+\}', lambda m: '{%d}' % next(k), p)
            out.append(p)
for f in sys.argv[1:]:
    src = open(f, encoding='utf8').read()
    src = re.sub(r'^\s*//.*$', '', src, flags=re.M)
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    for m in re.finditer(r'`((?:[^`\\]|\\.)*)`', src): templ(m.group(1))
    src2 = re.sub(r'`(?:[^`\\]|\\.)*`', '``', src)
    for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"", src2): add(m.group(1) or m.group(2) or '')
print(json.dumps(sorted(set(out)), ensure_ascii=False))
