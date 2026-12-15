"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.IGDB = void 0;
var _urlJoin = _interopRequireDefault(require("url-join"));
var _axios = _interopRequireDefault(require("axios"));
var _requestQueue = require("../../requestQueue");
var _metadataProvider = require("../metadataProvider");
var _globalSettings = require("../../repository/globalSettings");
var _byAuthor = require("../../search/byAuthor");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
const getPosterUrl = (path, size = 't_original') => {
  return (0, _urlJoin.default)('https://images.igdb.com/igdb/image/upload/', size, path + '.jpg');
};
class IGDB extends _metadataProvider.MetadataProvider {
  name = 'IGDB';
  mediaType = 'video_game';
  async titles(mediaItem) {
    if (!_globalSettings.GlobalConfiguration.configuration.igdbClientId) return null;
    if (!mediaItem.igdbId) return [];
    const res = await this.get('games', `fields name,alternative_names.name,game_localizations.name; where id = ${Number(mediaItem.igdbId)};`);
    const game = (res && res[0]) || {};
    return [...(game.alternative_names || []), ...(game.game_localizations || [])].map(t => t.name).filter(Boolean);
  }
  async search(query) {
    const result = await this.searchGames(query);
    return Promise.all(result.map(item => this.mapGame(item)));
  }
  // The author of a game is the studio that developed it: the games of the companies whose
  // name is the query, the most rated first.
  async searchByAuthor(query) {
    const words = (0, _byAuthor.normalize)(query);
    if (words.replace(/ /g, '').length < 3) return [];
    const longest = words.split(' ').sort((a, b) => b.length - a.length)[0].replace(/"/g, '');
    // Each company lists the games it developed (not those it only published or ported).
    const companies = (await this.get('companies', `fields id,name,developed; where name ~ *"${longest}"*; limit 50;`)) || [];
    const found = companies.filter(company => (0, _byAuthor.nameMatches)(company.name, query)).slice(0, 10);
    if (!found.length) return (0, _byAuthor.authorResults)([], [], query);
    const gameIds = [...new Set(found.flatMap(company => company.developed || []).map(Number).filter(Boolean))];
    if (!gameIds.length) return (0, _byAuthor.authorResults)([], found.map(company => company.name), query);
    const games = (await this.get('games', `fields 
        name,
        first_release_date,
        summary,
        cover.image_id, 
        involved_companies.company.name, 
        involved_companies.developer, 
        platforms.name, 
        genres.name, 
        websites.url; 
      where id = (${gameIds.join(',')}) & version_parent = null; 
      sort total_rating_count desc; 
      limit ${_byAuthor.SEARCH_LIMIT};`)) || [];
    return (0, _byAuthor.authorResults)(games.map(game => this.mapGame(game)), found.map(company => company.name), query);
  }
  async details(mediaItem) {
    const result = await this.game(mediaItem.igdbId);
    if (!result) return null;
    const mapped = this.mapGame(result);
    const ttb = await this.gameTimeToBeat(mediaItem.igdbId); // mediaocd: time_to_beat
    if (ttb) mapped.runtime = ttb;
    return mapped;
  }
  mapGame(searchResult) {
    var _searchResult$website, _searchResult$involve, _searchResult$platfor;
    return {
      needsDetails: false,
      source: this.name,
      mediaType: this.mediaType,
      igdbId: searchResult.id,
      releaseDate: searchResult.first_release_date ? new Date(searchResult.first_release_date * 1000).toISOString() : null,
      title: searchResult.name,
      overview: searchResult.summary,
      externalPosterUrl: searchResult.cover ? getPosterUrl(searchResult.cover.image_id) : null,
      genres: searchResult.genres ? searchResult.genres.map(genre => genre.name) : null,
      url: ((_searchResult$website = searchResult.websites) === null || _searchResult$website === void 0 ? void 0 : _searchResult$website.length) > 0 ? searchResult.websites[0].url : null,
      developer: (_searchResult$involve = searchResult.involved_companies) === null || _searchResult$involve === void 0 || (_searchResult$involve = _searchResult$involve.find(item => item.developer)) === null || _searchResult$involve === void 0 ? void 0 : _searchResult$involve.company.name,
      platform: (_searchResult$platfor = searchResult.platforms) === null || _searchResult$platfor === void 0 ? void 0 : _searchResult$platfor.map(value => value.name)
    };
  }
  async gameTimeToBeat(gameId) { // mediaocd: time_to_beat
    try {
      const res = await this.get('game_time_to_beats', `fields hastily,normally,completely; where game_id = ${gameId};`);
      if (!res || !res.length) return null;
      const t = res[0];
      // 500h cap: IGDB stores absurd 'completely' values for endless games
      // (Star Citizen → 100,000h, MMOs → years). Anything > 500h is treated
      // as no meaningful time-to-beat data, so the homepage total stays sane.
      const CAP_SECONDS = 500 * 3600;
      const candidates = [t.completely, t.normally, t.hastily].filter(s => s && s > 0 && s <= CAP_SECONDS);
      if (!candidates.length) return null;
      const seconds = Math.max.apply(null, candidates);
      return Math.round(seconds / 60);
    } catch (e) {
      return null;
    }
  }
  async game(gameId) {
    const res = await this.get('games', `fields 
        name,
        first_release_date,
        summary,
        cover.image_id, 
        involved_companies.company.name, 
        involved_companies.developer, 
        platforms.name, 
        platforms.platform_logo.id, 
        genres.name, 
        platforms.id,
        release_dates.date,
        release_dates.platform,
        websites.url; 
      where id = ${gameId} & version_parent = null;`);
    if ((res === null || res === void 0 ? void 0 : res.length) > 0) {
      return res[0];
    }
  }
  async searchGames(query) {
    return await this.get('games', `fields 
        name,
        first_release_date,
        summary,
        cover.image_id, 
        involved_companies.company.name, 
        involved_companies.developer, 
        platforms.name, 
        platforms.platform_logo.id, 
        genres.name, 
        platforms.id,
        release_dates.date,
        release_dates.platform,
        websites.url; 
      search "${query}"; 
      where version_parent = null; 
      limit 50;`);
  }
  async get(endpoint, query) {
    await this.refreshToken();
    const result = await this.requestQueue.request(() => _axios.default.post((0, _urlJoin.default)('https://api.igdb.com/v4/', endpoint), query, {
      headers: {
        Authorization: 'Bearer ' + this.token.access_token,
        'Client-ID': _globalSettings.GlobalConfiguration.configuration.igdbClientId
      }
    }));
    return result.data;
  }
  async refreshToken() {
    var _this$tokenAcquiredAt, _this$token;
    if (((_this$tokenAcquiredAt = this.tokenAcquiredAt) === null || _this$tokenAcquiredAt === void 0 ? void 0 : _this$tokenAcquiredAt.getTime()) + ((_this$token = this.token) === null || _this$token === void 0 ? void 0 : _this$token.expires_in) * 1000 > new Date().getTime()) {
      return;
    }
    const result = await this.requestQueue.request(() => _axios.default.post('https://id.twitch.tv/oauth2/token', null, {
      params: {
        client_id: _globalSettings.GlobalConfiguration.configuration.igdbClientId,
        client_secret: _globalSettings.GlobalConfiguration.configuration.igdbClientSecret,
        grant_type: 'client_credentials'
      }
    }));
    if (result.status === 200) {
      this.token = result.data;
      this.tokenAcquiredAt = new Date();
    }
  }
  requestQueue = new _requestQueue.RequestQueue({
    timeBetweenRequests: 250
  });
}
exports.IGDB = IGDB;
//# sourceMappingURL=igdb.js.map