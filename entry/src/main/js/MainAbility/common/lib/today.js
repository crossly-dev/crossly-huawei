// The Today numbers: how a refresh combines with the last-known numbers, and how the cache is written.

import errors from './errors.js';
import format from './format.js';
import read from './read.js';

const FIELDS = ['revenue', 'toShip', 'unread'];

function empty() {
  return { revenue: null, toShip: null, unread: null, at: null };
}

/**
 * Combine a refresh with what was on screen before.
 *   fresh     { revenue, toShip, unread }: null where that request failed
 *   failures  { revenue, toShip, unread }: the failure of each request, or null
 * A number that loaded replaces the old one. A number that failed because the token may not read it (403)
 * becomes null and shows "--": that will not fix itself. A number that failed for any other reason keeps its
 * last-known value. `at` moves only when at least one number loaded.
 */
function merge(previous, fresh, failures, nowMs) {
  const before = previous || empty();
  const out = { revenue: null, toShip: null, unread: null, at: before.at };
  let loaded = 0;
  for (let i = 0; i < FIELDS.length; i += 1) {
    const field = FIELDS[i];
    if (fresh[field] !== null && fresh[field] !== undefined) {
      out[field] = fresh[field];
      loaded += 1;
    } else if (failures[field] === errors.FORBIDDEN) {
      out[field] = null;
    } else {
      out[field] = before[field] === undefined ? null : before[field];
    }
  }
  if (loaded > 0) out.at = nowMs;
  return out;
}

function hasAny(numbers) {
  return !!numbers && (numbers.revenue !== null || numbers.toShip !== null || numbers.unread !== null);
}

/** The cache value: short enough for one storage entry (the platform limit is 127 bytes per value). */
function encode(numbers) {
  const text = JSON.stringify({ r: numbers.revenue, s: numbers.toShip, u: numbers.unread, t: numbers.at });
  return text.length <= 120 ? text : '';
}

function decode(text) {
  const parsed = read.parseObject(text);
  if (parsed === null) return null;
  const out = {
    revenue: read.num(parsed, 'r'),
    toShip: read.int(parsed, 's'),
    unread: read.int(parsed, 'u'),
    at: read.num(parsed, 't'),
  };
  return hasAny(out) ? out : null;
}

/** The three strings the screen shows. `unknown` is the "--" placeholder. */
function display(numbers, unknown) {
  const source = numbers || empty();
  const revenue = source.revenue === null ? null : format.money(source.revenue, 'USD');
  const toShip = source.toShip === null ? null : format.count(source.toShip);
  const unread = source.unread === null ? null : format.count(source.unread);
  return {
    revenue: revenue === null ? unknown : revenue,
    toShip: toShip === null ? unknown : toShip,
    unread: unread === null ? unknown : unread,
  };
}

export default { empty, merge, hasAny, encode, decode, display };
