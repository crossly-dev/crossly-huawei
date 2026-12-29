// The read-only Crossly client of the watch. GET only: this app writes nothing.
//
//   GET /v1/me                          any valid token      checks a token that was just typed
//   GET /v1/analytics/summary?days=30   analytics:read       revenue of the last 30 days
//   GET /v1/orders/counts               orders:read          how many orders wait to ship
//   GET /v1/inbox/counts                inbox:read           unread messages
//   GET /v1/orders?status=&limit=       orders:read          the newest orders waiting to ship, one call per status
//   GET /v1/listings/:id                listings:read        an order's item title
//
// Requests run one after another, never in parallel: a lite wearable has one slow link and little memory.
// Everything is callback based because the engine has no Promise.

import errors from '../lib/errors.js';
import model from '../lib/model.js';
import ordersLib from '../lib/orders.js';

/**
 * provider  see data/provider.js
 * config    common/config.js
 */
function createApi(provider, config) {
  let cancelled = false;

  /** Stop delivering results. Call it when the page goes away. */
  function cancel() {
    cancelled = true;
  }

  function get(segments, query, done) {
    provider.get(segments, query, function (failure, body) {
      if (cancelled) return;
      done(failure, body);
    });
  }

  /** done(failure): null when Crossly accepts the token. */
  function checkToken(done) {
    get(['me'], null, function (failure) {
      done(failure);
    });
  }

  /**
   * The three Today numbers.
   *   onNumber(field, value)  after each request that loaded, so the screen fills in as answers arrive
   *   done(result)            { unauthorized, numbers: {revenue, toShip, unread}, failures: {...} }
   * A 401 stops at once: the token is dead and the remaining requests would only repeat that.
   */
  function today(onNumber, done) {
    const numbers = { revenue: null, toShip: null, unread: null };
    const failures = { revenue: null, toShip: null, unread: null };
    const steps = [
      {
        field: 'revenue',
        segments: ['analytics', 'summary'],
        query: [['days', String(config.REVENUE_DAYS)]],
        pick: function (body) {
          return model.revenue(body);
        },
      },
      {
        field: 'toShip',
        segments: ['orders', 'counts'],
        query: null,
        pick: function (body) {
          return model.toShipCount(body, config.TO_SHIP_STATUSES);
        },
      },
      {
        field: 'unread',
        segments: ['inbox', 'counts'],
        query: null,
        pick: function (body) {
          return model.unreadCount(body);
        },
      },
    ];

    function run(index) {
      if (index >= steps.length) {
        done({ unauthorized: false, numbers: numbers, failures: failures });
        return;
      }
      const step = steps[index];
      get(step.segments, step.query, function (failure, body) {
        if (failure === errors.UNAUTHORIZED) {
          done({ unauthorized: true, numbers: numbers, failures: failures });
          return;
        }
        if (failure !== null) {
          failures[step.field] = failure;
        } else {
          const value = step.pick(body);
          if (value === null) failures[step.field] = errors.SERVER;
          else {
            numbers[step.field] = value;
            if (onNumber) onNumber(step.field, value);
          }
        }
        run(index + 1);
      });
    }

    run(0);
  }

  /**
   * The newest orders waiting to ship. The list filter takes one status, so one request per status.
   * done(failure, orders)
   */
  function ordersToShip(done) {
    const lists = [];

    function run(index) {
      if (index >= config.TO_SHIP_STATUSES.length) {
        done(null, ordersLib.merge(lists, config.MAX_ORDERS));
        return;
      }
      const query = [
        ['status', config.TO_SHIP_STATUSES[index]],
        ['limit', String(config.ORDERS_PER_STATUS)],
      ];
      get(['orders'], query, function (failure, body) {
        if (failure !== null) {
          done(failure, null);
          return;
        }
        lists.push(model.orders(body));
        run(index + 1);
      });
    }

    run(0);
  }

  /**
   * Titles for listing ids, one request at a time. Best effort: a listing that fails (deleted, or a token
   * without listings:read) is skipped and asked again on a later visit. A 401 or a dead network stops the run.
   *   onListing(id, info)  after each one that loaded
   *   done(failure)        errors.UNAUTHORIZED when the token died, else null
   */
  function listings(ids, onListing, done) {
    function run(index) {
      if (index >= ids.length) {
        done(null);
        return;
      }
      get(['listings', ids[index]], null, function (failure, body) {
        if (failure === errors.UNAUTHORIZED) {
          done(errors.UNAUTHORIZED);
          return;
        }
        if (failure === errors.NETWORK || failure === errors.FORBIDDEN) {
          // No link, or no listings:read scope: the remaining requests would fail the same way.
          done(null);
          return;
        }
        if (failure === null) onListing(ids[index], model.listing(body));
        run(index + 1);
      });
    }

    run(0);
  }

  return { cancel: cancel, checkToken: checkToken, today: today, ordersToShip: ordersToShip, listings: listings };
}

export default { createApi };
