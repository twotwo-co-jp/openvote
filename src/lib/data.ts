import { getCollection } from 'astro:content';

/** 日付昇順の選挙一覧。region は地域名に解決して返す */
export async function loadElections() {
  const [elections, regions] = await Promise.all([getCollection('elections'), getCollection('regions')]);
  const name = new Map(regions.map((r) => [r.id, r.data.name]));
  const code = new Map(regions.map((r) => [r.id, r.data.code]));
  return elections
    .map((e) => ({ id: e.id, ...e.data, regionName: name.get(e.data.region) ?? e.data.region, regionCode: code.get(e.data.region) ?? '' }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}年${m}月${d}日`;
};

export async function loadPolls() {
  return (await getCollection('polls')).map((p) => ({ id: p.id, ...p.data }));
}
