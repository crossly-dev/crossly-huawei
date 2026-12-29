// What the watch shows, read out of the /v1 responses. Shapes are from https://crossly.net/openapi/seller.json
// (operations getAnalyticSummary, getOrderCount, getInboxCount, listOrders, getListing).

import read from './read.js';

/**
 * GET /v1/analytics/summary?days=30 -> { netSalesCents, revenue (dollars), ... }
 * Net sales of the window in dollars, or null when the response carries no number.
 */
function revenue(body) {
  const cents = read.num(body, 'netSalesCents');
  if (cents !== null) return cents / 100;
  return read.num(body, 'revenue');
}

/**
 * GET /v1/orders/counts -> { all, <status>: count, ... }
 * The sum over the to-ship statuses. A status the response leaves out counts as 0; a body that is not an
 * object is null.
 */
function toShipCount(body, statuses) {
  if (!read.isObject(body)) return null;
  let total = 0;
  for (let i = 0; i < statuses.length; i += 1) {
    const value = read.int(body, statuses[i]);
    if (value !== null && value > 0) total += value;
  }
  return total;
}

/**
 * GET /v1/inbox/counts -> { unread: { conversations, offers, total }, ... }
 * Unread conversations plus unread offers: the number on the dashboard's inbox badge.
 */
function unreadCount(body) {
  const unread = read.obj(body, 'unread');
  if (unread === null) return null;
  const total = read.int(unread, 'total');
  if (total !== null) return total;
  const conversations = read.int(unread, 'conversations');
  const offers = read.int(unread, 'offers');
  if (conversations === null && offers === null) return null;
  return (conversations === null ? 0 : conversations) + (offers === null ? 0 : offers);
}

/**
 * One row of GET /v1/orders -> the few fields the watch keeps, or null when the row has no id (nothing to open
 * or key the list by). Everything else in the row is dropped at once to keep memory low.
 */
function order(row) {
  const id = read.str(row, 'id');
  if (id === null) return null;
  const address = read.obj(row, 'buyerAddress');
  const company = read.obj(row, 'buyerCompany');
  const city = read.str(address, 'city');
  const state = read.str(address, 'state');
  let shipTo = null;
  if (city !== null && state !== null) shipTo = city + ', ' + state;
  else if (city !== null) shipTo = city;
  else if (state !== null) shipTo = state;

  // A trade buyer's business, else the name on the parcel, else the marketplace username.
  let buyer = read.str(company, 'name');
  if (buyer === null) buyer = read.str(address, 'name');
  if (buyer === null) buyer = read.str(row, 'buyerUsername');

  let quantity = read.int(row, 'quantity');
  if (quantity === null || quantity < 1) quantity = 1;

  let reference = read.str(row, 'orderNumber');
  if (reference === null) reference = read.str(row, 'platformOrderId');

  const platform = read.str(row, 'platform');
  const status = read.str(row, 'status');
  return {
    id: id,
    platform: platform === null ? '' : platform,
    status: status === null ? '' : status,
    buyer: buyer,
    shipTo: shipTo,
    // Dollars; null while the sale's details are still pending.
    salePrice: read.bool(row, 'detailsPending') === true ? null : read.num(row, 'salePrice'),
    quantity: quantity,
    reference: reference,
    sku: read.str(row, 'sku'),
    listingId: read.str(row, 'listingId'),
    createdAt: read.str(row, 'createdAt'),
    shipByAt: read.str(row, 'shipByAt'),
    // Filled in from the order's listing after the list loads: an order row has no title of its own.
    title: null,
    currency: null,
  };
}

/** GET /v1/orders -> { data: [row], pagination } -> the rows the watch can use. */
function orders(body) {
  const rows = read.arr(body, 'data');
  const out = [];
  for (let i = 0; i < rows.length; i += 1) {
    const parsed = order(rows[i]);
    if (parsed !== null) out.push(parsed);
  }
  return out;
}

/** GET /v1/listings/:id -> { title, currency, ... } */
function listing(body) {
  return { title: read.str(body, 'title'), currency: read.str(body, 'currency') };
}

export default { revenue, toShipCount, unreadCount, order, orders, listing };
