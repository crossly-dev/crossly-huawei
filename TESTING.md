# Testing

Five ways to test this app, from the one that runs on every push to the one that needs a watch on your wrist.
The first two need nothing but Node. The last two need a Huawei developer account, which this project does not
have yet.

| # | Way | Needs | Status |
| --- | --- | --- | --- |
| 1 | Unit tests and static checks | Node 22 | Runs in CI on every push |
| 2 | A real build with Huawei's command line tools | Linux or macOS, 2 GB download | Runs in CI on every push |
| 3 | DevEco Studio Previewer | DevEco Studio (Windows or macOS) | Not done yet |
| 4 | A real watch | Developer account, signing files, a watch, Huawei Health | Not done yet |
| 5 | A test plan to walk through on the watch | Way 4 | Written below |

The research behind these choices is in [PLATFORM-NOTES.md](PLATFORM-NOTES.md), section 7.

## 1. Unit tests and static checks

No install step. From the repository root, with Node 22 or newer:

```bash
node --import ./test/register.mjs --test "test/*.test.mjs"     # 77 tests
node --import ./test/register.mjs scripts/check-app.mjs        # static checks of the app
node scripts/make-icons.mjs --check                            # committed icons match the brand mark
```

One test by name:

```bash
node --import ./test/register.mjs --test --test-name-pattern "a 401" "test/*.test.mjs"
```

What the tests cover:

- `test/lib.test.mjs`: parsing API responses, money and time formatting, the token format, merging and sorting
  orders, mapping failures to messages, URL building, the Today cache.
- `test/data.test.mjs`: the HTTP provider (bearer header, HTTPS only, status mapping, timeout), the API client
  (request order, a missing scope, a 401, read-only), and storage (the 127 byte value limit, a damaged cache file).
- `test/pages.test.mjs`: the pages themselves. Each page object is run against stand-ins for the watch modules
  (`test/stubs/`) through a small stand-in for the page runtime (`test/harness.mjs`): connecting with the keypad,
  Today with and without a cache, offline, a missing scope, a dead token, the orders list and its titles, opening
  an order, disconnecting. One test proves the token never appears in a log, a route, a cache or a screen.

Why Node and not Huawei's own test framework: `hvigorw test` "cannot be executed on Linux", and instrumented tests
need a device. The logic is plain JavaScript on purpose, so it runs unchanged in Node.

What `scripts/check-app.mjs` checks:

- `config.json` lists real pages, starts at `pages/index/index` and asks for exactly one permission.
- Every string the app uses exists in `i18n/en-US.json`, every string there is used, and none has a long dash.
- The JavaScript uses only syntax and built-ins that the lite wearable engine is documented to have (no Promise,
  no async, no regular expressions, no ES6 methods), never logs anything but fixed text, and only
  `common/data/session.js` touches network and storage modules.
- Every HML file uses only lite wearable components, and every binding, handler and class in it exists.
- Every CSS file uses only lite wearable properties, text and buttons have the explicit size the platform needs,
  and nothing is wider than the screen.

What these cannot tell you: how anything looks, whether a list scrolls well, how much memory a page uses, or how
the network behaves on a watch.

## 2. A real build without a Huawei account

CI builds the app with Huawei's own tools, downloaded from Huawei's public mirror. No account, no login. To do the
same on Linux (about 2 GB of download, 6 GB unpacked):

```bash
curl -fsSL -o clt.zip https://repo.huaweicloud.com/harmonyos/ohpm/5.1.0/commandline-tools-linux-x64-5.1.0.840.zip
echo "1dcefa4741dc289277560b2802040e0c45b433898d8db453d711d5376e0478f1  clt.zip" | sha256sum -c -
unzip -q clt.zip -d "$HOME"
export PATH="$HOME/command-line-tools/bin:$PATH"
export DEVECO_SDK_HOME="$HOME/command-line-tools/sdk"

ohpm install --all
hvigorw assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
hvigorw assembleHap --mode module -p product=default -p buildMode=release --no-daemon
```

Java 17 or newer must be on the path. The output is
`entry/build/default/outputs/default/entry-default-unsigned.hap`.

The build validates `config.json` against Huawei's lite wearable schema, compiles every HML, CSS and JavaScript
file with Huawei's loader, converts the images and packs the result. `scripts/check-build.mjs` then checks the
compiled output (CI copies it to `out/` first; see `.github/workflows/ci.yml`): the page list, the API level, that
the release build is not debuggable, that each page bundle is under 48 KB and that it is plain ES5.

The package is **unsigned**. A watch will not install it. CI keeps both packages as the artifact
`crossly-huawei-unsigned` so a maintainer with signing files can sign one without rebuilding.

Watching CI from a terminal:

```bash
gh run list -R crossly-dev/crossly-huawei
gh run watch -R crossly-dev/crossly-huawei
gh run view --log-failed -R crossly-dev/crossly-huawei
```

## 3. DevEco Studio Previewer

The quickest way to see the screens. Not done yet.

1. Install DevEco Studio from <https://developer.huawei.com/consumer/en/deveco-studio/> (the download may ask for
   a HUAWEI ID).
2. Open this folder. Let it sync.
3. Open a page file, for example `entry/src/main/js/MainAbility/pages/today/today.hml`, and open **Previewer**
   from the right edge. Pick a round profile (466 x 466) and a rectangular one (408 x 480).

The Previewer has no network and no storage, so Today will show "Can't reach Crossly" and nothing is remembered.
It is for layout: text that is cut off, rows that leave the round screen, the keypad's key size.

There is no emulator for lite wearables. Huawei's emulator covers smart wearables only.

## 4. A real watch

Needs, all from the account owner (see [STORE.md](STORE.md)):

- a verified Huawei developer account,
- the app created in AppGallery Connect with the bundle name `net.crossly.watch`,
- a debug certificate (`.cer`), a debug profile (`.p7b`) that lists the watch's UDID, and the key store (`.p12`)
  they were made from,
- a supported watch, paired in Huawei Health.

Signing files never go into this repository. `.gitignore` blocks them. Add them to DevEco Studio under
**File, Project Structure, Signing Configs** (manual signing), which writes a local signing config.

Two ways to install, both from Huawei's documentation:

- **Through a Huawei phone.** "Running a HarmonyOS app/service on a lite wearable relies on the Huawei Health and
  DevEco Assistant apps on Huawei phones of the version earlier than HarmonyOS 5." Build the signed package in
  DevEco Studio, copy it to the phone, and install it to the watch with the DevEco Assistant app.
- **Directly from DevEco Studio 26.0.1 or later**, for newer watches. Only manual signing is supported and the
  debugger does not attach. The watch UDID for the profile comes from:

  ```bash
  hdc shell hidumper -s 4606 -a "-b hybrid mcuUdid"
  ```

Neither way has been tried by this project. Community notes that may save time:

- A debug build marks the package debuggable in `config.json`, and some watches refuse that. Install the release
  build if the debug one fails with an install error.
- Install error codes are collected in <https://github.com/lantianhcgp/elcton>.

For smart wearables (WATCH 5), which this app does not target yet, installing is different: wireless debugging and
`hdc tconn <ip:port>`, then `hdc install`.

## 5. Test plan for a real watch

Run it on one round watch and one rectangular watch. Use a test Crossly account with at least three orders to
ship, one of them with a long title, and one unread message.

**Connect**

1. Fresh install. The app opens on Not connected. All four steps are readable and nothing is cut off.
2. Tap Enter token. All 36 keys are inside the screen and can be hit with a finger.
3. Type 8 characters, including one wrong key after `f`. The hint says the first 8 use only 0-9 and a-f.
4. Let the screen time out mid-token. Open the app again: Enter token still shows what was typed.
5. Finish with one wrong character. Tap OK: "Not accepted. Check each one." Fix it. Tap OK: Today opens.
6. Note how long typing took. This number decides how soon pairing by code is needed.

**Today**

7. The three numbers match the Crossly dashboard.
8. Close and reopen: the numbers appear at once, with "Updated ...", then refresh.
9. Turn the phone's network off. Refresh: the old numbers stay, with "Can't reach Crossly".
10. Create a token without `inbox:read` and connect with it: unread shows `--`, the rest load.

**Orders**

11. Orders to ship opens the list. Rows show SKU first, then titles fill in one by one.
12. Scroll with a finger and with the crown. The first and last rows can reach the middle of a round screen.
13. Open an order. Every row of the detail is readable. Back returns to the list without a long wait.
14. Leave the list open for five minutes and use the watch normally afterwards: no restart, no slowdown.
15. Watch for a crash on this screen. If it happens, lower `ORDERS_PER_STATUS` and `TITLES_PER_VISIT` in
    `common/config.js` and note the model.

**Dead token**

16. Delete the token in Crossly. Refresh on the watch: Not connected, with the line that the token no longer works.
17. Connect again, then Disconnect (two taps). Reopen the app: Not connected, and no old numbers anywhere.

**Region**

18. If a watch bought in Europe is at hand, or a GT 5 with an iPhone: confirm what Huawei states, that every
    request fails, and write down what "Europe" turned out to mean.

Record for each watch: model, firmware version, phone and its system, Huawei Health version, region of the HUAWEI
ID, and the result of each step. Add what you learn to PLATFORM-NOTES.md, section 11.
