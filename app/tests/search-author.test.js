'use strict';

// The search of every category also finds by author, and gives up to 50 results.
// TMDB, Open Library, Audible, IGDB and Wikidata are simulated.

const { after, before, test } = require('node:test');
const assert = require('node:assert');
const { calls, onRequest, startApp } = require('./helpers/app');

let app;
let byAuthor;
before(async () => {
  app = await startApp();
  // eslint-disable-next-line global-require
  byAuthor = require('../build/search/byAuthor');
});
after(async () => { await app.stop(); });

const search = async (mediaType, q) => {
  const res = await app.api('GET', '/api/search', { query: { mediaType, q } });
  assert.strictEqual(res.status, 200, res.text);
  return res.json.map((item) => item.title);
};
const query = (url) => new URL(url).searchParams;

test('a name is every word of the query, in any order, without accents or case', () => {
  assert.ok(byAuthor.nameMatches('Christopher Nolan', 'nolan'));
  assert.ok(byAuthor.nameMatches('Christopher Nolan', 'NOLAN christopher'));
  assert.ok(byAuthor.nameMatches('Carlos Ruiz Zafón', 'ruiz zafon'));
  assert.ok(!byAuthor.nameMatches('Christopher Nolan', 'chris'));
  assert.ok(!byAuthor.nameMatches('Christopher Nolan', 'nolan jonathan'));
  assert.ok(!byAuthor.nameMatches('Al Pacino', 'al'), 'two letters are no name');
});

test('an exact title first; then the works of the author or the titles with the query, whichever weighs more', () => {
  const byTitle = [
    { source: 's', tmdbId: 1, title: 'Nolan Story' }, { source: 's', tmdbId: 2, title: 'Nolan' }, { source: 's', tmdbId: 4, title: 'Something Else' },
    { source: 's', tmdbId: 5, title: 'Finding Nolan' }, { source: 's', tmdbId: 6, title: 'Facing Nolan' },
  ];
  const work = (id) => ({ source: 's', tmdbId: id, title: `Work ${id}` });
  const few = (q) => byAuthor.authorResults([work(3)], ['Christopher Nolan'], q);
  const many = byAuthor.authorResults([work(3), work(7), work(8), work(9)], ['Christopher Nolan'], 'nolan');
  const ids = (q, author, limit) => byAuthor.mergeWithAuthor(q, byTitle, author, limit).map((i) => i.tmdbId);
  assert.strictEqual(few('nolan').fullName, false);
  assert.strictEqual(few('christopher nolan').fullName, true);
  assert.deepStrictEqual(ids('nolan', few('nolan')), [2, 1, 5, 6, 3, 4], 'part of a name and few works: the titles with the word first');
  assert.deepStrictEqual(ids('nolan', many), [2, 3, 7, 8, 9, 1, 5, 6, 4], 'part of a name and many works: the works first');
  assert.deepStrictEqual(ids('christopher nolan', few('christopher nolan')), [3, 1, 2, 4, 5, 6], 'a whole name: the works first');
  assert.deepStrictEqual(ids('nolan', byAuthor.authorResults([], [], 'nolan')), [1, 2, 4, 5, 6], 'no works: as the catalogue gave it');
  assert.deepStrictEqual(ids('nolan', many, 2), [2, 3], 'once each and up to the limit');
  assert.deepStrictEqual(ids('nolan', byAuthor.authorResults([work(1), work(3)], [], 'nolan')).filter((id) => id === 1).length, 1, 'no item twice');
});

test('films: by title, 50 results from the first three pages of TMDB', async () => {
  const removers = [
    onRequest(/api\.themoviedb\.org\/3\/search\/movie\?.*query=love/, (url) => {
      const page = Number(query(url).get('page') || 1);
      return { total_pages: 9, results: Array.from({ length: 20 }, (_, i) => ({ id: 5000 + (page - 1) * 20 + i, title: `Love ${(page - 1) * 20 + i}` })) };
    }),
    onRequest(/api\.themoviedb\.org\/3\/search\/person\?.*query=love/, { results: [] }),
  ];
  const found = await search('movie', 'love');
  const pages = calls.filter((c) => /search\/movie\?.*query=love/.test(c.url)).map((c) => query(c.url).get('page') || '1');
  removers.forEach((remove) => remove());
  assert.strictEqual(found.length, 50);
  assert.deepStrictEqual(pages.sort(), ['1', '2', '3'], 'not one page more than needed');
});

test('films: by director or writer, the best known first, never what they only produced', async () => {
  const removers = [
    onRequest(/api\.themoviedb\.org\/3\/search\/movie\?.*query=christopher/, { total_pages: 1, results: [] }),
    onRequest(/api\.themoviedb\.org\/3\/search\/person\?.*query=christopher/, {
      results: [{ id: 525, name: 'Christopher Nolan' }, { id: 9, name: 'Christopher Lee' }],
    }),
    onRequest(/api\.themoviedb\.org\/3\/person\/525\/movie_credits/, {
      crew: [
        { id: 27205, title: 'Inception', department: 'Directing', popularity: 50 },
        { id: 155, title: 'The Dark Knight', department: 'Writing', popularity: 60 },
        { id: 27205, title: 'Inception', department: 'Writing', popularity: 50 },
        { id: 7001, title: 'Only Produced', department: 'Production', popularity: 99 },
      ],
    }),
  ];
  const found = await search('movie', 'christopher nolan');
  const askedLee = calls.some((c) => /person\/9\//.test(c.url));
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(found, ['The Dark Knight', 'Inception']);
  assert.ok(!askedLee, 'someone whose name is not the query is not asked about');
});

test('series: by creator, before what they only wrote', async () => {
  const removers = [
    onRequest(/api\.themoviedb\.org\/3\/search\/tv\?.*query=gilligan/, { total_pages: 1, results: [] }),
    onRequest(/api\.themoviedb\.org\/3\/search\/person\?.*query=gilligan/, { results: [{ id: 66633, name: 'Vince Gilligan' }] }),
    onRequest(/api\.themoviedb\.org\/3\/person\/66633\/tv_credits/, {
      crew: [
        { id: 4087, name: 'The X-Files', department: 'Writing', popularity: 90 },
        { id: 1396, name: 'Breaking Bad', department: 'Creator', popularity: 80 },
      ],
    }),
  ];
  const found = await search('tv', 'gilligan');
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(found, ['Breaking Bad', 'The X-Files']);
});

test('books: by author in Open Library, only what that author wrote', async () => {
  const removers = [
    onRequest(/openlibrary\.org\/search\.json\?.*q=ruiz/, { docs: [] }),
    onRequest(/openlibrary\.org\/search\.json\?.*author=ruiz/, {
      docs: [
        { key: '/works/OL900001W', title: 'La sombra del viento', author_name: ['Carlos Ruiz Zafón'] },
        { key: '/works/OL900002W', title: 'Someone Else', author_name: ['Ana Ruiz'] },
      ],
    }),
  ];
  const found = await search('book', 'ruiz zafon');
  const limit = calls.filter((c) => /openlibrary\.org\/search\.json/.test(c.url)).map((c) => query(c.url).get('limit'));
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(found, ['La sombra del viento']);
  assert.ok(limit.every((l) => l === '50'), 'and up to 50');
});

test('audiobooks: by author in Audible, not by translator', async () => {
  const removers = [
    onRequest(/api\.audible\.[a-z.]+\/1\.0\/catalog\/products\?.*title=sanderson/, { products: [] }),
    onRequest(/api\.audible\.[a-z.]+\/1\.0\/catalog\/products\?.*author=sanderson/, {
      products: [
        { asin: 'B0TEST0001', title: 'Juramentada', authors: [{ name: 'Brandon Sanderson' }, { name: 'Manuel Viciano - translator' }] },
        { asin: 'B0TEST0002', title: 'Translated By Him', authors: [{ name: 'Other Writer' }, { name: 'Brandon Sanderson - translator' }] },
      ],
    }),
  ];
  const found = await search('audiobook', 'sanderson');
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(found, ['Juramentada']);
});

test('games: by the studio that developed them, not the one that published them', async () => {
  // eslint-disable-next-line global-require
  const { IGDB } = require('../build/metadata/provider/igdb');
  const igdb = new IGDB();
  const asked = [];
  igdb.get = async (endpoint, body) => {
    asked.push([endpoint, body]);
    if (endpoint === 'companies') {
      return [
        { id: 1, name: 'FromSoftware', developed: [10, 12, 10] },
        { id: 2, name: 'From Software Fans', developed: [20] },
        { id: 3, name: 'FromSoftwareish', developed: [30] },
      ];
    }
    return [{ id: 10, name: 'Elden Ring' }, { id: 12, name: 'Bloodborne' }];
  };
  const found = await igdb.searchByAuthor('fromsoftware');
  assert.deepStrictEqual(found.map((g) => g.title), ['Elden Ring', 'Bloodborne']);
  assert.ok(found.fullName, 'the query is the whole name of the studio');
  assert.match(asked[0][1], /fields id,name,developed;/);
  assert.strictEqual(asked.length, 2, 'two requests: the companies, with what they developed, and the games');
  assert.match(asked[1][1], /where id = \(10,12\)/, 'only the games of the company whose name is the query, each once');
  assert.deepStrictEqual(await igdb.searchByAuthor('fr'), [], 'two letters are no name');
});

test('theatre: by author in Wikidata, through its search and not its slow SPARQL service', async () => {
  const asked = [];
  const removers = [
    onRequest(/www\.teatro\.es\//, ''),
    onRequest(/query\.wikidata\.org\/sparql/, { results: { bindings: [] } }),
    onRequest(/www\.wikidata\.org\/w\/api\.php/, (url) => {
      const p = query(url);
      asked.push(Object.fromEntries(p));
      const search = p.get('srsearch') || '';
      if (search.includes('haswbstatement:P31=Q5')) return { query: { search: [{ title: 'Q41408' }, { title: 'Q5000' }] } };
      if (search.includes('haswbstatement:P50=')) return { query: { search: [{ title: 'Q886624' }, { title: 'Q3206343' }] } };
      if (p.get('action') === 'wbgetentities' && p.get('ids') === 'Q41408|Q5000') {
        return {
          entities: {
            Q41408: { labels: { es: { value: 'Federico García Lorca' } }, aliases: { es: [{ value: 'Lorca' }] } },
            Q5000: { labels: { es: { value: 'Isabel Someone' } }, aliases: {} },
          },
        };
      }
      if (p.get('action') === 'wbgetentities') {
        return { entities: { Q886624: { labels: { es: { value: 'Bodas de sangre' } } }, Q3206343: { labels: {} } } };
      }
      return { query: { pages: { 1: { title: 'Q886624', pageimage: 'Bodas.jpg' } } } };
    }),
  ];
  const found = await search('theater', 'garcia lorca');
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(found, ['Bodas de sangre'], 'a work without a title of its own does not come out');
  const works = asked.find((a) => (a.srsearch || '').includes('P50='));
  assert.match(works.srsearch, /haswbstatement:P50=Q41408 /, 'only the works of the person whose name is the query');
  assert.match(works.srsearch, /-haswbstatement:P31=Q7777570/, 'and not stagings');
});

test('theatre: a slow SPARQL does not hold the search; what it finds late is there the next time', async () => {
  const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
  const removers = [
    onRequest(/www\.teatro\.es\//, ''),
    onRequest(/query\.wikidata\.org\/sparql/, async () => {
      await wait(2600);
      return { results: { bindings: [{ item: { value: 'http://www.wikidata.org/entity/Q999001' }, itemLabel: { value: 'Hamlet en verso' } }] } };
    }),
    onRequest(/www\.wikidata\.org\/w\/api\.php/, (url) => {
      const p = query(url);
      const search = p.get('srsearch') || '';
      if (search.includes('haswbstatement:P31=Q5')) return { query: { search: [] } };
      if (search.startsWith('hamlet ')) return { query: { search: [{ title: 'Q41567' }] } };
      if (p.get('action') === 'wbgetentities') return { entities: { Q41567: { labels: { es: { value: 'Hamlet' } } } } };
      return { query: { pages: {} } };
    }),
  ];
  const started = Date.now();
  const first = await search('theater', 'hamlet');
  const took = Date.now() - started;
  await wait(1200);
  const second = await search('theater', 'hamlet');
  removers.forEach((remove) => remove());
  assert.deepStrictEqual(first, ['Hamlet'], 'the fast search answers');
  assert.ok(took < 2500, `in ${took} ms, not the 2.6 s of SPARQL`);
  assert.ok(second.includes('Hamlet en verso'), 'SPARQL, kept when it came');
});
