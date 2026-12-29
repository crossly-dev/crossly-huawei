// Today: revenue of the last 30 days, orders to ship, unread messages.
// Last-known numbers show at once from the cache; a refresh fills them in as each answer arrives.

import router from '@system.router';
import session from '../../common/data/session.js';
import errors from '../../common/lib/errors.js';
import todayLib from '../../common/lib/today.js';

let alive = false;
let token = null;
let api = null;
let numbers = null;

export default {
  data: {
    revenue: '--',
    toShip: '--',
    unread: '--',
    note: '',
    hasNote: false,
    error: '',
    hasError: false,
    refreshLabel: '',
    disconnectLabel: '',
    busy: false,
    confirming: false,
  },

  onInit() {
    alive = true;
    token = null;
    api = null;
    numbers = null;
    this.refreshLabel = this.$t('strings.action_refresh');
    this.disconnectLabel = this.$t('strings.action_disconnect');
    this.render();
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
      store.getToday(function (cached) {
        if (!alive) return;
        numbers = cached;
        page.render();
        if (cached !== null) page.setNote(session.updatedText(cached.at, page.translate()));
        if (cached === null || session.isStale(cached.at)) page.refresh();
      });
    });
  },

  onDestroy() {
    alive = false;
    if (api !== null) api.cancel();
  },

  /** $t as a plain function, for the helpers in common/. */
  translate() {
    const page = this;
    return function (key, params) {
      return page.$t(key, params);
    };
  },

  render() {
    const shown = todayLib.display(numbers, this.$t('strings.value_unknown'));
    this.revenue = shown.revenue;
    this.toShip = shown.toShip;
    this.unread = shown.unread;
  },

  setNote(text) {
    this.note = text;
    this.hasNote = text !== '';
  },

  setError(text) {
    this.error = text;
    this.hasError = text !== '';
  },

  refresh() {
    if (this.busy || token === null) return;
    this.busy = true;
    this.confirming = false;
    this.disconnectLabel = this.$t('strings.action_disconnect');
    this.setError('');
    this.setNote(this.$t(numbers === null ? 'strings.loading' : 'strings.updating'));
    const page = this;
    const fresh = { revenue: null, toShip: null, unread: null };
    api = session.api(token);
    api.today(
      function (field, value) {
        if (!alive) return;
        // Show each number as soon as it arrives.
        fresh[field] = value;
        const before = numbers === null ? todayLib.empty() : numbers;
        const preview = {
          revenue: fresh.revenue === null ? before.revenue : fresh.revenue,
          toShip: fresh.toShip === null ? before.toShip : fresh.toShip,
          unread: fresh.unread === null ? before.unread : fresh.unread,
        };
        const shown = todayLib.display(preview, page.$t('strings.value_unknown'));
        page.revenue = shown.revenue;
        page.toShip = shown.toShip;
        page.unread = shown.unread;
      },
      function (result) {
        if (!alive) return;
        page.busy = false;
        if (result.unauthorized) {
          page.signOut('rejected');
          return;
        }
        numbers = todayLib.merge(numbers, result.numbers, result.failures, session.now());
        page.render();
        if (todayLib.hasAny(result.numbers)) session.store().setToday(numbers);
        const failed = [];
        if (result.failures.revenue !== null) failed.push(result.failures.revenue);
        if (result.failures.toShip !== null) failed.push(result.failures.toShip);
        if (result.failures.unread !== null) failed.push(result.failures.unread);
        // One number without its scope just shows "--". A message appears when the watch could not reach
        // Crossly, or when nothing at all loaded.
        let failure = null;
        if (failed.length === 3) failure = errors.worst(failed);
        else {
          const others = [];
          for (let i = 0; i < failed.length; i += 1) {
            if (failed[i] !== errors.FORBIDDEN) others.push(failed[i]);
          }
          failure = errors.worst(others);
        }
        page.setError(failure === null ? '' : page.$t(errors.messageKey(failure)));
        page.setNote(numbers.at === null ? '' : session.updatedText(numbers.at, page.translate()));
        page.refreshLabel = page.$t(failure === null ? 'strings.action_refresh' : 'strings.action_retry');
      }
    );
  },

  openOrders() {
    if (token === null) return;
    router.replace({ uri: 'pages/orders/orders' });
  },

  /** Two taps: the first asks, the second forgets the token and everything loaded with it. */
  disconnect() {
    if (!this.confirming) {
      this.confirming = true;
      this.disconnectLabel = this.$t('strings.action_disconnect_confirm');
      return;
    }
    this.signOut('');
  },

  signOut(reason) {
    if (api !== null) api.cancel();
    token = null;
    session.store().disconnect(function () {
      if (!alive) return;
      router.replace({ uri: 'pages/connect/connect', params: { reason: reason } });
    });
  },
};
