import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import config from '../entry/src/main/js/MainAbility/common/config.js';
import apiLib from '../entry/src/main/js/MainAbility/common/data/api.js';
import providerLib from '../entry/src/main/js/MainAbility/common/data/provider.js';
import storeLib from '../entry/src/main/js/MainAbility/common/data/store.js';
import errors from '../entry/src/main/js/MainAbility/common/lib/errors.js';
import fetchStub from './stubs/system.fetch.mjs';
import fileStub from './stubs/system.file.mjs';
import storageStub from './stubs/system.storage.mjs';
import { resetWatch, serve, watch } from './stubs/watch.mjs';

const TOKEN = 'crossly_pat_live_a3b1c2d4_k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4';

function provider(extra = {}) {
  return providerLib.createHttpProvider({ fetch: fetchStub, base: config.API_BASE, token: TOKEN, userAgent: config.USER_AGENT, ...extra });
}

function api() {
  return apiLib.createApi(provider(), config);
}

function row(id, status, createdAt, listingId = null) {
  return { id, platform: 'ebay', status, salePrice: 10, detailsPending: false, quantity: 1, createdAt, listingId, sku: 'S-' + id };
}

beforeEach(resetWatch);

// ---------- provider

test('provider: sends a GET with the bearer token over HTTPS', () => {
  serve({ '/orders/counts': { all: 1 } });
  let result = null;
  provider().get(['orders', 'counts'], null, (failure, body) => { result = { failure, body }; });
  assert.deepEqual(result, { failure: null, body: { all: 1 } });
  assert.equal(watch.requests.length, 1);
  assert.equal(watch.requests[0].url, 'https://crossly.net/api/v1/orders/counts');
  assert.equal(watch.requests[0].method, 'GET');
  assert.equal(watch.requests[0].header.Authorization, 'Bearer ' + TOKEN);
  assert.equal(watch.requests[0].header.Accept, 'application/json');
});

test('provider: maps statuses and bad bodies to failures', () => {
  const cases = [
    [401, errors.UNAUTHORIZED],
    [403, errors.FORBIDDEN],
    [404, errors.SERVER],
    [429, errors.SERVER],
    [503, errors.SERVER],
  ];
  for (const [status, expected] of cases) {
    serve({ '/me': status });
    let failure = 'unset';
    provider().get(['me'], null, (f) => { failure = f; });
    assert.equal(failure, expected, String(status));
  }
  // A captive portal answers 200 with HTML.
  watch.respond = () => ({ code: 200, data: '<html>Sign in</html>' });
  let failure = 'unset';
  provider().get(['me'], null, (f) => { failure = f; });
  assert.equal(failure, errors.SERVER);
  // The link is down.
  watch.respond = () => ({ fail: 7 });
  provider().get(['me'], null, (f) => { failure = f; });
  assert.equal(failure, errors.NETWORK);
  // Firmware that reports the HTTP status through fail.
  watch.respond = () => ({ fail: 401 });
  provider().get(['me'], null, (f) => { failure = f; });
  assert.equal(failure, errors.UNAUTHORIZED);
  // A response whose data is already an object.
  watch.respond = () => ({ code: 200, data: { ok: true } });
  let body = null;
  provider().get(['me'], null, (f, b) => { failure = f; body = b; });
  assert.equal(failure, null);
  assert.deepEqual(body, { ok: true });
});

test('provider: never sends the token to a base that is not HTTPS', () => {
  let failure = 'unset';
  provider({ base: 'http://crossly.net/api' }).get(['me'], null, (f) => { failure = f; });
  assert.equal(failure, errors.NETWORK);
  assert.equal(watch.requests.length, 0);
});

test('provider: a request that never answers times out once', () => {
  watch.respond = () => null;
  const timers = [];
  const cleared = [];
  const calls = [];
  provider({
    timeoutMs: 40000,
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: (id) => cleared.push(id),
  }).get(['me'], null, (failure) => calls.push(failure));
  assert.equal(calls.length, 0);
  assert.equal(timers[0].ms, 40000);
  timers[0].fn();
  timers[0].fn();
  assert.deepEqual(calls, [errors.NETWORK]);
});

test('provider: an answer cancels the timeout and a throwing fetch is a network failure', () => {
  serve({ '/me': { userId: 'u' } });
  const cleared = [];
  provider({ timeoutMs: 1000, setTimer: () => 77, clearTimer: (id) => cleared.push(id) }).get(['me'], null, () => {});
  assert.deepEqual(cleared, [77]);
  let failure = 'unset';
  providerLib
    .createHttpProvider({ fetch: { fetch() { throw new Error('boom'); } }, base: config.API_BASE, token: TOKEN })
    .get(['me'], null, (f) => { failure = f; });
  assert.equal(failure, errors.NETWORK);
});

// ---------- api

test('api: today loads the three numbers in order', () => {
  serve({
    '/analytics/summary?days=30': { days: 30, revenue: 1234.56, netSalesCents: 123456 },
    '/orders/counts': { all: 9, needs_fulfillment: 2, label_purchased: 1, late_shipment: 1, shipped: 5 },
    '/inbox/counts': { unread: { conversations: 3, offers: 1, total: 4 } },
  });
  const seen = [];
  let result = null;
  api().today((field, value) => seen.push([field, value]), (r) => { result = r; });
  assert.deepEqual(seen, [['revenue', 1234.56], ['toShip', 4], ['unread', 4]]);
  assert.deepEqual(result, {
    unauthorized: false,
    numbers: { revenue: 1234.56, toShip: 4, unread: 4 },
    failures: { revenue: null, toShip: null, unread: null },
  });
  assert.deepEqual(watch.requests.map((r) => r.url.replace('https://crossly.net/api/v1', '')),
    ['/analytics/summary?days=30', '/orders/counts', '/inbox/counts']);
});

test('api: a missing scope degrades one number, the rest still load', () => {
  serve({
    '/analytics/summary?days=30': 403,
    '/orders/counts': { needs_fulfillment: 2 },
    '/inbox/counts': { fail: 7 },
  });
  let result = null;
  api().today(null, (r) => { result = r; });
  assert.deepEqual(result.numbers, { revenue: null, toShip: 2, unread: null });
  assert.deepEqual(result.failures, { revenue: errors.FORBIDDEN, toShip: null, unread: errors.NETWORK });
  assert.equal(result.unauthorized, false);
});

test('api: a 401 stops at once', () => {
  serve({ '/analytics/summary?days=30': { netSalesCents: 100 }, '/orders/counts': 401, '/inbox/counts': { unread: { total: 1 } } });
  let result = null;
  api().today(null, (r) => { result = r; });
  assert.equal(result.unauthorized, true);
  assert.equal(watch.requests.length, 2);
});

test('api: a 200 without the expected number counts as a server failure', () => {
  serve({ '/analytics/summary?days=30': { hello: 'world' }, '/orders/counts': { needs_fulfillment: 0 }, '/inbox/counts': {} });
  let result = null;
  api().today(null, (r) => { result = r; });
  assert.deepEqual(result.numbers, { revenue: null, toShip: 0, unread: null });
  assert.deepEqual(result.failures, { revenue: errors.SERVER, toShip: null, unread: errors.SERVER });
});

test('api: orders are fetched once per to-ship status and merged', () => {
  const limit = config.ORDERS_PER_STATUS;
  serve({
    ['/orders?status=needs_fulfillment&limit=' + limit]: { data: [row('a', 'needs_fulfillment', '2026-12-28T10:00:00.000Z'), row('b', 'needs_fulfillment', '2026-12-26T10:00:00.000Z')] },
    ['/orders?status=label_purchased&limit=' + limit]: { data: [row('c', 'label_purchased', '2026-12-29T10:00:00.000Z')] },
    ['/orders?status=late_shipment&limit=' + limit]: { data: [row('d', 'late_shipment', '2026-12-20T10:00:00.000Z'), row('a', 'late_shipment', '2026-12-28T10:00:00.000Z')] },
  });
  let result = null;
  api().ordersToShip((failure, orders) => { result = { failure, orders }; });
  assert.equal(result.failure, null);
  assert.deepEqual(result.orders.map((o) => o.id), ['c', 'a', 'b', 'd']);
  assert.equal(watch.requests.length, 3);
});

test('api: an orders failure fails the list with that failure', () => {
  const limit = config.ORDERS_PER_STATUS;
  serve({ ['/orders?status=needs_fulfillment&limit=' + limit]: { data: [] }, ['/orders?status=label_purchased&limit=' + limit]: 403 });
  let result = null;
  api().ordersToShip((failure, orders) => { result = { failure, orders }; });
  assert.deepEqual(result, { failure: errors.FORBIDDEN, orders: null });
  assert.equal(watch.requests.length, 2);
});

test('api: listings load one at a time, skip the ones that fail, stop on 401', () => {
  serve({ '/listings/l1': { title: 'Levi 501', currency: 'USD' }, '/listings/l2': 404, '/listings/l3': { title: 'Nike Dunk', currency: null } });
  const loaded = [];
  let finished = 'unset';
  api().listings(['l1', 'l2', 'l3'], (id, info) => loaded.push([id, info.title]), (failure) => { finished = failure; });
  assert.deepEqual(loaded, [['l1', 'Levi 501'], ['l3', 'Nike Dunk']]);
  assert.equal(finished, null);

  resetWatch();
  serve({ '/listings/l1': 401, '/listings/l2': { title: 'x' } });
  loaded.length = 0;
  api().listings(['l1', 'l2'], (id) => loaded.push(id), (failure) => { finished = failure; });
  assert.deepEqual(loaded, []);
  assert.equal(finished, errors.UNAUTHORIZED);
  assert.equal(watch.requests.length, 1);

  // Without listings:read every title would fail the same way: one request, then stop quietly.
  resetWatch();
  serve({ '/listings/l1': 403, '/listings/l2': 403 });
  api().listings(['l1', 'l2'], (id) => loaded.push(id), (failure) => { finished = failure; });
  assert.equal(finished, null);
  assert.equal(watch.requests.length, 1);
});

test('api: checkToken and cancel', () => {
  serve({ '/me': { userId: 'u', scopes: ['orders:read'] } });
  let failure = 'unset';
  api().checkToken((f) => { failure = f; });
  assert.equal(failure, null);
  serve({ '/me': 401 });
  api().checkToken((f) => { failure = f; });
  assert.equal(failure, errors.UNAUTHORIZED);

  // After cancel nothing is delivered, even when the answer arrives later.
  let pending = null;
  const client = apiLib.createApi({ get: (segments, query, done) => { pending = done; } }, config);
  let delivered = false;
  client.checkToken(() => { delivered = true; });
  client.cancel();
  pending(null, {});
  assert.equal(delivered, false);
});

test('api: only ever reads', () => {
  serve({});
  const client = api();
  client.checkToken(() => {});
  client.today(null, () => {});
  client.ordersToShip(() => {});
  client.listings(['x'], () => {}, () => {});
  assert.ok(watch.requests.length > 0);
  for (const request of watch.requests) assert.equal(request.method, 'GET');
});

// ---------- store

function store() {
  return storeLib.createStore(storageStub, fileStub);
}

test('store: token round trip, and only a Crossly token is ever stored or returned', () => {
  let value = 'unset';
  store().getToken((t) => { value = t; });
  assert.equal(value, null);
  let ok = null;
  store().setToken(TOKEN, (r) => { ok = r; });
  assert.equal(ok, true);
  store().getToken((t) => { value = t; });
  assert.equal(value, TOKEN);
  store().setToken('not a token', (r) => { ok = r; });
  assert.equal(ok, false);
  watch.storage.set('token', 'garbage');
  store().getToken((t) => { value = t; });
  assert.equal(value, null);
});

test('store: the token fits the platform limit of one storage value', () => {
  assert.ok(Buffer.byteLength(TOKEN) < 128);
});

test('store: today numbers and the keypad draft', () => {
  let value = 'unset';
  store().getToday((n) => { value = n; });
  assert.equal(value, null);
  store().setToday({ revenue: 12.5, toShip: 3, unread: null, at: 99 });
  store().getToday((n) => { value = n; });
  assert.deepEqual(value, { revenue: 12.5, toShip: 3, unread: null, at: 99 });

  store().setDraft('a3b1c2d4k9');
  store().getDraft((d) => { value = d; });
  assert.equal(value, 'a3b1c2d4k9');
  store().setDraft('');
  assert.equal(watch.storage.has('draft'), false);
  watch.storage.set('draft', 'NOT VALID');
  store().getDraft((d) => { value = d; });
  assert.equal(value, '');
});

test('store: orders cache round trip and tolerance of a damaged file', () => {
  let value = 'unset';
  store().getOrders((c) => { value = c; });
  assert.equal(value, null);
  const cache = { at: 5, orders: [{ id: 'a', listingId: 'l1' }], listings: { 'l:l1': { title: 'x', currency: null } } };
  let ok = null;
  store().setOrders(cache, (r) => { ok = r; });
  assert.equal(ok, true);
  store().getOrders((c) => { value = c; });
  assert.deepEqual(value, cache);
  watch.files.set('internal://app/orders.json', '{"v":2,"orders":[]}');
  store().getOrders((c) => { value = c; });
  assert.equal(value, null);
  watch.files.set('internal://app/orders.json', 'half a fi');
  store().getOrders((c) => { value = c; });
  assert.equal(value, null);
});

test('store: disconnect forgets the token and everything loaded with it', () => {
  store().setToken(TOKEN);
  store().setToday({ revenue: 1, toShip: 1, unread: 1, at: 1 });
  store().setDraft('a3b1');
  store().setOrders({ at: 1, orders: [], listings: {} });
  let done = false;
  store().disconnect(() => { done = true; });
  assert.equal(done, true);
  assert.equal(watch.storage.size, 0);
  assert.equal(watch.files.size, 0);
  // Disconnecting twice is harmless.
  store().disconnect(() => {});
});

test('store: a storage module that throws or fails does not break the app', () => {
  const broken = storeLib.createStore(
    { get() { throw new Error('x'); }, set(o) { o.fail('nope', 1); }, delete() { throw new Error('x'); } },
    { readText(o) { o.fail('nope', 1); }, writeText() { throw new Error('x'); }, delete(o) { o.fail('nope', 1); } }
  );
  let token = 'unset';
  broken.getToken((t) => { token = t; });
  assert.equal(token, null);
  let ok = null;
  broken.setToken(TOKEN, (r) => { ok = r; });
  assert.equal(ok, false);
  broken.setOrders({ at: 1, orders: [], listings: {} }, (r) => { ok = r; });
  assert.equal(ok, false);
  let cache = 'unset';
  broken.getOrders((c) => { cache = c; });
  assert.equal(cache, null);
  let done = false;
  broken.disconnect(() => { done = true; });
  assert.equal(done, true);
});
