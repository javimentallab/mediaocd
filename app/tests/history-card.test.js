'use strict';

// "History" is one box, the same on the page of every kind of media, with or without entries.

const { test } = require('node:test');
const assert = require('node:assert');
const { bundleSource, languageSetup } = require('./helpers/bundle');

const source = bundleSource();
const start = source.indexOf('/*mediaocd:history-card*/');
const card = source.slice(start, start + 2600);

test('the box is on the page of every kind of media, also with no entries', () => {
  assert.ok(start > 0, 'the box is in the bundle');
  assert.ok(source.slice(start - 2, start).endsWith(','), 'no condition before the box');
  assert.ok(card.includes('xo._("No entries yet")'));
});

test('it has the same name for every kind of media', () => {
  assert.strictEqual(card.split('{id:"History"}').length - 1, 2, 'as a link and as plain text');
  assert.doesNotMatch(card, /id:"(Seen|Read|Listened|Played) history"/);
  const { catalogues } = languageSetup();
  assert.strictEqual(catalogues.es.History, 'Historial');
  assert.strictEqual(catalogues.en.History, 'History');
});

test('the history page also words the entries of a theatre play', () => {
  const page = source.slice(source.indexOf('{id:"Listened at {0}"') - 1500, source.indexOf('{id:"Played at {0}"'));
  for (const id of ['{0, plural, one {Seen 1 time} other {Seen # times}}', 'Seen at {0}']) {
    const at = page.indexOf(`{id:"${id}"`);
    assert.ok(at > 0, id);
    const condition = page.slice(page.lastIndexOf('(Io(a)', at), at);
    assert.ok(condition.includes('Tt(a)'), `${id} counts theatre`);
  }
});

test('the button that removes an entry also has its text for a theatre play', () => {
  assert.ok(source.includes('||Tt(o))&&r.createElement(Xe,{id:"Remove from seen history"})'));
});
