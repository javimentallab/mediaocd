"use strict";

// Search by author in every category: the director or writer of a film, the creator or
// writer of a series, the developer of a game, the author of a book, audiobook or play.
// Each catalogue has its own searchByAuthor(query); this file holds what they share and
// how their results are put together with the search by title.

Object.defineProperty(exports, "__esModule", {
  value: true
});

// The most results a search gives back, whatever the catalogue.
const SEARCH_LIMIT = 50;
exports.SEARCH_LIMIT = SEARCH_LIMIT;

const normalize = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
exports.normalize = normalize;

// A name answers the query when every word of the query is one of its words, in any order:
// "nolan" and "christopher nolan" find Christopher Nolan, "chris" does not. A query of
// fewer than three letters is no name.
const nameMatches = (name, query) => {
  const q = normalize(query);
  if (q.replace(/ /g, '').length < 3) return false;
  const words = new Set(normalize(name).split(' ').filter(Boolean));
  return q.split(' ').every(word => words.has(word));
};
exports.nameMatches = nameMatches;

// The query is the whole name, not only part of it: "christopher nolan", not "nolan".
const isFullName = (name, query) => nameMatches(name, query) && nameMatches(query, name);
exports.isFullName = isFullName;

// The works of an author, marked with whether one of the names found is the whole query.
const authorResults = (items, names, query) => {
  const out = items || [];
  out.fullName = (names || []).some(name => isFullName(name, query));
  return out;
};
exports.authorResults = authorResults;

// Every word of the query is a word of the title.
const titleHasQuery = (item, query) => [item.title, item.originalTitle].some(title => {
  const words = new Set(normalize(title).split(' ').filter(Boolean));
  const q = normalize(query).split(' ').filter(Boolean);
  return q.length > 0 && q.every(word => words.has(word));
});

// The same item, from whichever search it came.
const KEYS = ['tmdbId', 'igdbId', 'openlibraryId', 'audibleId', 'goodreadsId', 'imdbId'];
const itemKey = item => {
  for (const key of KEYS) {
    if (item && item[key] != null && item[key] !== '') return `${item.source || ''}:${key}:${item[key]}`;
  }
  return `title:${normalize(item && item.title)}:${String((item && item.releaseDate) || '').slice(0, 4)}`;
};
exports.itemKey = itemKey;

// With no works of an author, the search by title stays as the catalogue gave it. Otherwise a
// title written just as the query goes first, and then:
// - the works of the author, when the query is a whole name ("christopher nolan") or there are
//   at least half as many of them as titles with every word of the query ("almodovar", whose
//   documentaries are a handful);
// - else the titles with every word of the query, and the works after them ("love": hundreds
//   of films, and some Love who wrote a few).
// Then the rest of the search by title. No item twice, and no more than the limit.
const mergeWithAuthor = (query, byTitle, byAuthor, limit = SEARCH_LIMIT) => {
  const q = normalize(query);
  const titles = byTitle || [];
  const author = byAuthor || [];
  let order = titles;
  if (author.length) {
    const exact = titles.filter(item => normalize(item.title) === q || normalize(item.originalTitle) === q);
    const hits = titles.filter(item => !exact.includes(item) && titleHasQuery(item, query));
    const rest = titles.filter(item => !exact.includes(item) && !hits.includes(item));
    const authorFirst = author.fullName || author.length * 2 >= hits.length;
    order = authorFirst ? [...exact, ...author, ...hits, ...rest] : [...exact, ...hits, ...author, ...rest];
  }
  const seen = new Set();
  const out = [];
  for (const item of order) {
    const key = itemKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
};
exports.mergeWithAuthor = mergeWithAuthor;
