// Time helpers that do not depend on Date parsing or Intl, which the lite wearable JavaScript engine may not have.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function digits(text, start, length) {
  if (start + length > text.length) return null;
  let value = 0;
  for (let i = start; i < start + length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 48 || code > 57) return null;
    value = value * 10 + (code - 48);
  }
  return value;
}

/** Days since 1970-01-01 for a civil date (proleptic Gregorian). */
function daysFromCivil(year, month, day) {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

/** The civil date of a day number: the reverse of daysFromCivil. */
function civilFromDays(days) {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const dayOfEra = z - era * 146097;
  const yearOfEra = Math.floor(
    (dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365
  );
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const mp = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return { year: year, month: month, day: day };
}

/**
 * Epoch milliseconds of an ISO 8601 instant such as "2026-12-28T17:00:00.000Z" or "2026-12-28T17:00:00+02:00".
 * Null when the text is not one: the row is then simply shown without a time.
 */
function parseIso(text) {
  if (typeof text !== 'string' || text.length < 19) return null;
  const year = digits(text, 0, 4);
  const month = digits(text, 5, 2);
  const day = digits(text, 8, 2);
  const hour = digits(text, 11, 2);
  const minute = digits(text, 14, 2);
  const second = digits(text, 17, 2);
  if (year === null || month === null || day === null || hour === null || minute === null || second === null) {
    return null;
  }
  if (text.charAt(4) !== '-' || text.charAt(7) !== '-' || text.charAt(13) !== ':' || text.charAt(16) !== ':') {
    return null;
  }
  const separator = text.charAt(10);
  if (separator !== 'T' && separator !== 't' && separator !== ' ') return null;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 60) return null;

  let at = 19;
  let millis = 0;
  if (text.charAt(at) === '.') {
    at += 1;
    let scale = 100;
    let seen = 0;
    while (at < text.length) {
      const code = text.charCodeAt(at);
      if (code < 48 || code > 57) break;
      if (scale >= 1) millis += (code - 48) * scale;
      scale = scale / 10;
      seen += 1;
      at += 1;
    }
    if (seen === 0) return null;
    millis = Math.floor(millis);
  }

  let offsetMinutes = 0;
  const zone = text.charAt(at);
  if (zone === 'Z' || zone === 'z') {
    if (at + 1 !== text.length) return null;
  } else if (zone === '+' || zone === '-') {
    const offsetHours = digits(text, at + 1, 2);
    const hasColon = text.charAt(at + 3) === ':';
    const offsetMins = digits(text, at + (hasColon ? 4 : 3), 2);
    if (offsetHours === null || offsetMins === null) return null;
    if (at + (hasColon ? 6 : 5) !== text.length) return null;
    offsetMinutes = (offsetHours * 60 + offsetMins) * (zone === '-' ? -1 : 1);
  } else {
    // No zone at all: the API always sends one, so this is not a timestamp we can place.
    return null;
  }

  const days = daysFromCivil(year, month, day);
  return days * 86400000 + hour * 3600000 + minute * 60000 + second * 1000 + millis - offsetMinutes * 60000;
}

/**
 * "just now", "5 min ago", "3 hr ago", "2 days ago". Words come from `words` so they can live in the
 * string resources: { now, minute, minutes, hour, hours, day, days } with "{0}" for the number.
 */
function relative(epochMs, nowMs, words) {
  if (typeof epochMs !== 'number' || typeof nowMs !== 'number') return null;
  let seconds = Math.floor((nowMs - epochMs) / 1000);
  if (seconds < 0) seconds = 0;
  if (seconds < 60) return words.now;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return fill(minutes === 1 ? words.minute : words.minutes, minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return fill(hours === 1 ? words.hour : words.hours, hours);
  const days = Math.floor(hours / 24);
  return fill(days === 1 ? words.day : words.days, days);
}

function fill(template, value) {
  const at = template.indexOf('{0}');
  if (at < 0) return template;
  return template.substring(0, at) + value + template.substring(at + 3);
}

/**
 * "Dec 28, 5:00 PM" for an instant, shifted by the watch's offset from UTC in minutes (east positive).
 * The offset is passed in so this stays a pure function.
 */
function shortDateTime(epochMs, offsetMinutes) {
  if (typeof epochMs !== 'number' || !isFinite(epochMs)) return null;
  const local = epochMs + (typeof offsetMinutes === 'number' ? offsetMinutes : 0) * 60000;
  const days = Math.floor(local / 86400000);
  const msOfDay = local - days * 86400000;
  const date = civilFromDays(days);
  const hour24 = Math.floor(msOfDay / 3600000);
  const minute = Math.floor((msOfDay - hour24 * 3600000) / 60000);
  const suffix = hour24 < 12 ? 'AM' : 'PM';
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;
  return MONTHS[date.month - 1] + ' ' + date.day + ', ' + hour12 + ':' + (minute < 10 ? '0' : '') + minute + ' ' + suffix;
}

export default { parseIso, relative, shortDateTime, daysFromCivil, civilFromDays, fill };
