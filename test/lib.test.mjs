import assert from 'node:assert/strict';
import { test } from 'node:test';

import errors from '../entry/src/main/js/MainAbility/common/lib/errors.js';
import format from '../entry/src/main/js/MainAbility/common/lib/format.js';
import model from '../entry/src/main/js/MainAbility/common/lib/model.js';
import ordersLib from '../entry/src/main/js/MainAbility/common/lib/orders.js';
import read from '../entry/src/main/js/MainAbility/common/lib/read.js';
import time from '../entry/src/main/js/MainAbility/common/lib/time.js';
import todayLib from '../entry/src/main/js/MainAbility/common/lib/today.js';
import tokenLib from '../entry/src/main/js/MainAbility/common/lib/token.js';
import url from '../entry/src/main/js/MainAbility/common/lib/url.js';
import { t } from './harness.mjs';

const STATUSES = ['needs_fulfillment', 'label_purchased', 'late_shipment'];
const WORDS = {
  now: 'just now',
  minute: '{0} min ago',
  minutes: '{0} min ago',
  hour: '{0} hr ago',
  hours: '{0} hr ago',
  day: '{0} day ago',
  days: '{0} days ago',
};

// ---------- read

test('read: lenient field readers', () => {
  const source = { a: ' hi ', b: '', c: 12.7, d: '3.5', e: true, f: { x: 1 }, g: [1, 2], h: null, i: NaN, j: -2.5 };
  assert.equal(read.str(source, 'a'), 'hi');
  assert.equal(read.str(source, 'b'), null);
  assert.equal(read.str(source, 'c'), null);
  assert.equal(read.str(source, 'missing'), null);
  assert.equal(read.num(source, 'c'), 12.7);
  assert.equal(read.num(source, 'd'), 3.5);
  assert.equal(read.num(source, 'a'), null);
  assert.equal(read.num(source, 'i'), null);
  assert.equal(read.num(source, 'e'), null);
  assert.equal(read.int(source, 'c'), 12);
  assert.equal(read.int(source, 'j'), -2);
  assert.equal(read.bool(source, 'e'), true);
  assert.equal(read.bool(source, 'c'), null);
  assert.deepEqual(read.obj(source, 'f'), { x: 1 });
  assert.equal(read.obj(source, 'g'), null);
  assert.equal(read.obj(source, 'h'), null);
  assert.deepEqual(read.arr(source, 'g'), [1, 2]);
  assert.deepEqual(read.arr(source, 'f'), []);
  assert.equal(read.str(null, 'a'), null);
  assert.equal(read.num(undefined, 'a'), null);
  assert.deepEqual(read.arr('text', 'a'), []);
});

test('read: parseObject accepts only JSON objects', () => {
  assert.deepEqual(read.parseObject('{"a":1}'), { a: 1 });
  assert.deepEqual(read.parseObject({ a: 1 }), { a: 1 });
  assert.equal(read.parseObject('<html>Sign in to Wi-Fi</html>'), null);
  assert.equal(read.parseObject('[1,2]'), null);
  assert.equal(read.parseObject('12'), null);
  assert.equal(read.parseObject(''), null);
  assert.equal(read.parseObject(null), null);
  assert.equal(read.parseObject(undefined), null);
});

// ---------- time

test('time: parseIso agrees with Date for the forms the API sends', () => {
  for (const text of [
    '2026-12-28T17:00:00.000Z',
    '2026-12-28T17:00:00Z',
    '1970-01-01T00:00:00.000Z',
    '2024-02-29T23:59:59.999Z',
    '2000-03-01T00:00:00.5Z',
    '2026-07-04T09:30:15+02:00',
    '2026-07-04T09:30:15-0700',
    '2026-01-01T00:00:00.123456Z',
  ]) {
    assert.equal(time.parseIso(text), Date.parse(text.replace('-0700', '-07:00')), text);
  }
});

test('time: parseIso refuses what is not an instant', () => {
  for (const text of [null, undefined, 42, '', 'yesterday', '2026-12-28', '2026-12-28T17:00:00', '2026-13-01T00:00:00Z',
    '2026-12-28T25:00:00Z', '2026-12-28T17:00:00Zjunk', '2026/12/28T17:00:00Z', '2026-12-28T17:00:00.Z']) {
    assert.equal(time.parseIso(text), null, String(text));
  }
});

test('time: civil date conversion round trips', () => {
  for (const [y, m, d] of [[1970, 1, 1], [2000, 2, 29], [2024, 12, 31], [2026, 12, 29], [2100, 3, 1]]) {
    const days = time.daysFromCivil(y, m, d);
    assert.equal(days, Date.UTC(y, m - 1, d) / 86400000);
    assert.deepEqual(time.civilFromDays(days), { year: y, month: m, day: d });
  }
});

test('time: relative', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');
  assert.equal(time.relative(now - 5000, now, WORDS), 'just now');
  assert.equal(time.relative(now + 5000, now, WORDS), 'just now');
  assert.equal(time.relative(now - 60000, now, WORDS), '1 min ago');
  assert.equal(time.relative(now - 59 * 60000, now, WORDS), '59 min ago');
  assert.equal(time.relative(now - 3 * 3600000, now, WORDS), '3 hr ago');
  assert.equal(time.relative(now - 24 * 3600000, now, WORDS), '1 day ago');
  assert.equal(time.relative(now - 9 * 24 * 3600000, now, WORDS), '9 days ago');
  assert.equal(time.relative(null, now, WORDS), null);
});

test('time: shortDateTime in the watch zone', () => {
  const at = Date.parse('2026-12-28T17:05:00Z');
  assert.equal(time.shortDateTime(at, 0), 'Dec 28, 5:05 PM');
  assert.equal(time.shortDateTime(at, -300), 'Dec 28, 12:05 PM');
  assert.equal(time.shortDateTime(at, 480), 'Dec 29, 1:05 AM');
  assert.equal(time.shortDateTime(Date.parse('2026-01-01T00:00:00Z'), -60), 'Dec 31, 11:00 PM');
  assert.equal(time.shortDateTime(Date.parse('2026-03-09T12:30:00Z'), 0), 'Mar 9, 12:30 PM');
  assert.equal(time.shortDateTime(null, 0), null);
});

// ---------- format

test('format: money', () => {
  assert.equal(format.money(1234.5), '$1,234.50');
  assert.equal(format.money(0), '$0.00');
  assert.equal(format.money(0.005), '$0.01');
  assert.equal(format.money(999999.999), '$1,000,000.00');
  assert.equal(format.money(-12.3), '-$12.30');
  assert.equal(format.money(-0.001), '$0.00');
  assert.equal(format.money(19.99, 'USD'), '$19.99');
  assert.equal(format.money(19.99, 'usd'), '$19.99');
  assert.equal(format.money(19.99, 'CAD'), 'CA$19.99');
  assert.equal(format.money(19.99, 'EUR'), 'EUR 19.99');
  assert.equal(format.money(1500, 'JPY'), 'JPY 1,500');
  assert.equal(format.money(12, 'SEK'), 'SEK 12.00');
  assert.equal(format.money(12, 'dollars'), '$12.00');
  assert.equal(format.money(12, '12$'), '$12.00');
  assert.equal(format.money(12, null), '$12.00');
  assert.equal(format.money(NaN), null);
  assert.equal(format.money('12'), null);
});

test('format: counts, marketplace names, status', () => {
  assert.equal(format.count(0), '0');
  assert.equal(format.count(12345), '12,345');
  assert.equal(format.count(null), null);
  assert.equal(format.platformName('ebay'), 'eBay');
  assert.equal(format.platformName('tiktok_shop'), 'TikTok Shop');
  assert.equal(format.platformName('brand_new_market'), 'Brand new market');
  assert.equal(format.platformName('toString'), 'ToString');
  assert.equal(format.platformName(''), '');
  assert.equal(format.platformName(null), '');
  assert.equal(format.statusKey('late_shipment'), 'strings.status_late_shipment');
  assert.equal(format.statusKey('shipped'), null);
  assert.equal(format.sentence('awaiting_pickup'), 'Awaiting pickup');
  assert.equal(format.clip('abcdef', 5), 'ab...');
  assert.equal(format.clip('abc', 5), 'abc');
  assert.equal(format.clip(null, 5), '');
});

// ---------- token

const TYPED = 'a3b1c2d4' + 'k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4';
const TOKEN = 'crossly_pat_live_a3b1c2d4_k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4';

test('token: typed characters become a token', () => {
  assert.equal(TYPED.length, 40);
  assert.equal(tokenLib.fromTyped(TYPED, 'live'), TOKEN);
  assert.equal(tokenLib.fromTyped(TYPED, 'test'), TOKEN.replace('_live_', '_test_'));
  assert.equal(tokenLib.fromTyped(TYPED), TOKEN);
  assert.equal(tokenLib.fromTyped(TYPED.slice(0, 39), 'live'), null);
  assert.equal(tokenLib.fromTyped(TYPED + '0', 'live'), null);
  assert.equal(tokenLib.fromTyped('g' + TYPED.slice(1), 'live'), null);
  assert.equal(tokenLib.fromTyped(TYPED.toUpperCase(), 'live'), null);
});

test('token: checkTyped reports progress and problems', () => {
  assert.deepEqual(tokenLib.checkTyped(''), { complete: false, problem: null });
  assert.deepEqual(tokenLib.checkTyped('a3b1'), { complete: false, problem: null });
  assert.deepEqual(tokenLib.checkTyped('a3g'), { complete: false, problem: 'id' });
  assert.deepEqual(tokenLib.checkTyped('a3b1c2d4z'), { complete: false, problem: null });
  assert.deepEqual(tokenLib.checkTyped(TYPED), { complete: true, problem: null });
  assert.deepEqual(tokenLib.checkTyped('A3'), { complete: false, problem: 'chars' });
  assert.deepEqual(tokenLib.checkTyped('a3_b'), { complete: false, problem: 'chars' });
  assert.deepEqual(tokenLib.checkTyped(null), { complete: false, problem: 'chars' });
});

test('token: parse, validity and what may be shown', () => {
  assert.deepEqual(tokenLib.parse(TOKEN), { env: 'live', id: 'a3b1c2d4', secret: TYPED.slice(8) });
  assert.equal(tokenLib.isValid(TOKEN), true);
  assert.equal(tokenLib.isValid(TOKEN.replace('_live_', '_test_')), true);
  for (const bad of ['', null, 'crossly_pat_', 'crossly_pat_live_a3b1c2d4', TOKEN + 'x', TOKEN.slice(0, -1),
    TOKEN.replace('_live_', '_prod_'), TOKEN.replace('crossly_pat_', 'crossly_oat_'), TOKEN.replace('a3b1c2d4', 'a3b1c2dz'),
    'Bearer ' + TOKEN]) {
    assert.equal(tokenLib.isValid(bad), false, String(bad));
  }
  assert.equal(tokenLib.describe(TOKEN), 'a3b1c2d4');
  assert.equal(tokenLib.describe('nonsense'), '');
  assert.equal(tokenLib.describe(TOKEN).includes(TYPED.slice(8)), false);
  assert.equal(tokenLib.grouped('a3b1c2d4k9'), 'a3b1 c2d4 k9');
  assert.equal(tokenLib.grouped(''), '');
});

// ---------- errors

test('errors: status mapping', () => {
  assert.equal(errors.fromStatus(200), null);
  assert.equal(errors.fromStatus(204), null);
  assert.equal(errors.fromStatus(401), errors.UNAUTHORIZED);
  assert.equal(errors.fromStatus(403), errors.FORBIDDEN);
  assert.equal(errors.fromStatus(404), errors.SERVER);
  assert.equal(errors.fromStatus(429), errors.SERVER);
  assert.equal(errors.fromStatus(500), errors.SERVER);
  assert.equal(errors.fromStatus(302), errors.SERVER);
  assert.equal(errors.fromStatus(NaN), errors.NETWORK);
  assert.equal(errors.fromStatus(undefined), errors.NETWORK);
});

test('errors: every failure has a message in the string resources', () => {
  for (const failure of [errors.NETWORK, errors.FORBIDDEN, errors.SERVER, errors.UNAUTHORIZED]) {
    assert.ok(t(errors.messageKey(failure)).length > 0);
  }
  assert.equal(errors.messageKey(errors.NETWORK), 'strings.error_network');
  assert.equal(errors.messageKey(errors.FORBIDDEN), 'strings.error_forbidden');
  assert.equal(errors.messageKey(errors.SERVER), 'strings.error_server');
});

test('errors: worst picks what the seller can act on first', () => {
  assert.equal(errors.worst([]), null);
  assert.equal(errors.worst([errors.SERVER, errors.NETWORK]), errors.NETWORK);
  assert.equal(errors.worst([errors.FORBIDDEN, errors.SERVER]), errors.FORBIDDEN);
  assert.equal(errors.worst([errors.SERVER, errors.UNAUTHORIZED, errors.NETWORK]), errors.UNAUTHORIZED);
  assert.equal(errors.worst(['something new']), errors.SERVER);
});

// ---------- url

test('url: build and encode', () => {
  assert.equal(url.build('https://crossly.net/api', ['orders', 'counts'], null), 'https://crossly.net/api/v1/orders/counts');
  assert.equal(url.build('https://crossly.net/api/', ['analytics', 'summary'], [['days', '30']]),
    'https://crossly.net/api/v1/analytics/summary?days=30');
  assert.equal(url.build('https://crossly.net/api', ['orders'], [['status', 'needs_fulfillment'], ['limit', '4']]),
    'https://crossly.net/api/v1/orders?status=needs_fulfillment&limit=4');
  // An id can never add a path level or a query.
  assert.equal(url.build('https://crossly.net/api', ['listings', '../me?x=1'], null),
    'https://crossly.net/api/v1/listings/..%2Fme%3Fx%3D1');
  for (const text of ['abc-_.~', 'a b&c=d/e?f#g', 'é', '日本', '😀', '100%']) {
    assert.equal(url.encode(text), encodeURIComponent(text), text);
  }
});

// ---------- model

test('model: revenue prefers cents, falls back to dollars', () => {
  assert.equal(model.revenue({ netSalesCents: 123456, revenue: 1.5 }), 1234.56);
  assert.equal(model.revenue({ revenue: 88.2 }), 88.2);
  assert.equal(model.revenue({ netSalesCents: 0 }), 0);
  assert.equal(model.revenue({}), null);
  assert.equal(model.revenue(null), null);
});

test('model: to-ship count sums only the to-ship statuses', () => {
  assert.equal(model.toShipCount({ all: 90, needs_fulfillment: 3, label_purchased: 2, late_shipment: 1, shipped: 50 }, STATUSES), 6);
  assert.equal(model.toShipCount({ all: 4, shipped: 4 }, STATUSES), 0);
  assert.equal(model.toShipCount({ needs_fulfillment: '2', late_shipment: null }, STATUSES), 2);
  assert.equal(model.toShipCount(null, STATUSES), null);
  assert.equal(model.toShipCount([], STATUSES), null);
});

test('model: unread count', () => {
  assert.equal(model.unreadCount({ unread: { conversations: 2, offers: 3, total: 5 }, needsReply: {} }), 5);
  assert.equal(model.unreadCount({ unread: { conversations: 2, offers: 3 } }), 5);
  assert.equal(model.unreadCount({ unread: { offers: 4 } }), 4);
  assert.equal(model.unreadCount({ unread: {} }), null);
  assert.equal(model.unreadCount({}), null);
});

const ROW = {
  id: 'ord_1',
  userId: 'u',
  platform: 'ebay',
  status: 'needs_fulfillment',
  buyerUsername: 'vintagefan',
  buyerAddress: { name: 'Ada Lovelace', line1: '1 Main St', city: 'Austin', state: 'TX', zip: '78701', country: 'US' },
  buyerCompany: null,
  salePrice: 45,
  detailsPending: false,
  quantity: 2,
  orderNumber: null,
  platformOrderId: '12-34567',
  sku: 'SKU-9',
  listingId: 'lst_1',
  createdAt: '2026-12-28T17:00:00.000Z',
  shipByAt: '2026-12-30T22:00:00.000Z',
  lineItems: [{ lineKey: 'x' }],
};

test('model: an order row keeps only what the watch shows', () => {
  assert.deepEqual(model.order(ROW), {
    id: 'ord_1',
    platform: 'ebay',
    status: 'needs_fulfillment',
    buyer: 'Ada Lovelace',
    shipTo: 'Austin, TX',
    salePrice: 45,
    quantity: 2,
    reference: '12-34567',
    sku: 'SKU-9',
    listingId: 'lst_1',
    createdAt: '2026-12-28T17:00:00.000Z',
    shipByAt: '2026-12-30T22:00:00.000Z',
    title: null,
    currency: null,
  });
});

test('model: order fallbacks', () => {
  assert.equal(model.order({ ...ROW, buyerCompany: { id: null, name: 'Acme Resale' } }).buyer, 'Acme Resale');
  assert.equal(model.order({ ...ROW, buyerAddress: null }).buyer, 'vintagefan');
  assert.equal(model.order({ ...ROW, buyerAddress: null }).shipTo, null);
  assert.equal(model.order({ ...ROW, buyerAddress: null, buyerUsername: null }).buyer, null);
  assert.equal(model.order({ ...ROW, buyerAddress: { city: 'Austin' } }).shipTo, 'Austin');
  assert.equal(model.order({ ...ROW, detailsPending: true }).salePrice, null);
  assert.equal(model.order({ ...ROW, salePrice: null }).salePrice, null);
  assert.equal(model.order({ ...ROW, quantity: 0 }).quantity, 1);
  assert.equal(model.order({ ...ROW, quantity: undefined }).quantity, 1);
  assert.equal(model.order({ ...ROW, orderNumber: 'CR-1001' }).reference, 'CR-1001');
  assert.equal(model.order({ ...ROW, id: null }), null);
  assert.equal(model.order('nope'), null);
  const bare = model.order({ id: 'x' });
  assert.equal(bare.platform, '');
  assert.equal(bare.status, '');
  assert.equal(bare.createdAt, null);
});

test('model: orders list and listing', () => {
  assert.equal(model.orders({ data: [ROW, { nope: true }, null, { ...ROW, id: 'ord_2' }], pagination: {} }).length, 2);
  assert.deepEqual(model.orders({}), []);
  assert.deepEqual(model.orders(null), []);
  assert.deepEqual(model.listing({ title: ' Levi 501 ', currency: 'USD', aiMedia: [] }), { title: 'Levi 501', currency: 'USD' });
  assert.deepEqual(model.listing({ title: null }), { title: null, currency: null });
});

// ---------- orders

function order(id, createdAt, extra = {}) {
  return { ...model.order({ ...ROW, id, createdAt }), ...extra };
}

test('orders: merge dedupes, sorts newest first and caps', () => {
  const a = order('a', '2026-12-28T10:00:00.000Z');
  const b = order('b', '2026-12-29T10:00:00.000Z');
  const c = order('c', '2026-12-27T10:00:00.000Z');
  const undated = order('d', null);
  const duplicate = order('b', '2026-12-29T10:00:00.000Z', { status: 'late_shipment' });
  const merged = ordersLib.merge([[a, c], [b, undated], [duplicate]], 20);
  assert.deepEqual(merged.map((o) => o.id), ['b', 'a', 'c', 'd']);
  assert.equal(merged[0].status, 'needs_fulfillment');
  assert.deepEqual(ordersLib.merge([[a, c], [b]], 2).map((o) => o.id), ['b', 'a']);
  assert.deepEqual(ordersLib.merge([], 5), []);
  assert.deepEqual(ordersLib.merge([undefined, [a]], 5).map((o) => o.id), ['a']);
  // Same timestamp: the order the API gave is kept.
  const x = order('x', '2026-12-28T10:00:00.000Z');
  const y = order('y', '2026-12-28T10:00:00.000Z');
  assert.deepEqual(ordersLib.merge([[x, y]], 5).map((o) => o.id), ['x', 'y']);
  // An id that looks like an object property is still just an id.
  assert.equal(ordersLib.merge([[order('constructor', null), order('__proto__', null)]], 5).length, 2);
});

test('orders: titles are applied from listings and missing ones are listed once', () => {
  const list = [order('a', '3', { listingId: 'l1' }), order('b', '2', { listingId: 'l2' }), order('c', '1', { listingId: 'l1' }),
    order('d', '0', { listingId: null })];
  const listings = { 'l:l1': { title: 'Levi 501', currency: 'CAD' } };
  ordersLib.applyListings(list, listings);
  assert.equal(list[0].title, 'Levi 501');
  assert.equal(list[0].currency, 'CAD');
  assert.equal(list[1].title, null);
  assert.equal(list[2].title, 'Levi 501');
  assert.deepEqual(ordersLib.missingListings(list, listings, 6), ['l2']);
  assert.deepEqual(ordersLib.missingListings(list, {}, 6), ['l1', 'l2']);
  assert.deepEqual(ordersLib.missingListings(list, {}, 1), ['l1']);
  assert.deepEqual(ordersLib.missingListings(list, {}, 0), []);
  // A listing that loaded without a title is not asked for again.
  assert.deepEqual(ordersLib.missingListings(list, { 'l:l1': { title: null, currency: null }, 'l:l2': { title: 'x', currency: null } }, 6), []);
});

test('orders: row text and fallbacks', () => {
  const base = order('a', '2026-12-28T10:00:00.000Z');
  assert.deepEqual(ordersLib.row({ ...base, title: 'Levi 501 jeans' }, t), {
    id: 'a', title: 'Levi 501 jeans', meta: '$45.00, eBay', buyer: 'Ada Lovelace',
  });
  assert.equal(ordersLib.row(base, t).title, 'SKU-9');
  assert.equal(ordersLib.row({ ...base, sku: null }, t).title, 'Order 12-34567');
  assert.equal(ordersLib.row({ ...base, sku: null, reference: null }, t).title, 'Order');
  assert.equal(ordersLib.row({ ...base, salePrice: null }, t).meta, 'Price pending, eBay');
  assert.equal(ordersLib.row({ ...base, currency: 'EUR' }, t).meta, 'EUR 45.00, eBay');
  assert.equal(ordersLib.row({ ...base, buyer: null }, t).buyer, '');
  assert.equal(ordersLib.row({ ...base, title: 'x'.repeat(80) }, t).title.length, 44);
});

test('orders: detail parameters', () => {
  const now = Date.parse('2026-12-28T20:00:00.000Z');
  const detail = ordersLib.detail({ ...order('a', '2026-12-28T17:00:00.000Z'), title: 'Levi 501 jeans' }, t, now, -360, WORDS);
  assert.deepEqual(detail, {
    orderTitle: 'Levi 501 jeans',
    price: '$45.00',
    marketplace: 'eBay',
    buyer: 'Ada Lovelace',
    shipTo: 'Austin, TX',
    quantity: '2',
    status: 'Needs to ship',
    shipBy: 'Dec 30, 4:00 PM',
    sold: '3 hr ago',
    reference: '12-34567',
  });
  const bare = ordersLib.detail(model.order({ id: 'x', status: 'on_hold' }), t, now, 0, WORDS);
  assert.equal(bare.orderTitle, 'Order');
  assert.equal(bare.price, 'Price pending');
  assert.equal(bare.status, 'On hold');
  assert.equal(bare.quantity, '');
  assert.equal(bare.buyer, '');
  assert.equal(bare.shipBy, '');
  assert.equal(bare.sold, '');
  for (const value of Object.values(bare)) assert.equal(typeof value, 'string');
});

// ---------- today

test('today: merge keeps, replaces or blanks each number', () => {
  const before = { revenue: 100, toShip: 2, unread: 7, at: 1000 };
  const none = { revenue: null, toShip: null, unread: null };
  assert.deepEqual(todayLib.merge(before, { revenue: 150, toShip: 3, unread: 0 }, none, 5000),
    { revenue: 150, toShip: 3, unread: 0, at: 5000 });
  // A missing scope blanks that number; a network failure keeps the last-known one.
  assert.deepEqual(
    todayLib.merge(before, { revenue: 150, toShip: null, unread: null }, { revenue: null, toShip: errors.NETWORK, unread: errors.FORBIDDEN }, 5000),
    { revenue: 150, toShip: 2, unread: null, at: 5000 });
  // Nothing loaded: the old numbers and their age stay.
  assert.deepEqual(todayLib.merge(before, none, { revenue: errors.NETWORK, toShip: errors.NETWORK, unread: errors.NETWORK }, 5000), before);
  assert.deepEqual(todayLib.merge(null, none, { revenue: errors.SERVER, toShip: errors.SERVER, unread: errors.SERVER }, 5000),
    { revenue: null, toShip: null, unread: null, at: null });
  assert.equal(todayLib.hasAny({ revenue: null, toShip: 0, unread: null }), true);
  assert.equal(todayLib.hasAny({ revenue: null, toShip: null, unread: null }), false);
  assert.equal(todayLib.hasAny(null), false);
});

test('today: cache value fits one storage entry and round trips', () => {
  const numbers = { revenue: 1234567.89, toShip: 12345, unread: 67890, at: 1798545600000 };
  const text = todayLib.encode(numbers);
  assert.ok(Buffer.byteLength(text) < 128);
  assert.deepEqual(todayLib.decode(text), numbers);
  assert.deepEqual(todayLib.decode(todayLib.encode({ revenue: null, toShip: 3, unread: null, at: 5 })),
    { revenue: null, toShip: 3, unread: null, at: 5 });
  assert.equal(todayLib.decode(''), null);
  assert.equal(todayLib.decode('not json'), null);
  assert.equal(todayLib.decode('{"r":null,"s":null,"u":null,"t":5}'), null);
});

test('today: display uses "--" for what is unknown', () => {
  assert.deepEqual(todayLib.display({ revenue: 1234.5, toShip: 3, unread: null, at: 1 }, '--'),
    { revenue: '$1,234.50', toShip: '3', unread: '--' });
  assert.deepEqual(todayLib.display(null, '--'), { revenue: '--', toShip: '--', unread: '--' });
  assert.equal(t('strings.value_unknown'), '--');
});
