// The Orders list: merge the per-status lists, order them, and decide what each row says.

import format from './format.js';
import time from './time.js';

/**
 * Merge the lists fetched per status into one: no order twice (first wins), newest first, at most `max`.
 * ISO 8601 UTC timestamps sort as text; an order without one sorts last.
 */
function merge(lists, max) {
  const seen = {};
  const all = [];
  for (let i = 0; i < lists.length; i += 1) {
    const list = lists[i] || [];
    for (let j = 0; j < list.length; j += 1) {
      const order = list[j];
      const key = 'o:' + order.id;
      if (seen[key] === true) continue;
      seen[key] = true;
      all.push({ order: order, at: all.length });
    }
  }
  all.sort(function (a, b) {
    const left = a.order.createdAt === null ? '' : a.order.createdAt;
    const right = b.order.createdAt === null ? '' : b.order.createdAt;
    if (left > right) return -1;
    if (left < right) return 1;
    return a.at - b.at;
  });
  const out = [];
  for (let i = 0; i < all.length && out.length < max; i += 1) out.push(all[i].order);
  return out;
}

/** Copy known titles (listing id -> { title, currency }) onto the orders that have that listing. */
function applyListings(orders, listings) {
  for (let i = 0; i < orders.length; i += 1) {
    const order = orders[i];
    if (order.listingId === null) continue;
    const info = listings['l:' + order.listingId];
    if (!info) continue;
    if (info.title !== null) order.title = info.title;
    if (info.currency !== null) order.currency = info.currency;
  }
  return orders;
}

/** The listing ids that still have no entry in `listings`, in list order, each once, at most `max`. */
function missingListings(orders, listings, max) {
  const out = [];
  const seen = {};
  for (let i = 0; i < orders.length && out.length < max; i += 1) {
    const id = orders[i].listingId;
    if (id === null) continue;
    const key = 'l:' + id;
    if (seen[key] === true || listings[key]) continue;
    seen[key] = true;
    out.push(id);
  }
  return out;
}

/**
 * The row's heading: the item's title once its listing has loaded; until then (or without one) the SKU, else
 * the order's number. `t` is the page's $t.
 */
function title(order, t) {
  if (order.title) return order.title;
  if (order.sku) return order.sku;
  if (order.reference) return t('strings.order_untitled', [order.reference]);
  return t('strings.order_untitled_no_ref');
}

function price(order, t) {
  const text = order.salePrice === null ? null : format.money(order.salePrice, order.currency);
  return text === null ? t('strings.order_price_pending') : text;
}

/** One list row, as plain strings for the page: { id, title, meta, buyer }. */
function row(order, t) {
  return {
    id: order.id,
    title: format.clip(title(order, t), 44),
    meta: format.clip(t('strings.order_list_meta', [price(order, t), format.platformName(order.platform)]), 34),
    buyer: order.buyer ? format.clip(order.buyer, 30) : '',
  };
}

/**
 * The detail screen of one order as flat strings, ready to pass as page parameters. An empty string means
 * "do not show this row". `words` are the relative-time words (see lib/time.js).
 */
function detail(order, t, nowMs, offsetMinutes, words) {
  const statusKey = format.statusKey(order.status);
  const soldAt = time.parseIso(order.createdAt);
  const shipByAt = time.parseIso(order.shipByAt);
  const sold = soldAt === null ? null : time.relative(soldAt, nowMs, words);
  const shipBy = shipByAt === null ? null : time.shortDateTime(shipByAt, offsetMinutes);
  return {
    orderTitle: format.clip(title(order, t), 90),
    price: price(order, t),
    marketplace: format.platformName(order.platform),
    buyer: order.buyer ? format.clip(order.buyer, 40) : '',
    shipTo: order.shipTo ? format.clip(order.shipTo, 40) : '',
    quantity: order.quantity > 1 ? String(order.quantity) : '',
    status: statusKey !== null ? t(statusKey) : format.sentence(order.status),
    shipBy: shipBy === null ? '' : shipBy,
    sold: sold === null ? '' : sold,
    reference: order.reference ? format.clip(order.reference, 40) : '',
  };
}

export default { merge, applyListings, missingListings, title, price, row, detail };
