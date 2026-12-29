// The one place that touches the platform modules. Pages get their store and API client here, so the rest of
// common/ stays plain JavaScript that runs in the unit tests unchanged.

import fetch from '@system.fetch';
import file from '@system.file';
import storage from '@system.storage';
import config from '../config.js';
import time from '../lib/time.js';
import apiLib from './api.js';
import providerLib from './provider.js';
import storeLib from './store.js';

function store() {
  return storeLib.createStore(storage, file);
}

/** An API client for this token. The token goes into the request header and nowhere else. */
function api(token) {
  const provider = providerLib.createHttpProvider({
    fetch: fetch,
    base: config.API_BASE,
    token: token,
    userAgent: config.USER_AGENT,
    timeoutMs: config.REQUEST_TIMEOUT_MS,
    setTimer: function (callback, ms) {
      return setTimeout(callback, ms);
    },
    clearTimer: function (id) {
      clearTimeout(id);
    },
  });
  return apiLib.createApi(provider, config);
}

function now() {
  return new Date().getTime();
}

/** The watch's offset from UTC in minutes, east positive. 0 when the engine cannot tell. */
function utcOffsetMinutes() {
  let offset = 0;
  try {
    offset = -new Date().getTimezoneOffset();
  } catch (e) {
    offset = 0;
  }
  return typeof offset === 'number' && isFinite(offset) ? offset : 0;
}

function isStale(at) {
  return typeof at !== 'number' || now() - at > config.STALE_AFTER_MS || now() < at;
}

/** "Updated 5 min ago" for a load time, with the words taken from the string resources through `t`. */
function updatedText(at, t) {
  if (typeof at !== 'number') return '';
  const words = {
    now: t('strings.time_now'),
    minute: t('strings.time_minute'),
    minutes: t('strings.time_minutes'),
    hour: t('strings.time_hour'),
    hours: t('strings.time_hours'),
    day: t('strings.time_day'),
    days: t('strings.time_days'),
  };
  return t('strings.updated', [time.relative(at, now(), words)]);
}

export default { store, api, now, utcOffsetMinutes, isStale, updatedText, config };
