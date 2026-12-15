'use strict';

// A page of a section has as many items as the web asks for, so that its covers fill whole
// rows on the screen: between 10 and 200, and 40 when it does not say.

const { after, before, test } = require('node:test');
const assert = require('node:assert');
const { startApp } = require('./helpers/app');

let app;
before(async () => {
  app = await startApp();
  for (let i = 0; i < 50; i += 1) {
    const id = await app.item({ title: `Film ${String(i).padStart(2, '0')}`, mediaType: 'movie', releaseDate: '2010-01-01' });
    const res = await app.api('PUT', '/api/watchlist', { query: { mediaItemId: id } });
    assert.strictEqual(res.status, 200, res.text);
  }
});
after(async () => { await app.stop(); });

const page = async (query) => {
  const res = await app.api('GET', '/api/items/paginated', { query: { mediaType: 'movie', onlyOnWatchlist: true, orderBy: 'title', sortOrder: 'asc', page: 1, ...query } });
  assert.strictEqual(res.status, 200, res.text);
  return res.json;
};

test('without perPage, 40 as always', async () => {
  const res = await page({});
  assert.strictEqual(res.data.length, 40);
  assert.strictEqual(res.totalPages, 2);
});

test('19 columns ask for 57: the 50 fit on one page', async () => {
  const res = await page({ perPage: 57 });
  assert.strictEqual(res.data.length, 50);
  assert.strictEqual(res.totalPages, 1);
});

test('the pages follow the size asked for', async () => {
  const second = await page({ perPage: 42, page: 2 });
  assert.strictEqual(second.data.length, 8);
  assert.strictEqual(second.totalPages, 2);
  assert.strictEqual(second.data[0].title, 'Film 42');
});

test('no fewer than 10 and no more than 200', async () => {
  assert.strictEqual((await page({ perPage: 3 })).data.length, 10);
  assert.strictEqual((await page({ perPage: 100000 })).totalPages, 1);
  const res = await app.api('GET', '/api/items/paginated', { query: { mediaType: 'movie', page: 1, perPage: 'nonsense' } });
  assert.strictEqual(res.status, 400, 'what is not a number is turned away');
});
