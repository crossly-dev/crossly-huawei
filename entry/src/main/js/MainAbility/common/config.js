// Build-time constants. Nothing here is a secret.

export default {
  /** The Crossly API. TLS only: the token is a bearer secret. */
  API_BASE: 'https://crossly.net/api',

  /** Sent as User-Agent so Crossly can tell this client apart in its logs. */
  USER_AGENT: 'CrosslyHuawei/1.0 (HarmonyOS lite wearable)',

  /** Revenue window of the Today screen, in days. */
  REVENUE_DAYS: 30,

  /** The statuses where shipping is still the seller's job. One list request per status. */
  TO_SHIP_STATUSES: ['needs_fulfillment', 'label_purchased', 'late_shipment'],

  /**
   * Orders asked for per status. The Wear OS app asks for 15. A lite wearable parses the whole response in a
   * JavaScript heap of a few hundred KB, and an order row is large, so this app asks for fewer.
   * See PLATFORM-NOTES.md ("Memory") before raising it.
   */
  ORDERS_PER_STATUS: 4,

  /** Most orders kept and shown. */
  MAX_ORDERS: 12,

  /**
   * How many listing titles are fetched per visit to the Orders screen, one request at a time. A title needs
   * GET /v1/listings/:id, whose response is large. 0 turns titles off; rows then show the SKU or order number.
   */
  TITLES_PER_VISIT: 6,

  /** Numbers older than this are reloaded when a screen opens. */
  STALE_AFTER_MS: 60000,

  /** A request that has not answered after this long counts as a network failure. */
  REQUEST_TIMEOUT_MS: 40000,
};
