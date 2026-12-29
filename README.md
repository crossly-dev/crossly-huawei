<p align="center">
  <a href="https://crossly.net"><img src="https://crossly.net/logo.png" alt="Crossly" height="64"></a>
</p>
<h1 align="center">Crossly for Huawei watches</h1>
<p align="center">Revenue, orders to ship and unread messages at a glance on HUAWEI WATCH GT and WATCH FIT. A small read-only companion for Crossly sellers.</p>
<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/official-integration.svg" alt="Official Crossly integration" height="28"></a><br>
  <a href="https://github.com/crossly-dev/crossly-huawei/actions/workflows/ci.yml"><img src="https://github.com/crossly-dev/crossly-huawei/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide"><img src="https://img.shields.io/badge/HarmonyOS-lite%20wearable-0E8A5F" alt="HarmonyOS lite wearable"></a>
  <a href="https://github.com/crossly-dev/crossly-huawei/blob/main/LICENSE"><img src="https://img.shields.io/github/license/crossly-dev/crossly-huawei" alt="License"></a>
</p>
<p align="center">
  <a href="https://crossly.net/docs">Docs</a> ·
  <a href="https://crossly.net/docs/api-quickstart">Guide</a> ·
  <a href="https://crossly.net/register">Free account</a> ·
  <a href="https://github.com/crossly-dev">All Crossly repos</a>
</p>

> **Status: built, not yet released.** The app compiles to an installable package on every push, and its logic and
> screens are covered by tests. It has not yet run on a real watch and is not in AppGallery. See
> [What is and is not done](#what-is-and-is-not-done).

## What it does

| Screen | What it shows |
| --- | --- |
| **Today** | Revenue for the last 30 days, orders to ship, unread messages |
| **Orders** | The newest orders waiting to ship: item title or SKU, price, marketplace, buyer |
| **Order detail** | Price, marketplace, buyer, ship to, quantity, status, ship by, when it sold, order number |
| **Not connected** | How to connect the watch |

It only reads. There is nothing on the watch that changes an order, a listing or a message.

The watch keeps the last numbers it loaded, so a glance shows something at once, with how old it is. Then it
refreshes.

## Supported watches

| Watch | Supported |
| --- | --- |
| HUAWEI WATCH GT 5, GT 5 Pro, GT 6, GT 6 Pro, GT 7, GT 7 Pro | Yes (round layout) |
| HUAWEI WATCH FIT 4, FIT 4 Pro, FIT 5, FIT 5 Pro | Yes (rectangular layout) |
| HUAWEI WATCH 5, WATCH Ultimate 2 | Not yet. They run a different kind of app, which is not built. |
| HUAWEI WATCH GT 4 and older, WATCH FIT 3 and older, WATCH D | No |
| HUAWEI WATCH 3, WATCH 4, HUAWEI Band | No |

Two limits come from Huawei, not from this app:

- **Europe.** Huawei states that its sports watches in Europe cannot make network requests from apps. There the
  app cannot load anything and says "Can't reach Crossly".
- **iPhone with a WATCH GT 5 or older.** Same limit. A WATCH GT 6 or newer, or any supported watch paired with an
  Android or Huawei phone, is not affected.

Huawei does not document how a watch app's request travels. Keep your phone nearby, connected to the watch and
online.

"Supported" means the app is built for these models and follows Huawei's documentation for them. No model has been
tested on real hardware yet. The evidence behind this table is in [PLATFORM-NOTES.md](PLATFORM-NOTES.md).

## Connect your watch

You need a Crossly account and a read-only Personal Access Token.

1. On your phone or computer open **Crossly → Settings → API & developers → Personal Access Tokens**.
2. Create a token with these read scopes and nothing else:

   | Scope | Needed for |
   | --- | --- |
   | `analytics:read` | Revenue |
   | `orders:read` | Orders to ship, the orders list |
   | `inbox:read` | Unread messages |
   | `listings:read` | Item titles in the orders list |

3. Crossly shows the token once. It looks like this:

   ```
   crossly_pat_live_a3b1c2d4_k9x0m1n2p3q4r5s6t7u8v9w0y1z2a3b4
   ```

4. Open Crossly on the watch and tap **Enter token**. Type the **last 40 characters**: the 8 after `live_`, then
   the 32 after the next underscore. You do not type `crossly_pat_live_` or the underscores. The watch shows what
   you typed in groups of four so you can compare.
5. Tap **OK**. The watch checks the token with Crossly, saves it and opens Today.

If the screen turns off while you type, nothing is lost: open the app again and carry on.

A missing scope does not break the app. That number shows `--`, and an order without a readable title shows its SKU
or order number.

**To disconnect**, scroll to the bottom of Today and tap **Disconnect** twice. To cut a lost watch off, delete the
token in Crossly: the watch returns to Not connected the next time it refreshes.

## Privacy

- The watch talks to `https://crossly.net/api` and nothing else. No analytics, no ads, no third parties.
- It stores three things in the app's private storage: your token, the last Today numbers and the last orders list
  (including buyer names and the city and state an order ships to). **Disconnect** deletes all of it. So does
  removing the app.
- The token is never written to a log and never shown after you type it. Lite wearables offer apps no encrypted
  storage, so the token is kept as the watch keeps any app value: private to the app. This is why the token should
  be read-only.
- The app requests one permission: internet access.

Crossly's privacy policy: <https://crossly.net/privacy>.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| **Can't reach Crossly** | Check that the watch is connected to your phone in Huawei Health and that the phone is online. In Europe, and on a WATCH GT 5 or older paired with an iPhone, Huawei does not let watch apps use the network. |
| **Not accepted. Check each one.** | The 40 characters do not match a live token. Compare the groups of four. The first 8 use only 0-9 and a-f. |
| A number shows `--` | The token lacks the scope for that number. Create a token with all four read scopes. |
| Orders show a SKU instead of a title | The token lacks `listings:read`, or the title has not loaded yet. Tap Refresh. |
| Back at **Not connected** by itself | The token was deleted or expired. Create a new one and connect again. |
| Numbers look old | Scroll down and tap **Refresh**. The line under the numbers says when they were loaded. |
| The app closes on Orders | The watch may be out of memory. Please open an issue with your watch model. |

Revenue is counted in days that start at midnight UTC.

## What is and is not done

| | State |
| --- | --- |
| The four screens, loading, error and empty states, refresh, cached numbers | Built |
| Round and rectangular layouts | Built, not yet seen on a watch |
| Reading the Crossly API from the watch | Built |
| Connecting by typing a token on the watch | Built |
| Unit tests and a real package build in CI | Built, green |
| A run on a real watch | **Not done.** Needs a Huawei developer account and a watch. See [TESTING.md](TESTING.md). |
| AppGallery release | **Not done.** The steps are in [STORE.md](STORE.md). |
| Connecting from the Crossly phone app, and Europe | **Specified, not built.** [docs/PHONE-COMPANION.md](docs/PHONE-COMPANION.md) |
| Connecting with a short code instead of a token | **Specified, not built.** [docs/PAIRING-BY-CODE.md](docs/PAIRING-BY-CODE.md) |
| WATCH 5 and WATCH Ultimate 2 | **Not built.** [PLATFORM-NOTES.md](PLATFORM-NOTES.md), section 9 |

## For developers

```
AppScope/                         application name and icon
entry/src/main/config.json        the app manifest (lite wearable, FA model)
entry/src/main/js/MainAbility/
  app.js
  i18n/en-US.json                 every string the app shows
  common/config.js                API address, limits
  common/lib/                     pure logic: parsing, formatting, sorting, error mapping, the token
  common/data/                    provider (how data is fetched), API client, storage
  pages/                          index (start), connect, keypad, today, orders, detail
scripts/                          icon maker and the checks CI runs (no dependencies)
test/                             Node tests of the logic, the data layer and the pages
docs/                             follow-up work that is specified but not built
```

Run the tests with Node 22 or newer. There is nothing to install:

```bash
node --import ./test/register.mjs --test "test/*.test.mjs"
node --import ./test/register.mjs scripts/check-app.mjs
```

Open the folder in DevEco Studio to preview or build, or use the command line tools as CI does. Everything about
testing is in [TESTING.md](TESTING.md).

The code that runs on the watch is deliberately old-fashioned JavaScript: callbacks, no Promise, no regular
expressions. [PLATFORM-NOTES.md](PLATFORM-NOTES.md) explains why, and `scripts/check-app.mjs` enforces it.

## License

[MIT](LICENSE) © Crossly
