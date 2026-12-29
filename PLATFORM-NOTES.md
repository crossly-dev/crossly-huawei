# Platform notes: Huawei watches

What we found out about putting a third-party app on Huawei watches, and what we decided because of it.
Researched on 2026-12-29. Every claim carries its source. Each is marked:

- **Official**: Huawei or OpenHarmony documentation.
- **Proven here**: something this repository's CI does on every push.
- **Community**: an open-source project or a forum post. Useful, not authoritative.
- **Not found**: we looked and found no statement. We do not guess.

How the Huawei pages were read: developer.huawei.com renders its documentation with JavaScript, so the text was
read from the same document service the pages load from. The URLs below are the normal page addresses. Nothing here
needed a Huawei account, and none was created.

## 1. Verdict

| Watches | Kind of app | Reachable by us today? | In this repository |
| --- | --- | --- | --- |
| WATCH GT 5, GT 5 Pro, GT 6, GT 6 Pro, GT 7, GT 7 Pro, WATCH FIT 4, FIT 4 Pro, FIT 5, FIT 5 Pro | Lite wearable (JS, FA model) | Yes, with two regional limits (below) | **Built.** Compiles to an installable package in CI. Not yet run on a real watch. |
| The same watches **in Europe**, and GT 5 or earlier **paired with an iPhone** | Lite wearable | Only through a relay in our phone app (Wear Engine). The watch cannot make network requests there. | App shows "Can't reach Crossly". Relay **specified, not built**: [docs/PHONE-COMPANION.md](docs/PHONE-COMPANION.md) |
| WATCH 5, WATCH Ultimate 2, Ultimate Design editions | Smart wearable (ArkTS, Stage model, API 18+) | Yes in principle: global distribution is open and the same CI toolchain builds ArkTS apps | **Not built.** It is a second app in another language. See section 9. |
| WATCH GT 2, GT 3, GT 4, WATCH FIT 2, FIT 3, WATCH D, D2 | Older lite wearable firmware | Not established. They are missing from Huawei's current device list and no source says the network API works on them. | Not targeted |
| WATCH 3, WATCH 4 (and Pro) | Legacy smart wearable (HarmonyOS 2 to 4) | No for new apps: the legacy release flow is for existing apps only | Not targeted |
| Band series | No third-party apps | No | Not targeted |

The two regional limits are Huawei's own statement, quoted in section 4. They matter: Europe is a large Huawei watch
market. The honest summary is that the app as built serves sellers outside Europe whose watch is paired with an
Android or Huawei phone (or a GT 6 or newer with an iPhone), and that reaching Europe needs the phone relay.

## 2. The watch landscape

**Two different operating systems share the Huawei watch name.**

- *Lite wearables* ("sports watches"): "Currently, HUAWEI WATCH GT series, Watch D series, and FIT series are
  available." Apps are HML, CSS and JavaScript on the FA model with a `config.json`. Official:
  <https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide>
- *Smart wearables*: "Currently, the main wearable products include WATCH 5, WATCH Ultimate 2, and the HUAWEI WATCH
  KIDS X series." Device type `wearable`: "Smart watch | wearable | Watch that provides the call feature." Official:
  <https://developer.huawei.com/consumer/en/doc/best-practices/bpta-smartwatch>,
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/module-configuration-file>

**Huawei's list of devices per API version** (Chinese only; the English page does not exist). Official:
<https://developer.huawei.com/consumer/cn/doc/harmonyos-releases/support-device> (updated 2026-12-25)

| API version | Smart wearable | Lite wearable |
| --- | --- | --- |
| 5.0.5 (17) | none | WATCH GT 5, GT 5 Pro |
| 5.1.0 (18) | WATCH 5 | WATCH FIT 4, FIT 4 Pro |
| 5.1.1 (19), 6.0.0 (20) | WATCH 5 | none listed |
| 6.0.1 (21) | WATCH 5, WATCH Ultimate 2, an Ultimate Design edition | none listed |
| 6.1.0 (23) | the above, plus kids X1 and X1 Pro | WATCH FIT 4, FIT 4 Pro, WATCH GT 6, GT 6 Pro |
| 6.1.1 (24) | an Ultimate Design edition, kids X1 and X1 Pro | WATCH FIT 5, FIT 5 Pro, WATCH GT 7, GT 7 Pro |

5.0.5 (17) is the oldest version on the page. GT 2, GT 3, GT 4, FIT 2, FIT 3, D, D2, the Band series, WATCH 3 and
WATCH 4 are not on it anywhere.

**How a user installs an app.**

- Smart wearables have AppGallery on the watch. Official (a non-China support page):
  <https://consumer.huawei.com/sg/support/content/en-gb16007003/>
- Lite wearables install from the Huawei Health phone app (Devices, then AppGallery). "If AppGallery isn't
  available on the device details screen of the Huawei Health app on your phone, this feature isn't supported."
  "The feature is not supported on HUAWEI WATCH GT 2 or HUAWEI WATCH GT 2e." "Only certain watch models support this
  feature when paired with an iPhone." Official: <https://consumer.huawei.com/ca/support/content/en-us16066729/>

**HarmonyOS 5 and 6 outside China.** Press reports say global units run it: WATCH 5 on HarmonyOS 5.1
(<https://www.techradar.com/health-fitness/smartwatches/huawei-watch-5-review>), global Ultimate 2 on HarmonyOS 6.1
(<https://www.huaweicentral.com/huawei-watch-ultimate-2-global-units-receive-harmonyos-6-1/>), global GT 5 on
HarmonyOS 6 (<https://the5krunner.com/2026/03/30/huawei-watch-gt-5-harmonyos-6/>). Reviewers consistently describe
the app catalogue outside China as very small. These are press sources, not Huawei statements.

**Old and new smart watches are separate ecosystems.** Huawei's Chinese support site says app data is not shared
between the new watches and WATCH 3 and 4. Official: <https://consumer.huawei.com/cn/support/content/zh-cn16053381/>.
The legacy release guide "applies only to the release of existing apps running on HarmonyOS 4.X or earlier
versions. By default, a newly created app is running on HarmonyOS 5.0 or later." Official:
<https://developer.huawei.com/consumer/en/doc/app/agc-help-harmonyos-releaseapp-non-next-0000002179322402>.
That a brand new WATCH 3 or 4 app is refused is our reading of that sentence, not a quote.

## 3. Lite wearable apps: language and structure

- **JavaScript only, FA model.** Official: "Lite wearable devices: Only the JS language is currently used for app
  development." <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/version-change-history-0000001133580285>.
  No source says ArkTS works on lite wearables.
- **A small JavaScript.** Official: "Lite wearables only support the following ECMAScript 6.0 syntax: let/const,
  arrow functions, class, default value, destructuring assignment, destructuring binding pattern, enhanced object
  initializer, for-of, rest parameter, template strings."
  <https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-arkui/arkui-js-lite/js-lite-framework-syntax-js.md>.
  Promise, async and Intl are not on that list, so this app uses none of them.
  **Proven here:** the build tools compile every page down to ES5, and CI fails if anything newer survives.
- **Project layout.** `entry/src/main/config.json` with `module.deviceType: ["liteWearable"]`; pages under
  `entry/src/main/js/MainAbility/pages/<name>/<name>.{hml,css,js}`; strings in `i18n/en-US.json`; `app.js`.
  Official: "The application home page is fixed to pages/index/index."
  <https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-arkui/arkui-js-lite/js-lite-framework-js-tag.md>
  **Proven here:** the lite wearable `config.json` schema rejects `module.package`, `module.name` and
  `module.mainAbility` (an early CI run failed on exactly that).
- **Components.** div, list, list-item, stack, swiper, chart, image, image-animator, input, marquee, picker-view,
  progress, qrcode, slider, switch, text, canvas. Official: the files under
  <https://github.com/openharmony/docs/tree/master/en/application-dev/reference/apis-arkui/arkui-js-lite>
- **Things that surprised us, all official (same folder):**
  - A `<text>` has a default width and height of 0. Every text needs an explicit size.
  - Only `router.replace` exists on lite wearables; `push` and `back` are for full devices. Opening a page
    destroys the one before it ("Open page B on page A: onHide() then onDestroy()"). So pages cannot share memory:
    this app passes an order to the detail page as page parameters and keeps lists in a cache file.
    <https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-arkui/js-apis-system-router.md>
  - Event handlers can take arguments (`@click="multiply(2)"`). **Proven here:** `onclick="openOrder($idx)"`
    inside a `for` compiles to `_vm.openOrder($idx, evt)`.
  - `@media screen and (round-screen: true)` exists, which is how the layouts differ between round and
    rectangular watches.
  - Images are turned into bitmaps at build time, so there are no remote images.
- **Screens** (community figures, no official table found): GT 4, GT 5, GT 6: 466 x 466 round; FIT 3, FIT 4,
  FIT 5 Pro: 408 x 480 rectangular. Huawei's own samples use 454 x 454.
- **Open-source lite wearable apps worth reading** (community):

  | Repository | Why |
  | --- | --- |
  | <https://github.com/ydbeggar/LiteHarmonyBrowser> | `@system.fetch` with a Bearer header on a real FIT 5 Pro; a device limits document |
  | <https://github.com/sdqw23/qiyuan-huaweiwatch-control> | Wear Engine messaging on both sides (watch and Android); a clean minimal project |
  | <https://github.com/lantianhcgp/elcton> | Building and signing from the command line; install error codes |
  | <https://github.com/Just1ceP4rtn3r/huawei-gt4-application> | Command-line build and debug signing for a GT 4 |
  | <https://github.com/maodou1145/NexusCheckin> | An on-watch keyboard; a token sent from a phone |
  | <https://github.com/AlanLinYu/huawei-lite-watch-development> | A written list of lite wearable constraints |
  | <https://github.com/mariusbalanuca/harmonyOs-litewearable-qrcode> | The qrcode component |

  For smart wearables (ArkTS): <https://github.com/Explore-In-HMOS/match-results-tracker> (ArcList, ArcButton,
  Stage model layout).

## 4. Network access from the watch

**The API exists on lite wearables.** `@system.fetch` belongs to `SystemCapability.Communication.NetStack`, and
that capability is in the lite wearable list, where "you can call these APIs directly without needing to perform a
canIUse() check beforehand". Official:
<https://github.com/openharmony/docs/blob/master/en/application-dev/reference/litewearable-syscap-list.md>,
<https://developer.huawei.com/consumer/en/doc/harmonyos-references/js-apis-system-fetch>

**Shape** (official, same page): `fetch.fetch({ url, data, header, method, responseType, success, fail, complete })`.
Methods "OPTIONS, GET, HEAD, POST, PUT, DELETE or TRACE". The response is `{ code, data, headers }`. "HTTPS is
supported by default." The page calls the module deprecated since API 6 for other device types, yet its JavaScript
example is a 454 px watch layout.

**Where it does not work.** Official, the FAQ "Size Limitations for Network Requests in Lite Wearables" in
<https://developer.huawei.com/consumer/en/doc/lite-wearable-guides/lite-wearable-bpta-guide>:

> Problem: The sports watch fails to initiate a fetch request.
> Cause:
> 1. If a WATCH GT 5 or earlier sports watch is paired with an iPhone, fetch requests cannot be initiated.
> 2. Sports watches in Europe cannot initiate fetch requests.
> 3. The fetch request carries too much data. For example, the request header size exceeds 2 KB, or the size of a
>    single data packet at the transport layer exceeds 7 KB.

What "Europe" means there (where the watch was sold, the region of the HUAWEI ID, or where the user stands) is
**not found**. This app's request header is about 200 bytes, far under 2 KB.

**A custom Authorization header works in practice.** Community: LiteHarmonyBrowser sends
`'Authorization': 'Bearer ' + key` with `@system.fetch` on a FIT 5 Pro and declares `ohos.permission.INTERNET`.
Its author measured a single response of over 1.3 MB arriving, at about 45 KB per second.

**Not found:** how the request travels (through the paired phone and Huawei Health, or the watch's own radio), a
minimum Huawei Health version, a list of models or firmware where fetch works, a timeout, a response size limit, or
whether `ohos.permission.INTERNET` is required on lite wearables. We declare the permission because the one working
example does. The app also runs its own 40 second watchdog per request.

**The alternative: Wear Engine.** Huawei's kit for messages between a watch app and a phone app. It is the only
route to data where fetch is blocked, and it needs a Huawei-specific part inside our own phone app. Details and the
exact work are in [docs/PHONE-COMPANION.md](docs/PHONE-COMPANION.md). The facts that shaped the decision:

- Access must be applied for, per phone app: "Generally, the approval process may take one to two weeks".
  "Individual developers can only apply for basic device information and message notification permissions";
  app-to-app messages are open to "Individual and enterprise developers". Official:
  <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/applying-wearengine-0000001050777982>,
  <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/service-introduction-0000000000018585>
- It is offered in a list of countries that includes Canada, the United Kingdom, Germany and Japan. **The United
  States is not on the list.** Official:
  <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/region-0000001057130266>
- A message is at most 1 KB on lite wearables, and the watch app must be in the foreground to receive one. Official:
  <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/send-message-0000001052460491>,
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/wearengine_faq-6>
- There is an Android SDK (`com.huawei.hms:wearengine`, needs the Huawei Health app, and HMS Core on non-Huawei
  phones) and an iOS SDK. No React Native wrapper was found.

## 5. Storage, and getting a token onto the watch

- `@system.storage`: get, set, clear, delete. A value's "length must be less than 128 bytes". Official:
  <https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-arkdata/js-apis-system-storage.md>.
  A Crossly token is 58 characters, so it fits one value. **Proven here:** a unit test holds that line.
- `@system.file`: text files under `internal://app/`, private to the app and deleted with it. Official:
  <https://github.com/openharmony/docs/blob/master/en/application-dev/reference/apis-core-file-kit/js-apis-system-file.md>.
  Community: many file calls in quick succession crash real devices, so the app writes its one cache file rarely.
- **No secure storage for lite wearable JavaScript was found.** The token is stored as any app value: private to
  the app, not encrypted by us. It is a read-only token that the seller can revoke at any time.
- **Text input.** The HarmonyOS reference lists an `input` of type text whose "text input screen can only be
  started on real devices that support input methods". Community reports disagree by model: one FIT 5 Pro app uses
  a system keyboard (which lacks some characters), another project found no system keyboard and shipped its own.
  **Decision:** the app brings its own keypad. The seller types the 40 characters of a token that vary (0-9 and
  a-z); the fixed parts are added by the app. Nothing depends on the device having a keyboard.
- **Better ways to connect, not built:** a phone companion that hands the token over (Wear Engine, section 4), and
  pairing by a short code shown on the watch ([docs/PAIRING-BY-CODE.md](docs/PAIRING-BY-CODE.md)). A settings page
  for third-party apps inside Huawei Health: **not found**.

## 6. Memory and size

No official figure for the JavaScript heap, the largest file or the largest package was found. What exists:

- Community: 715,000 bytes of JavaScript heap on a FIT 5 Pro; a compiled page file must stay under about 112 KB
  ("120 KB or more does not install"). <https://github.com/ydbeggar/LiteHarmonyBrowser>
- Community, from a simulator and never run on a watch: "Huawei's lite watches refuse any code file over 48 KB and
  give an app very little memory." <https://github.com/DuarteSantos8/openGym/pull/1565>
- Official, the store limit: "20 MB for sports watches".
  <https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-prepare-0000002306311921>

What we did about it:

- **Proven here:** the largest page bundle of the release build is about 31 KB, and CI fails above 48 KB.
- Requests run one at a time, never in parallel.
- The Orders screen asks for 4 orders per status (the Wear OS app asks for 15) and fetches at most 6 listing
  titles per visit, because an order row and a listing are large JSON documents that the watch must parse whole.
  Both numbers are in `common/config.js`. They are cautious guesses until someone measures on a real watch.

## 7. Tooling, and what CI can really do

- **DevEco Studio** is the IDE. The current release at the time of writing is 26.0.1 (press reports).
- **Command Line Tools for HarmonyOS** carry `hvigorw` (build), `ohpm` (packages), `codelinter` and the SDK.
  Huawei's download page asks for a login, but Huawei's own public mirror serves version 5.1.0.840 with no account:
  `https://repo.huaweicloud.com/harmonyos/ohpm/5.1.0/commandline-tools-linux-x64-5.1.0.840.zip` (2.0 GB, SHA-256
  `1dcefa4741dc289277560b2802040e0c45b433898d8db453d711d5376e0478f1`). Nothing newer than 5.1.0 is on that mirror.
  Newer versions exist only as a third-party republication (<https://github.com/ErBWs/ohos-sdk>), which we chose
  not to depend on.
- **Proven here:** on a stock `ubuntu-latest` GitHub runner, with that archive and nothing else, `hvigorw
  assembleHap` builds this lite wearable app in debug and release mode in about six seconds each and produces
  `entry-default-unsigned.hap`. No Huawei account, no login, no signing material.
- **Signing.** Without a signing config the build skips signing and names the output `...-unsigned.hap`
  (**proven here**). A real watch refuses an unsigned package: "if the pushed HAP is not signed, the installation
  will fail". A debug certificate and a profile that lists the test watch come from AppGallery Connect, as does the
  release certificate. Official:
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-command-line-building-app>,
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-signing-manual>. So CI can build, and only the
  account owner can produce something a watch will install.
- **Compatibility level.** The package is built with the 5.1.0 SDK and declares compatible API 17 (5.0.5), the
  level of the oldest watch on Huawei's list (GT 5).
- **Unit tests.** Huawei's own runner does not work in Linux CI: for `hvigorw test`, "The command cannot be
  executed on Linux." Official: <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-local-test>.
  Instrumented tests need a device. So the logic is plain JavaScript tested with Node's built-in runner, and the
  pages run in the tests against stand-ins for the watch modules.
- **Previewer and emulator.** DevEco Studio's Previewer shows lite wearable pages on a desktop. The Linux SDK ships
  no lite wearable simulator binary. The emulator covers smart wearables, not lite ones, and its command-line image
  download is "available only in the Chinese mainland". Official:
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-emulator-devicetype>,
  <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/ide-commandline-emulator>. Nothing usable headless.
- **Installing on a real lite wearable.** Official: "Running a HarmonyOS app/service on a lite wearable relies on
  the Huawei Health and DevEco Assistant apps on Huawei phones of the version earlier than HarmonyOS 5." and "Lite
  wearables cannot connect to DevEco Studio." (lite wearable guide, section 2 link). Since DevEco Studio 26.0.1
  there is also a direct push to newer watches where "only manual signing is supported". Either way a Huawei phone
  or a current DevEco Studio, a developer account and a signed package are needed.

## 8. Distribution

- **Watch apps are the one kind of HarmonyOS app that can be released worldwide.** Official: "Currently, only apps
  running on smart watches and sports watches can be distributed to countries/regions outside the Chinese mainland.
  Therefore, select Smart watch or Sports watch."
  <https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-devicetype-0000002271592112>
- **Accounts.** "HUAWEI Developers supports two types of developers: enterprise developers and individual
  developers." Individuals verify with an identity document and a bank document; companies with a DUNS number or a
  business licence. The United States is listed for registration and verification of both kinds. Official:
  <https://developer.huawei.com/consumer/en/doc/start/registration-and-verification-0000001053628148>,
  <https://developer.huawei.com/consumer/en/doc/start/ibca-0000001062388135>,
  <https://developer.huawei.com/consumer/en/doc/start/atpopb-0000001062836624>,
  <https://developer.huawei.com/consumer/en/doc/start/scenterprise-0000001055314897> (table dated 2022)
- **A possible gate.** One Wear Engine page (2025) says an account that has "not been invited to use
  HarmonyOS-related services" can develop but not release, and tells developers to write to agconnect@huawei.com.
  The current release guides do not repeat it. Whether the console still enforces it: **not found**; only the
  account owner can find out. <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/app-release-0000001051058047>
- **Review.** "App review generally takes 3-5 working days." <https://developer.huawei.com/consumer/en/doc/app/50106>
- **Privacy.** "When releasing an app, you must provide a privacy policy", as a URL, plus a URL where users
  exercise their data rights.
  <https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-privacy-state-0000002278878296>
- **Assets for watches.** Icon 216 x 216 (or 1024 x 1024) PNG; 4 to 8 screenshots, 840 x 840, 1:1. "Sports watches
  and smart watches share the same assets".
  <https://developer.huawei.com/consumer/en/doc/app/agc-help-app-visual-asset-spec-0000002277607976>
- **China-only paperwork** (software copyright certificate, ICP filing) is not required when mainland China is not
  among the release regions.
  <https://developer.huawei.com/consumer/en/doc/app/agc-help-release-app-copyright-0000002278981450>
- **Lite wearable apps are not distributed differently.** They go through the same AppGallery Connect with device
  type "Sports watch", and "AppGallery distributes the app to the square and round lite wearables based on the
  distroFilter attribute". No source says the Huawei Health app market is partner-only; in practice its catalogue
  is small.
- **Not found:** any first-hand account from 2025 or 2026 of a developer outside China completing a Huawei watch
  release.

The steps the account owner must take are in [STORE.md](STORE.md).

## 9. Smart wearables (WATCH 5, Ultimate 2): why not in this version

They are reachable. The model is ArkTS with the Stage model (`module.json5`, `deviceTypes: ["wearable"]`), API 18
or later, with `@kit.NetworkKit` for HTTP (permission `ohos.permission.INTERNET`), Preferences and Asset Store for
storage, and round-screen components (`ArcList`, `ArcButton`, crown events) "supported since API version 18".
Official: <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/module-configuration-file>. A public
project built a HarmonyOS ArkTS package on a hosted GitHub runner on 2026-12-28
(<https://github.com/ErBWs/Kazumi/actions/runs/52302441071>), so CI is feasible there too.

It is not built because it shares nothing with the lite wearable app but the logic: a second user interface in a
second language, for a much smaller group of watches. The pure logic here (`common/lib`) is written to port
directly. Not verified for smart wearables: an on-watch keyboard for `TextInput`, and whether the Europe fetch
limit applies (the FAQ speaks of sports watches only).

## 10. Decisions, in one place

1. **Target lite wearables first**, compatible API 17: the GT and FIT watches are most of what Huawei sells.
2. **The watch calls the Crossly API itself** over HTTPS with `@system.fetch`. No fake transport: where Huawei
   blocks fetch, the app says it cannot reach Crossly.
3. **All data access goes through one interface** (`common/data/provider.js`), so a Wear Engine relay can be added
   without touching a screen.
4. **The seller connects by typing a read-only token on the app's own keypad.** Clumsy, but it works today on every
   target watch with nothing else installed. Two better routes are specified for later.
5. **Small and sequential:** one request at a time, short lists, page bundles under 48 KB.
6. **CI does the real build** with Huawei's public tools, plus unit tests and static checks that need no Huawei
   tooling.

## 11. Still unknown or untested

- The app has never run on a real watch or in the Previewer. Layout, scrolling, memory use and fetch behaviour on
  hardware are unverified.
- What "Europe" means in Huawei's fetch limit, and how fetch travels.
- Whether fetch works on lite wearables older than the GT 5.
- Whether `ohos.permission.INTERNET` is needed, and whether a User-Agent header is passed through.
- Real memory limits per model. The order and title limits are guesses.
- Whether a new overseas account can release without an invitation, and whether AppGallery accepts a package built
  with the 5.1.0 tools at compatible API 17.
- The launcher icon size a lite wearable expects (114 x 114 is from one community project).
