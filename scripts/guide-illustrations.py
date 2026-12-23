#!/usr/bin/env python3
"""Режет SVG-листы иллюстраций «Гида», выгруженные из Figma, на отдельные схемы.

python3 scripts/guide-illustrations.py <папка с листами {ru,en,de}-{light,dark}.svg>

Листы: «Гид · Иллюстрации» (узлы 85:2, 113:2, 115:2 и тёмные 109:3153, 116:654,
116:2060). Результат: assets/img/guide/{язык}/{номер}[-m]-{тема}.svg.
"""
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

NS = 'http://www.w3.org/2000/svg'
ET.register_namespace('', NS)
ROOT = Path(__file__).resolve().parent.parent
NUM = re.compile(r'-?\d+\.\d{3,}(?:e-?\d+)?')
REF = re.compile(r'url\(#([^)]+)\)|^#(.+)$')


def short(value):
    return NUM.sub(lambda m: f'{float(m[0]):.2f}'.rstrip('0').rstrip('.'), value)


def frame(clip):
    """Прямоугольник обрезки схемы в координатах листа: x, y, ширина, высота."""
    rect = clip[0]
    x, y, s = map(float, re.match(r'translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)', rect.get('transform')).groups())
    return x, y, float(rect.get('width')) * s, float(rect.get('height')) * s, float(rect.get('width')), float(rect.get('height'))


def cut(sheet, out, theme):
    root = ET.parse(sheet).getroot()
    ids = {e.get('id'): e for d in root.findall(f'{{{NS}}}defs') for e in d.iter() if e.get('id')}
    done = 0
    for cell in root.find(f'{{{NS}}}g'):
        name = cell.get('id', '').encode('latin-1').decode('utf-8')
        m = re.match(r'\D+(\d+)( · телефон)?$', name)
        if not m:
            continue
        for scheme in cell.findall(f'{{{NS}}}g'):
            ref = REF.match(scheme.get('clip-path', ''))
            if not ref:
                continue
            x, y, w, h, bw, bh = frame(ids[ref[1]])
            if (round(bw), round(bh)) != (560, 300):
                continue
            break
        else:
            raise SystemExit(f'{sheet}: нет схемы 560×300 в «{name}»')
        # только используемые определения, с короткими именами
        names, defs, queue = {}, [], [scheme]
        while queue:
            for e in queue.pop(0).iter():
                for key, value in list(e.attrib.items()):
                    r = REF.match(value) if 'url(#' in value or key.endswith('href') else None
                    if not r:
                        continue
                    old = r[1] or r[2]
                    if old not in ids:
                        continue
                    if old not in names:
                        names[old] = f'r{len(names)}'
                        defs.append(ids[old])
                        queue.append(ids[old])
                    e.set(key, f'url(#{names[old]})' if r[1] else f'#{names[old]}')
        svg = ET.Element(f'{{{NS}}}svg', {'width': '560', 'height': '300', 'viewBox': short(f'{x} {y} {w} {h}'), 'fill': 'none'})
        if defs:
            ET.SubElement(svg, f'{{{NS}}}defs').extend(defs)
        svg.append(scheme)
        for e in svg.iter():
            old = e.get('id')
            if old is not None:
                if old in names:
                    e.set('id', names[old])
                elif old not in names.values():
                    del e.attrib['id']
            for key, value in e.attrib.items():
                if key != 'id':
                    e.set(key, short(value))
            e.text = e.tail = None
        target = out / f"{m[1]}{'-m' if m[2] else ''}-{theme}.svg"
        target.write_bytes(ET.tostring(svg))
        done += 1
    return done


def main(folder):
    for lang in ('ru', 'en', 'de'):
        out = ROOT / 'assets/img/guide' / lang
        out.mkdir(parents=True, exist_ok=True)
        for theme in ('light', 'dark'):
            print(lang, theme, cut(Path(folder) / f'{lang}-{theme}.svg', out, theme))


if __name__ == '__main__':
    main(sys.argv[1])
