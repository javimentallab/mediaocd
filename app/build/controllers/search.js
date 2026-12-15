"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.SearchController = void 0;
var _typescriptRoutesToOpenapiServer = require("typescript-routes-to-openapi-server");
var _metadataProviders = require("../metadata/metadataProviders");
var _mediaItem = require("../repository/mediaItem");
var _fuzzy = require("../search/fuzzy");
var _byAuthor = require("../search/byAuthor");
/**
 * @openapi_tags Search
 */
class SearchController {
  /**
   * @openapi_operationId search
   */
  search = (0, _typescriptRoutesToOpenapiServer.createExpressRoute)(async (req, res) => {
    var _query$trim;
    const userId = Number(req.user);
    const {
      mediaType,
      q: query
    } = req.query;
    if (typeof query !== 'string' || (query === null || query === void 0 || (_query$trim = query.trim()) === null || _query$trim === void 0 ? void 0 : _query$trim.length) === 0) {
      res.sendStatus(400);
      return;
    }
    if (!_metadataProviders.metadataProviders.has(mediaType)) {
      throw new Error(`No metadata provider for "${mediaType}"`);
    }
    const metadataProvider = _metadataProviders.metadataProviders.get(mediaType);
    // By title and by author at once; a catalogue that cannot be asked by author gives nothing.
    const byAuthor = typeof metadataProvider.searchByAuthor === 'function' ? metadataProvider.searchByAuthor(query).catch(() => []) : Promise.resolve([]);
    let searchResult = await metadataProvider.search(query);
    /*mediaocd:forgiving-search*/
    let local = [];
    const authorResult = (await byAuthor) || [];
    if ((!searchResult || searchResult.length === 0) && authorResult.length === 0) {
      local = (await _fuzzy.searchIds(query, mediaType, { strict: true }).catch(() => [])).slice(0, _byAuthor.SEARCH_LIMIT);
      for (const other of await _fuzzy.corrections(query, mediaType).catch(() => [])) {
        searchResult = await metadataProvider.search(other).catch(() => []);
        if (searchResult && searchResult.length) break;
      }
    }
    searchResult = (0, _byAuthor.mergeWithAuthor)(query, searchResult || [], authorResult, _byAuthor.SEARCH_LIMIT - local.length);
    const result = await _mediaItem.mediaItemRepository.mergeSearchResultWithExistingItems(searchResult || [], mediaType);
    const ids = [...new Set([...local, ...result.map(item => item.id)])];
    const existingItemsDetails = await _mediaItem.mediaItemRepository.items({
      userId: userId,
      mediaItemIds: ids
    });
    existingItemsDetails.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    res.send(existingItemsDetails);
  });
}
exports.SearchController = SearchController;
//# sourceMappingURL=search.js.map