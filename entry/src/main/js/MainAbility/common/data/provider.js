// Data providers: how the watch reaches the Crossly API.
//
// A provider is any object with one method:
//
//   get(segments, query, done)
//     segments  path below /v1 as a list, for example ['orders', 'counts']
//     query     list of [name, value] pairs, or null
//     done      function (failure, body): failure is one of lib/errors.js (or null), body is the parsed JSON
//               object (or null). Called exactly once.
//
// Screens only ever talk to a provider through data/api.js, so a second transport can be added without
// touching them.
//
//   createHttpProvider   BUILT. The watch calls https://crossly.net/api itself with @system.fetch.
//   A phone relay over Huawei Wear Engine is SPECIFIED, NOT BUILT: see docs/PHONE-COMPANION.md.

import errors from '../lib/errors.js';
import read from '../lib/read.js';
import url from '../lib/url.js';

/**
 * options:
 *   fetch       the @system.fetch module
 *   base        'https://crossly.net/api'
 *   token       the bearer token. Never logged.
 *   userAgent   optional
 *   timeoutMs   optional watchdog; needs setTimer and clearTimer (setTimeout and clearTimeout)
 */
function createHttpProvider(options) {
  const fetchModule = options.fetch;
  const headers = { Authorization: 'Bearer ' + options.token, Accept: 'application/json' };
  if (options.userAgent) headers['User-Agent'] = options.userAgent;

  function get(segments, query, done) {
    let finished = false;
    let timer = null;

    function finish(failure, body) {
      if (finished) return;
      finished = true;
      if (timer !== null && options.clearTimer) options.clearTimer(timer);
      done(failure, body);
    }

    if (options.base.indexOf('https://') !== 0) {
      finish(errors.NETWORK, null);
      return;
    }

    if (options.timeoutMs && options.setTimer) {
      timer = options.setTimer(function () {
        timer = null;
        finish(errors.NETWORK, null);
      }, options.timeoutMs);
    }

    try {
      fetchModule.fetch({
        url: url.build(options.base, segments, query),
        method: 'GET',
        header: headers,
        responseType: 'text',
        success: function (response) {
          const status = response ? Number(response.code) : NaN;
          const failure = errors.fromStatus(status);
          if (failure !== null) {
            finish(failure, null);
            return;
          }
          const body = read.parseObject(response.data);
          // Not JSON: a proxy or captive portal page answered instead of Crossly.
          if (body === null) finish(errors.SERVER, null);
          else finish(null, body);
        },
        fail: function (data, code) {
          // Some firmware reports an HTTP error status here instead of in success.
          const status = Number(code);
          if (status === 401) finish(errors.UNAUTHORIZED, null);
          else if (status === 403) finish(errors.FORBIDDEN, null);
          else if (status >= 400 && status < 600) finish(errors.SERVER, null);
          else finish(errors.NETWORK, null);
        },
      });
    } catch (e) {
      finish(errors.NETWORK, null);
    }
  }

  return { get: get };
}

export default { createHttpProvider };
