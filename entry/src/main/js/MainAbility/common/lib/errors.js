// What can go wrong with a request, reduced to what the watch does about it.
//
//   UNAUTHORIZED  401: the token is dead (revoked, expired, mistyped). Back to Not connected.
//   FORBIDDEN     403: the token lacks a scope. That number shows "--"; the rest still loads.
//   NETWORK       no answer: the watch has no route to the internet right now.
//   SERVER        anything else, including an answer that is not JSON (a proxy or captive portal page).

const UNAUTHORIZED = 'unauthorized';
const FORBIDDEN = 'forbidden';
const NETWORK = 'network';
const SERVER = 'server';

/** The failure for an HTTP status, or null for a 2xx. */
function fromStatus(status) {
  if (typeof status !== 'number' || !isFinite(status)) return NETWORK;
  if (status >= 200 && status < 300) return null;
  if (status === 401) return UNAUTHORIZED;
  if (status === 403) return FORBIDDEN;
  return SERVER;
}

/** The string-resource key of the message for a failure. */
function messageKey(failure) {
  if (failure === NETWORK) return 'strings.error_network';
  if (failure === FORBIDDEN) return 'strings.error_forbidden';
  // UNAUTHORIZED never reaches a message: the watch returns to the Not connected screen instead.
  return 'strings.error_server';
}

/** The failure to show when several requests failed: the one the seller can act on first. */
function worst(failures) {
  const order = [UNAUTHORIZED, NETWORK, FORBIDDEN, SERVER];
  for (let i = 0; i < order.length; i += 1) {
    for (let j = 0; j < failures.length; j += 1) {
      if (failures[j] === order[i]) return order[i];
    }
  }
  return failures.length > 0 ? SERVER : null;
}

export default { UNAUTHORIZED, FORBIDDEN, NETWORK, SERVER, fromStatus, messageKey, worst };
