#!/usr/bin/env python3
"""総務省の選挙結果調（都道府県別投票率）から src/data/turnout/*.json を生成する。

  python3 -m venv .venv && .venv/bin/pip install xlrd openpyxl
  .venv/bin/python scripts/fetch-turnout.py

値は公表された表をそのまま使う（衆議院＝小選挙区の投票率、参議院＝選挙区の投票者数÷有効権者数）。
補正・推計はしない。出力の `url` は取得した表そのもの。
"""
import datetime, json, pathlib, re, subprocess, tempfile, sys
import openpyxl, xlrd

BASE = 'https://www.soumu.go.jp'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'src/data/turnout'
PREFS = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県']
# (院, 回, 執行日, 結果調ページ, 表の名前)
ELECTIONS = [
    ('衆議院', 46, '2012-12-16', 'shugiin46', '都道府県別投票率（小選挙区）'),
    ('衆議院', 47, '2014-12-14', 'shugiin47', '都道府県別投票率（小選挙区）'),
    ('衆議院', 48, '2017-10-22', 'shugiin48', '都道府県別投票率（小選挙区）'),
    ('衆議院', 49, '2021-10-31', 'shugiin49', '都道府県別投票率（小選挙区）'),
    ('衆議院', 50, '2024-10-27', 'shugiin50', '都道府県別投票率（小選挙区）'),
    ('参議院', 23, '2013-07-21', 'sangiin23', '都道府県別有権者数、投票者数、投票率（選挙区）'),
    ('参議院', 24, '2016-07-10', 'sangiin24', '都道府県別有権者数、投票者数、投票率（選挙区）'),
    ('参議院', 25, '2019-07-21', 'sangiin25', '都道府県別有権者数、投票者数、投票率（選挙区）'),
    ('参議院', 26, '2022-07-10', 'sangiin26', '都道府県別有権者数、投票者数、投票率（選挙区）'),
    ('参議院', 27, '2025-07-20', 'sangiin27', '都道府県別有権者数、投票者数、投票率（選挙区）'),
]

def fetch(url, dest):
    subprocess.run(['curl', '-sS', '-m', '90', '-L', '-f', '-o', str(dest), url], check=True)

def decode(b):
    for enc in ('utf-8', 'cp932'):
        try: return b.decode(enc)
        except UnicodeDecodeError: pass
    raise ValueError('decode')

def rows(path):
    if str(path).endswith('.xlsx'):
        ws = openpyxl.load_workbook(path, data_only=True).worksheets[0]
        return [['' if v is None else v for v in r] for r in ws.iter_rows(values_only=True)]
    s = xlrd.open_workbook(path).sheet_by_index(0)
    return [[c.value for c in s.row(r)] for r in range(s.nrows)]

def clean(x): return str(x).replace('\u3000', '').strip()

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    today = datetime.date.today().isoformat()
    tmp = pathlib.Path(tempfile.mkdtemp())
    for house, n, date, slug, table in ELECTIONS:
        page = f'{BASE}/senkyo/senkyo_s/data/{slug}/index.html'
        page_file = tmp / 'p.html'
        fetch(page, page_file)
        h = decode(page_file.read_bytes())
        title = re.sub(r'\s+', ' ', re.search(r'<title>(.*?)</title>', h, re.S).group(1)).strip()
        links = [(u, re.sub(r'<[^>]+>', '', t).strip()) for u, t in re.findall(r'<a [^>]*href="([^"]+\.xlsx?)"[^>]*>(.*?)</a>', h, re.S)]
        hit = [u for u, t in links if t.startswith(table) and '比較' not in t]
        if len(hit) != 1: sys.exit(f'{slug}: 表が一意に決まりません {hit}')
        url = BASE + hit[0]
        f = tmp / ('t.xlsx' if url.endswith('x') else 't.xls')
        fetch(url, f)
        R = rows(f)
        by = {}
        total = None
        for r in R:
            name = clean(r[0])
            if name in PREFS: by[name] = r
            elif name == '計': total = r
        if list(by) != PREFS or total is None: sys.exit(f'{slug}: 都道府県の行が47件揃いません ({len(by)})')
        if house == '衆議院':   # 投票率(%) 計 は D 列
            pct = {PREFS.index(p): float(by[p][3]) for p in PREFS}
            national = float(total[3])
        else:                   # 有効権者数 計(D) と 投票者数 計(G) から算出
            pct = {PREFS.index(p): float(by[p][6]) / float(by[p][3]) * 100 for p in PREFS}
            national = float(total[6]) / float(total[3]) * 100
        data = {
            'house': house, 'round': n, 'date': date,
            'name': f'第{n}回{"衆議院議員総選挙" if house == "衆議院" else "参議院議員通常選挙"}',
            'basis': '小選挙区' if house == '衆議院' else '選挙区',
            'national': round(national, 2),
            'prefectures': {f'{i + 1:02d}': round(v, 2) for i, v in pct.items()},
            'source': f'総務省「{title.split("｜")[-1]}」{table}',
            'url': url, 'pageUrl': page, 'asOf': today,
        }
        (OUT / f'{"lower" if house == "衆議院" else "upper"}-{n}.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
        print(house, n, date, data['national'], len(data['prefectures']))

main()
