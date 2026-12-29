// What the watch keeps between launches: the token, the last-known Today numbers, the last-known orders and a
// half-typed token. All of it lives in the app's private storage and goes away when the app is uninstalled.
//
//   @system.storage  key 'token'   the Personal Access Token (58 characters; the platform limit is 127 per value)
//                    key 'today'   the Today numbers as short JSON
//                    key 'draft'   the characters typed so far on the keypad, so a screen timeout loses nothing
//   @system.file     internal://app/orders.json   the orders list and the listing titles already fetched
//
// The token is never written to a log. There is no keystore API for lite wearable JavaScript apps, so the token
// is stored as the platform stores any app value: private to the app, not encrypted by us.

import read from '../lib/read.js';
import todayLib from '../lib/today.js';
import tokenLib from '../lib/token.js';

const KEY_TOKEN = 'token';
const KEY_TODAY = 'today';
const KEY_DRAFT = 'draft';
const ORDERS_URI = 'internal://app/orders.json';
const MAX_VALUE = 120;

/**
 * storage  the @system.storage module
 * file     the @system.file module
 */
function createStore(storage, file) {
  function getValue(key, done) {
    let finished = false;
    function finish(value) {
      if (finished) return;
      finished = true;
      done(typeof value === 'string' ? value : '');
    }
    try {
      storage.get({
        key: key,
        default: '',
        success: function (value) {
          finish(value);
        },
        fail: function () {
          finish('');
        },
      });
    } catch (e) {
      finish('');
    }
  }

  function setValue(key, value, done) {
    let finished = false;
    function finish(ok) {
      if (finished) return;
      finished = true;
      if (done) done(ok);
    }
    if (typeof value !== 'string' || value.length > MAX_VALUE) {
      finish(false);
      return;
    }
    try {
      storage.set({
        key: key,
        value: value,
        success: function () {
          finish(true);
        },
        fail: function () {
          finish(false);
        },
      });
    } catch (e) {
      finish(false);
    }
  }

  function deleteValue(key, done) {
    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      if (done) done();
    }
    try {
      storage.delete({ key: key, success: finish, fail: finish });
    } catch (e) {
      finish();
    }
  }

  /** done(token): the stored token, or null when there is none or it is not a Crossly token. */
  function getToken(done) {
    getValue(KEY_TOKEN, function (value) {
      done(tokenLib.isValid(value) ? value : null);
    });
  }

  /** done(ok) */
  function setToken(token, done) {
    if (!tokenLib.isValid(token)) {
      if (done) done(false);
      return;
    }
    setValue(KEY_TOKEN, token, done);
  }

  /** Forget the token and everything loaded with it: nothing of one account may show under another. */
  function disconnect(done) {
    deleteValue(KEY_TOKEN, function () {
      deleteValue(KEY_TODAY, function () {
        deleteValue(KEY_DRAFT, function () {
          clearOrders(done);
        });
      });
    });
  }

  function getToday(done) {
    getValue(KEY_TODAY, function (value) {
      done(todayLib.decode(value));
    });
  }

  function setToday(numbers, done) {
    const text = todayLib.encode(numbers);
    if (text === '') {
      if (done) done(false);
      return;
    }
    setValue(KEY_TODAY, text, done);
  }

  function getDraft(done) {
    getValue(KEY_DRAFT, function (value) {
      done(tokenLib.checkTyped(value).problem === null ? value : '');
    });
  }

  function setDraft(typed, done) {
    if (typed === '') deleteValue(KEY_DRAFT, done);
    else setValue(KEY_DRAFT, typed, done);
  }

  /** done(cache): { at, orders, listings } or null. */
  function getOrders(done) {
    let finished = false;
    function finish(value) {
      if (finished) return;
      finished = true;
      done(value);
    }
    try {
      file.readText({
        uri: ORDERS_URI,
        success: function (data) {
          const parsed = read.parseObject(data ? data.text : null);
          if (parsed === null || read.num(parsed, 'v') !== 1) {
            finish(null);
            return;
          }
          const listings = read.obj(parsed, 'listings');
          const rows = read.arr(parsed, 'orders');
          const orders = [];
          for (let i = 0; i < rows.length; i += 1) {
            if (read.str(rows[i], 'id') !== null) orders.push(rows[i]);
          }
          finish({
            at: read.num(parsed, 'at'),
            orders: orders,
            listings: listings === null ? {} : listings,
          });
        },
        fail: function () {
          finish(null);
        },
      });
    } catch (e) {
      finish(null);
    }
  }

  function setOrders(cache, done) {
    let finished = false;
    function finish(ok) {
      if (finished) return;
      finished = true;
      if (done) done(ok);
    }
    try {
      file.writeText({
        uri: ORDERS_URI,
        text: JSON.stringify({ v: 1, at: cache.at, orders: cache.orders, listings: cache.listings }),
        success: function () {
          finish(true);
        },
        fail: function () {
          finish(false);
        },
      });
    } catch (e) {
      finish(false);
    }
  }

  function clearOrders(done) {
    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      if (done) done();
    }
    try {
      file.delete({ uri: ORDERS_URI, success: finish, fail: finish });
    } catch (e) {
      finish();
    }
  }

  return {
    getToken: getToken,
    setToken: setToken,
    disconnect: disconnect,
    getToday: getToday,
    setToday: setToday,
    getDraft: getDraft,
    setDraft: setDraft,
    getOrders: getOrders,
    setOrders: setOrders,
    clearOrders: clearOrders,
  };
}

export default { createStore };
