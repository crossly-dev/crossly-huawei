// Display helpers shared by the screens: money, marketplace names, order status.

const SYMBOLS = { USD: '$', CAD: 'CA$', AUD: 'A$', EUR: 'EUR ', GBP: 'GBP ', JPY: 'JPY ' };
const NO_DECIMALS = { JPY: true, KRW: true, VND: true, CLP: true, ISK: true, HUF: true };

/**
 * "$1,234.50". A null or unknown currency code is USD, the API's default for a listing with no currency.
 * Other currencies are written with their code ("EUR 12.00") because the watch font is not known to carry every
 * currency sign.
 */
function money(amount, currencyCode) {
  if (typeof amount !== 'number' || !isFinite(amount)) return null;
  let code = typeof currencyCode === 'string' && currencyCode.length === 3 ? currencyCode.toUpperCase() : 'USD';
  for (let i = 0; i < 3; i += 1) {
    const c = code.charCodeAt(i);
    if (c < 65 || c > 90) {
      code = 'USD';
      break;
    }
  }
  const decimals = NO_DECIMALS[code] === true ? 0 : 2;
  const negative = amount < 0;
  const scale = decimals === 0 ? 1 : 100;
  const units = Math.round(Math.abs(amount) * scale);
  const whole = Math.floor(units / scale);
  const fraction = units - whole * scale;
  let text = group(whole);
  if (decimals > 0) text += '.' + (fraction < 10 ? '0' : '') + fraction;
  const prefix = typeof SYMBOLS[code] === 'string' ? SYMBOLS[code] : code + ' ';
  return (negative && units > 0 ? '-' : '') + prefix + text;
}

function group(whole) {
  const digits = String(whole);
  let out = '';
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits.charAt(i);
  }
  return out;
}

/** "1,234" for a count. */
function count(value) {
  if (typeof value !== 'number' || !isFinite(value)) return null;
  const whole = Math.round(Math.abs(value));
  return (value < 0 && whole > 0 ? '-' : '') + group(whole);
}

// Display names of the marketplaces a seller is likely to see on the watch. An id that is not here is shown as
// written, with underscores as spaces and a capital first letter, so a new marketplace still reads sensibly.
const PLATFORM_NAMES = {
  ebay: 'eBay',
  etsy: 'Etsy',
  shopify: 'Shopify',
  woocommerce: 'WooCommerce',
  stockx: 'StockX',
  tiktok_shop: 'TikTok Shop',
  instagram_shop: 'Instagram Shop',
  reverb: 'Reverb',
  bonanza: 'Bonanza',
  bigcommerce: 'BigCommerce',
  wix: 'Wix Stores',
  discogs: 'Discogs',
  tcgplayer: 'TCGplayer',
  square: 'Square',
  squarespace: 'Squarespace',
  amazon: 'Amazon',
  walmart: 'Walmart',
  poshmark: 'Poshmark',
  mercari: 'Mercari',
  facebook: 'Facebook',
  depop: 'Depop',
  grailed: 'Grailed',
  vinted: 'Vinted',
  whatnot: 'Whatnot',
  vestiaire: 'Vestiaire',
  offerup: 'OfferUp',
  curtsy: 'Curtsy',
  crossly: 'Crossly',
};

function platformName(id) {
  if (typeof id !== 'string' || id.length === 0) return '';
  if (Object.prototype.hasOwnProperty.call(PLATFORM_NAMES, id)) return PLATFORM_NAMES[id];
  return sentence(id);
}

/** "needs_fulfillment" -> "Needs fulfillment". */
function sentence(id) {
  if (typeof id !== 'string' || id.length === 0) return '';
  let out = '';
  for (let i = 0; i < id.length; i += 1) {
    const ch = id.charAt(i);
    out += ch === '_' ? ' ' : ch;
  }
  return out.charAt(0).toUpperCase() + out.substring(1);
}

/** The string-resource key of a status the watch lists, or null for any other status. */
function statusKey(status) {
  if (status === 'needs_fulfillment') return 'strings.status_needs_fulfillment';
  if (status === 'label_purchased') return 'strings.status_label_purchased';
  if (status === 'late_shipment') return 'strings.status_late_shipment';
  return null;
}

/** Cut a string to at most `max` characters, ending in "..." when it was cut. */
function clip(text, max) {
  if (typeof text !== 'string') return '';
  if (text.length <= max) return text;
  if (max <= 3) return text.substring(0, max);
  return text.substring(0, max - 3) + '...';
}

export default { money, count, platformName, sentence, statusKey, clip };
