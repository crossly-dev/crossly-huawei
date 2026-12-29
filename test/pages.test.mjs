// The pages themselves, driven through a stand-in for the page runtime (test/harness.mjs) against a fake watch
// (test/stubs). These cover the flows a seller goes through: connect, Today, Orders, Order detail, a dead token.

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import config from '../entry/src/main/js/MainAbility/common/config.js';
import { loadPage, mount, t, unmount } from './harness.mjs';
import { resetWatch, serve, watch } from './stubs/watch.mjs';

const TYPED = 'a3b1c2d4' + 'k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4';
const TOKEN = 'crossly_pat_live_a3b1c2d4_k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4';
const LIMIT = config.ORDERS_PER_STATUS;

const index = await loadPage('index');
const connect = await loadPage('connect');
const keypad = await loadPage('keypad');
const today = await loadPage('today');
const orders = await loadPage('orders');
const detail = await loadPage('detail');

function lastRoute() {
  return watch.routes[watch.routes.length - 1];
}

function type(page, text) {
  for (const ch of text) page.press(page.keys.indexOf(ch));
}

function row(id, status, createdAt, extra = {}) {
  return {
    id, platform: 'poshmark', status, salePrice: 30, detailsPending: false, quantity: 1, createdAt,
    buyerUsername: 'buyer_' + id, sku: 'SKU-' + id, listingId: 'l_' + id, platformOrderId: 'P-' + id, ...extra,
  };
}

const HAPPY = {
  '/me': { userId: 'u1', scopes: ['analytics:read', 'orders:read', 'inbox:read', 'listings:read'] },
  '/analytics/summary?days=30': { days: 30, netSalesCents: 245075, revenue: 2450.75 },
  '/orders/counts': { all: 40, needs_fulfillment: 2, label_purchased: 1, late_shipment: 0, shipped: 37 },
  '/inbox/counts': { unread: { conversations: 4, offers: 1, total: 5 } },
  ['/orders?status=needs_fulfillment&limit=' + LIMIT]: {
    data: [row('a', 'needs_fulfillment', '2026-12-29T10:00:00.000Z'), row('b', 'needs_fulfillment', '2026-12-27T10:00:00.000Z')],
  },
  ['/orders?status=label_purchased&limit=' + LIMIT]: { data: [row('c', 'label_purchased', '2026-12-28T10:00:00.000Z', { listingId: null })] },
  ['/orders?status=late_shipment&limit=' + LIMIT]: { data: [] },
  '/listings/l_a': { title: 'Levi 501 jeans', currency: 'USD' },
  '/listings/l_b': { title: 'Nike Dunk Low', currency: 'USD' },
};

beforeEach(resetWatch);

// ---------- start

test('start: no token goes to Not connected, a token goes to Today', () => {
  mount(index);
  assert.equal(lastRoute().uri, 'pages/connect/connect');
  watch.storage.set('token', TOKEN);
  mount(index);
  assert.equal(lastRoute().uri, 'pages/today/today');
  assert.equal(watch.requests.length, 0);
});

// ---------- connect

test('connect: explains how, and opens the keypad', () => {
  const page = mount(connect);
  assert.equal(page.rejected, false);
  page.enterToken();
  assert.equal(lastRoute().uri, 'pages/keypad/keypad');
  assert.equal(mount(connect, { reason: 'rejected' }).rejected, true);
});

test('keypad: typing 40 characters connects the watch', () => {
  serve(HAPPY);
  const page = mount(keypad);
  assert.equal(page.keys.length, 36);
  assert.equal(watch.keepScreenOn, true);
  assert.equal(page.progress, '0 of 40');
  type(page, TYPED.slice(0, 10));
  assert.equal(page.progress, '10 of 40');
  assert.equal(page.shown, 'a3b1 c2d4 k9');
  assert.equal(page.hint, t('strings.keypad_part_secret'));
  page.submit();
  assert.equal(watch.requests.length, 0, 'an incomplete token is never sent');
  type(page, TYPED.slice(10));
  assert.equal(page.progress, '40 of 40');
  assert.equal(page.hint, t('strings.keypad_ready'));
  type(page, 'zz');
  assert.equal(page.typed, TYPED, 'nothing is added past 40');
  page.submit();
  assert.equal(watch.requests.length, 1);
  assert.equal(watch.requests[0].url, 'https://crossly.net/api/v1/me');
  assert.equal(watch.requests[0].header.Authorization, 'Bearer ' + TOKEN);
  assert.equal(watch.storage.get('token'), TOKEN);
  assert.equal(watch.storage.has('draft'), false);
  assert.equal(lastRoute().uri, 'pages/today/today');
  unmount(page);
  assert.equal(watch.keepScreenOn, false);
  assert.equal(watch.storage.has('draft'), false, 'leaving the page does not write the secret back as a draft');
});

test('keypad: the first 8 characters only take 0-9 and a-f', () => {
  const page = mount(keypad);
  type(page, 'a3');
  page.press(page.keys.indexOf('g'));
  assert.equal(page.typed, 'a3');
  assert.equal(page.hint, t('strings.keypad_bad_id'));
  page.press(page.keys.indexOf('f'));
  assert.equal(page.typed, 'a3f');
  page.press(99);
  assert.equal(page.typed, 'a3f');
});

test('keypad: delete, clear, and a draft that survives leaving the page', () => {
  const first = mount(keypad);
  type(first, 'a3b1c2');
  first.erase();
  assert.equal(first.typed, 'a3b1c');
  unmount(first);
  assert.equal(watch.storage.get('draft'), 'a3b1c');
  const second = mount(keypad);
  assert.equal(second.typed, 'a3b1c');
  assert.equal(second.progress, '5 of 40');
  second.eraseAll();
  assert.equal(second.typed, '');
  assert.equal(watch.storage.has('draft'), false);
  second.erase();
  assert.equal(second.typed, '');
  second.back();
  assert.equal(lastRoute().uri, 'pages/connect/connect');
});

test('keypad: a token Crossly rejects is not saved and stays editable', () => {
  serve({ '/me': 401 });
  const page = mount(keypad);
  type(page, TYPED);
  page.submit();
  assert.equal(page.hint, t('strings.keypad_rejected'));
  assert.equal(watch.storage.has('token'), false);
  assert.equal(page.busy, false);
  assert.equal(page.typed, TYPED);
  assert.equal(watch.routes.length, 0);
});

test('keypad: no network keeps what was typed', () => {
  const page = mount(keypad);
  type(page, TYPED);
  page.submit();
  assert.equal(page.hint, t('strings.keypad_no_network'));
  assert.equal(watch.storage.has('token'), false);
  assert.equal(watch.storage.get('draft'), TYPED);
  serve({ '/me': 500 });
  page.submit();
  assert.equal(page.hint, t('strings.keypad_failed'));
  serve(HAPPY);
  page.submit();
  assert.equal(watch.storage.get('token'), TOKEN);
});

// ---------- today

test('today: loads the three numbers and caches them', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  const page = mount(today);
  assert.equal(page.revenue, '$2,450.75');
  assert.equal(page.toShip, '3');
  assert.equal(page.unread, '5');
  assert.equal(page.hasError, false);
  assert.equal(page.note, 'Updated just now');
  assert.equal(page.busy, false);
  assert.equal(watch.requests.length, 3);
  assert.ok(watch.storage.get('today').includes('245075') || watch.storage.get('today').includes('2450.75'));
  for (const request of watch.requests) assert.equal(request.header.Authorization, 'Bearer ' + TOKEN);
});

test('today: fresh cached numbers show without a request', () => {
  watch.storage.set('token', TOKEN);
  watch.storage.set('today', JSON.stringify({ r: 10, s: 1, u: 2, t: Date.now() - 5000 }));
  const page = mount(today);
  assert.equal(page.revenue, '$10.00');
  assert.equal(page.toShip, '1');
  assert.equal(page.unread, '2');
  assert.equal(watch.requests.length, 0);
  // Refresh asks again.
  serve(HAPPY);
  page.refresh();
  assert.equal(watch.requests.length, 3);
  assert.equal(page.revenue, '$2,450.75');
});

test('today: offline shows the last-known numbers with a message', () => {
  watch.storage.set('token', TOKEN);
  watch.storage.set('today', JSON.stringify({ r: 10, s: 1, u: 2, t: Date.now() - 3600000 }));
  const page = mount(today);
  assert.equal(page.revenue, '$10.00');
  assert.equal(page.toShip, '1');
  assert.equal(page.unread, '2');
  assert.equal(page.error, t('strings.error_network'));
  assert.equal(page.note, 'Updated 1 hr ago');
  assert.equal(page.refreshLabel, t('strings.action_retry'));
  assert.equal(watch.storage.has('token'), true);
});

test('today: offline with nothing cached shows "--" and Try again', () => {
  watch.storage.set('token', TOKEN);
  const page = mount(today);
  assert.equal(page.revenue, '--');
  assert.equal(page.toShip, '--');
  assert.equal(page.unread, '--');
  assert.equal(page.hasError, true);
  assert.equal(page.hasNote, false);
  assert.equal(watch.storage.has('today'), false);
});

test('today: a missing scope shows "--" for that number only', () => {
  watch.storage.set('token', TOKEN);
  watch.storage.set('today', JSON.stringify({ r: 10, s: 1, u: 2, t: Date.now() - 3600000 }));
  serve({ ...HAPPY, '/inbox/counts': 403 });
  const page = mount(today);
  assert.equal(page.revenue, '$2,450.75');
  assert.equal(page.toShip, '3');
  assert.equal(page.unread, '--');
  assert.equal(page.hasError, false);
});

test('today: a token with no scope at all says so', () => {
  watch.storage.set('token', TOKEN);
  serve({ '/analytics/summary?days=30': 403, '/orders/counts': 403, '/inbox/counts': 403 });
  const page = mount(today);
  assert.equal(page.error, t('strings.error_forbidden'));
  assert.equal(watch.storage.has('token'), true);
});

test('today: a 401 forgets the token and returns to Not connected', () => {
  watch.storage.set('token', TOKEN);
  watch.storage.set('today', JSON.stringify({ r: 10, s: 1, u: 2, t: 1 }));
  watch.files.set('internal://app/orders.json', '{"v":1,"at":1,"orders":[],"listings":{}}');
  serve({ ...HAPPY, '/analytics/summary?days=30': 401 });
  mount(today);
  assert.equal(watch.storage.size, 0);
  assert.equal(watch.files.size, 0);
  assert.deepEqual(lastRoute(), { uri: 'pages/connect/connect', params: { reason: 'rejected' } });
});

test('today: without a token it goes to Not connected', () => {
  mount(today);
  assert.equal(lastRoute().uri, 'pages/connect/connect');
  assert.equal(watch.requests.length, 0);
});

test('today: disconnect needs two taps', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  const page = mount(today);
  page.disconnect();
  assert.equal(page.disconnectLabel, t('strings.action_disconnect_confirm'));
  assert.equal(watch.storage.has('token'), true);
  page.disconnect();
  assert.equal(watch.storage.size, 0);
  assert.deepEqual(lastRoute(), { uri: 'pages/connect/connect', params: { reason: '' } });
});

test('today: opens Orders', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  mount(today).openOrders();
  assert.equal(lastRoute().uri, 'pages/orders/orders');
});

test('today: answers that arrive after the page is gone are ignored', () => {
  watch.storage.set('token', TOKEN);
  const pending = [];
  watch.respond = (request) => { pending.push(request); return null; };
  const page = mount(today);
  assert.equal(pending.length, 1);
  unmount(page);
  pending[0].success({ code: 401, data: '{}' });
  assert.equal(watch.storage.has('token'), true);
  assert.equal(watch.routes.length, 0);
});

// ---------- orders

test('orders: lists the newest orders to ship, then fills in titles', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  const page = mount(orders);
  assert.deepEqual(page.rows.map((r) => r.id), ['a', 'c', 'b']);
  assert.deepEqual(page.rows[0], { id: 'a', title: 'Levi 501 jeans', meta: '$30.00, Poshmark', buyer: 'buyer_a' });
  assert.equal(page.rows[1].title, 'SKU-c', 'an order without a listing shows its SKU');
  assert.equal(page.rows[2].title, 'Nike Dunk Low');
  assert.equal(page.isEmpty, false);
  assert.equal(page.hasError, false);
  assert.equal(page.busy, false);
  assert.equal(watch.requests.length, 5);
  const cache = JSON.parse(watch.files.get('internal://app/orders.json'));
  assert.equal(cache.orders.length, 3);
  assert.equal(cache.listings['l:l_a'].title, 'Levi 501 jeans');
});

test('orders: a fresh cache shows without a request, and titles are not fetched twice', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  unmount(mount(orders));
  const before = watch.requests.length;
  const page = mount(orders);
  assert.equal(watch.requests.length, before);
  assert.equal(page.rows.length, 3);
  assert.equal(page.rows[0].title, 'Levi 501 jeans');
  page.refresh();
  assert.equal(watch.requests.length, before + 3, 'a refresh reloads the lists but not the known titles');
});

test('orders: empty list', () => {
  watch.storage.set('token', TOKEN);
  serve({
    ['/orders?status=needs_fulfillment&limit=' + LIMIT]: { data: [] },
    ['/orders?status=label_purchased&limit=' + LIMIT]: { data: [] },
    ['/orders?status=late_shipment&limit=' + LIMIT]: { data: [] },
  });
  const page = mount(orders);
  assert.equal(page.isEmpty, true);
  assert.equal(page.rows.length, 0);
  assert.equal(page.hasError, false);
});

test('orders: a failure shows a message and keeps the last-known list', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  unmount(mount(orders));
  const cache = JSON.parse(watch.files.get('internal://app/orders.json'));
  cache.at = Date.now() - 3600000;
  watch.files.set('internal://app/orders.json', JSON.stringify(cache));
  watch.respond = () => ({ fail: 7 });
  const page = mount(orders);
  assert.equal(page.rows.length, 3);
  assert.equal(page.error, t('strings.error_network'));
  assert.equal(page.refreshLabel, t('strings.action_retry'));
  assert.equal(page.isEmpty, false);
  assert.equal(page.busy, false);

  // And with nothing cached: just the message.
  resetWatch();
  watch.storage.set('token', TOKEN);
  serve({ ['/orders?status=needs_fulfillment&limit=' + LIMIT]: 403 });
  const bare = mount(orders);
  assert.equal(bare.rows.length, 0);
  assert.equal(bare.isEmpty, false);
  assert.equal(bare.error, t('strings.error_forbidden'));
});

test('orders: without listings:read the list still shows, with SKUs', () => {
  watch.storage.set('token', TOKEN);
  serve({ ...HAPPY, '/listings/l_a': 403, '/listings/l_b': 403 });
  const page = mount(orders);
  assert.deepEqual(page.rows.map((r) => r.title), ['SKU-a', 'SKU-c', 'SKU-b']);
  assert.equal(page.hasError, false);
  assert.equal(page.busy, false);
  assert.equal(watch.requests.length, 4, 'one refused title request, not one per order');
});

test('orders: a 401 forgets the token', () => {
  watch.storage.set('token', TOKEN);
  serve({ ['/orders?status=needs_fulfillment&limit=' + LIMIT]: 401 });
  mount(orders);
  assert.equal(watch.storage.has('token'), false);
  assert.deepEqual(lastRoute(), { uri: 'pages/connect/connect', params: { reason: 'rejected' } });
});

test('orders: opening an order passes its facts to the detail page, which makes no request', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  const list = mount(orders);
  list.openOrder(0);
  const route = lastRoute();
  assert.equal(route.uri, 'pages/detail/detail');
  assert.equal(route.params.orderTitle, 'Levi 501 jeans');
  assert.equal(route.params.price, '$30.00');
  assert.equal(route.params.marketplace, 'Poshmark');
  assert.equal(route.params.buyer, 'buyer_a');
  assert.equal(route.params.status, 'Needs to ship');
  assert.equal(route.params.reference, 'P-a');
  for (const value of Object.values(route.params)) assert.equal(typeof value, 'string');
  list.openOrder(99);
  assert.equal(watch.routes.length, 1);

  const before = watch.requests.length;
  const page = mount(detail, route.params);
  assert.equal(page.found, true);
  assert.equal(page.missing, false);
  assert.equal(page.hasBuyer, true);
  assert.equal(page.hasShipTo, false);
  assert.equal(page.hasQuantity, false);
  assert.equal(page.hasReference, true);
  assert.equal(watch.requests.length, before);
  page.back();
  assert.equal(lastRoute().uri, 'pages/orders/orders');
});

test('orders: back returns to Today', () => {
  watch.storage.set('token', TOKEN);
  serve(HAPPY);
  mount(orders).back();
  assert.equal(lastRoute().uri, 'pages/today/today');
});

test('detail: opened without an order says so', () => {
  const page = mount(detail);
  assert.equal(page.missing, true);
  assert.equal(page.found, false);
  assert.equal(page.hasBuyer, false);
});

// ---------- the token never leaks

test('the token is never logged, routed, cached or shown', () => {
  const logged = [];
  const original = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };
  for (const name of Object.keys(original)) console[name] = (...args) => logged.push(args.map(String).join(' '));
  let state = '';
  try {
    serve(HAPPY);
    const pad = mount(keypad);
    type(pad, TYPED);
    pad.submit();
    unmount(pad);
    const home = mount(today);
    const list = mount(orders);
    list.openOrder(0);
    const shown = mount(detail, lastRoute().params);
    state = JSON.stringify([home, list, shown, watch.routes, [...watch.files.entries()], watch.storage.get('today')]);
  } finally {
    Object.assign(console, original);
  }
  const secret = TYPED.slice(8);
  assert.equal(logged.join('\n').includes(secret), false);
  assert.equal(state.includes(secret), false);
  assert.deepEqual([...watch.storage.keys()].sort(), ['today', 'token']);
});
