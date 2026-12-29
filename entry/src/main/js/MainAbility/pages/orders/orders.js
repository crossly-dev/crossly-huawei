// Orders: the newest orders waiting to ship. The last-known list shows at once from the cache. Titles are
// filled in after the list, one listing at a time, and remembered so each is fetched once.

import router from '@system.router';
import session from '../../common/data/session.js';
import errors from '../../common/lib/errors.js';
import ordersLib from '../../common/lib/orders.js';

let alive = false;
let token = null;
let api = null;
let orders = [];
let listings = {};
let loadedAt = null;

export default {
  data: {
    rows: [],
    note: '',
    hasNote: false,
    error: '',
    hasError: false,
    isEmpty: false,
    refreshLabel: '',
    busy: false,
  },

  onInit() {
    alive = true;
    token = null;
    api = null;
    orders = [];
    listings = {};
    loadedAt = null;
    this.refreshLabel = this.$t('strings.action_refresh');
    this.setNote(this.$t('strings.loading'));
    const page = this;
    const store = session.store();
    store.getToken(function (stored) {
      if (!alive) return;
      if (stored === null) {
        router.replace({ uri: 'pages/connect/connect' });
        return;
      }
      token = stored;
      store.getOrders(function (cache) {
        if (!alive) return;
        if (cache !== null) {
          orders = cache.orders;
          listings = cache.listings;
          loadedAt = cache.at;
          page.render();
        }
        if (cache === null || session.isStale(cache.at)) page.refresh();
      });
    });
  },

  onDestroy() {
    alive = false;
    if (api !== null) api.cancel();
  },

  translate() {
    const page = this;
    return function (key, params) {
      return page.$t(key, params);
    };
  },

  setNote(text) {
    this.note = text;
    this.hasNote = text !== '';
  },

  setError(text) {
    this.error = text;
    this.hasError = text !== '';
  },

  render() {
    const t = this.translate();
    const rows = [];
    for (let i = 0; i < orders.length; i += 1) rows.push(ordersLib.row(orders[i], t));
    this.rows = rows;
    this.isEmpty = loadedAt !== null && rows.length === 0;
    this.setNote(loadedAt === null ? '' : session.updatedText(loadedAt, t));
  },

  save() {
    // Keep only the titles the current list uses, so the cache file cannot grow without bound.
    const used = {};
    for (let i = 0; i < orders.length; i += 1) {
      const id = orders[i].listingId;
      if (id !== null && listings['l:' + id]) used['l:' + id] = listings['l:' + id];
    }
    listings = used;
    session.store().setOrders({ at: loadedAt, orders: orders, listings: listings });
  },

  refresh() {
    if (this.busy || token === null) return;
    this.busy = true;
    this.setError('');
    this.setNote(this.$t(loadedAt === null ? 'strings.loading' : 'strings.updating'));
    const page = this;
    api = session.api(token);
    api.ordersToShip(function (failure, list) {
      if (!alive) return;
      if (failure === errors.UNAUTHORIZED) {
        page.signOut();
        return;
      }
      if (failure !== null) {
        page.busy = false;
        // A list that loaded before stays on screen under the message.
        page.render();
        page.setError(page.$t(errors.messageKey(failure)));
        page.refreshLabel = page.$t('strings.action_retry');
        return;
      }
      orders = ordersLib.applyListings(list, listings);
      loadedAt = session.now();
      page.refreshLabel = page.$t('strings.action_refresh');
      page.render();
      page.save();
      page.loadTitles();
    });
  },

  loadTitles() {
    const page = this;
    const ids = ordersLib.missingListings(orders, listings, session.config.TITLES_PER_VISIT);
    if (ids.length === 0 || api === null) {
      this.busy = false;
      return;
    }
    api.listings(
      ids,
      function (id, info) {
        if (!alive) return;
        listings['l:' + id] = info;
        ordersLib.applyListings(orders, listings);
        page.render();
      },
      function (failure) {
        if (!alive) return;
        page.busy = false;
        if (failure === errors.UNAUTHORIZED) {
          page.signOut();
          return;
        }
        page.save();
      }
    );
  },

  openOrder(index) {
    const order = orders[index];
    if (!order) return;
    const t = this.translate();
    const words = {
      now: t('strings.time_now'),
      minute: t('strings.time_minute'),
      minutes: t('strings.time_minutes'),
      hour: t('strings.time_hour'),
      hours: t('strings.time_hours'),
      day: t('strings.time_day'),
      days: t('strings.time_days'),
    };
    router.replace({
      uri: 'pages/detail/detail',
      params: ordersLib.detail(order, t, session.now(), session.utcOffsetMinutes(), words),
    });
  },

  back() {
    router.replace({ uri: 'pages/today/today' });
  },

  signOut() {
    if (api !== null) api.cancel();
    token = null;
    session.store().disconnect(function () {
      if (!alive) return;
      router.replace({ uri: 'pages/connect/connect', params: { reason: 'rejected' } });
    });
  },
};
