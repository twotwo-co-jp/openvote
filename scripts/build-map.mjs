// 都道府県の地図データ(SVG パス)を生成する。結果は src/data/map/prefectures.json にコミットする。
//   node scripts/build-map.mjs [ne_10m_admin_1_states_provinces.geojson]
// 引数がなければ Natural Earth (パブリックドメイン) の GeoJSON をダウンロードする。
// 出典: Natural Earth, ne_10m_admin_1_states_provinces (public domain), https://www.naturalearthdata.com/
import { readFileSync, writeFileSync } from 'node:fs';
import { geoConicConformal, geoPath } from 'd3-geo';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { feature } from 'topojson-client';

const URL_ = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson';
const src = process.argv[2];
const all = src ? JSON.parse(readFileSync(src, 'utf8')) : await (await fetch(URL_)).json();

const jp = all.features.filter((f) => f.properties.iso_a2 === 'JP');
if (jp.length !== 47) throw new Error(`都道府県が47ではありません: ${jp.length}`);

// 本土周辺の範囲。範囲外（小笠原・南西諸島の一部など）は省略する。沖縄は別枠(inset)で描く。
const inMain = ([lon, lat]) => lon > 128.5 && lon < 146.5 && lat > 30.0 && lat < 46;
const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const centroid = (ring) => ring.reduce((a, [x, y]) => [a[0] + x / ring.length, a[1] + y / ring.length], [0, 0]);

const keep = (f, pred) => {
  const ps = polys(f.geometry).filter((p) => pred(centroid(p[0])));
  return ps.length ? { ...f, geometry: { type: 'MultiPolygon', coordinates: ps } } : null;
};
const code = (f) => f.properties.iso_3166_2.replace('JP-', '');
const mainland = jp.filter((f) => code(f) !== '47').map((f) => keep(f, inMain)).filter(Boolean);
const okinawa = jp.filter((f) => code(f) === '47').map((f) => keep(f, ([lon, lat]) => lon < 130 && lat < 28.5 && lat > 24)).filter(Boolean);

function simplified(features, q) {
  let t = topology({ f: { type: 'FeatureCollection', features } }, 1e5);
  t = presimplify(t);
  t = simplify(t, quantile(t, q));
  return feature(t, t.objects.f).features;
}

const W = 520, H = 560;
const mainProj = geoConicConformal().parallels([32, 44]).rotate([-137, 0]);
const mainFc = { type: 'FeatureCollection', features: simplified(mainland, 0.3) };
mainProj.fitExtent([[6, 6], [W - 6, H - 6]], mainFc);

// 沖縄の inset: 右下（太平洋側の空白）の枠に収める
const okFc = { type: 'FeatureCollection', features: simplified(okinawa, 0.5) };
const insetBox = { x: W - 140, y: H - 110, w: 130, h: 100 };
const okProj = geoConicConformal().parallels([26, 28]).rotate([-127.5, 0]);
okProj.fitExtent([[insetBox.x + 8, insetBox.y + 8], [insetBox.x + insetBox.w - 8, insetBox.y + insetBox.h - 8]], okFc);

const out = [];
const add = (features, proj) => {
  const path = geoPath(proj).digits(1);
  for (const f of features) {
    const d = path(f);
    if (d) out.push({ code: code(f), name: f.properties.name_ja, d });
  }
};
add(mainFc.features, mainProj);
add(okFc.features, okProj);

const prefectures = jp.map(code).sort().map((c) => {
  const parts = out.filter((o) => o.code === c);
  if (!parts.length) throw new Error(`パスなし: ${c}`);
  return { code: c, name: parts[0].name, d: parts.map((p) => p.d).join('') };
});

writeFileSync(
  new URL('../src/data/map/prefectures.json', import.meta.url),
  JSON.stringify({
    width: W,
    height: H,
    inset: insetBox,
    source: 'Natural Earth admin-1 (パブリックドメイン)を簡略化。小笠原・南西諸島の一部などの離島は省略',
    prefectures,
  }),
);
console.log('prefectures', prefectures.length, 'bytes', JSON.stringify(prefectures).length);
