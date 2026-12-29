# Phone companion (Huawei Wear Engine)

**Status: specified, not built.** No code for this exists, on the watch or in the Crossly phone app. This document
says exactly what would have to be made.

## Why it would be needed

1. **Europe, and a WATCH GT 5 or older paired with an iPhone.** Huawei states that watch apps cannot make network
   requests there (see [PLATFORM-NOTES.md](../PLATFORM-NOTES.md), section 4). The only way to get data onto those
   watches is for our phone app to fetch it and pass it over Bluetooth through Huawei's Wear Engine.
2. **A better way to connect everywhere.** The phone app could hand the watch its token, as the Wear OS app does,
   so nobody types 40 characters.

These are two sizes of the same work. Part A (hand over the token) is small. Part B (relay the data) is larger and
is what Europe needs.

## What Wear Engine is

Huawei's kit for messages between an app on a Huawei watch and an app on the paired phone. The phone app talks to
the Huawei Health app, which talks to the watch.

| Fact | Source |
| --- | --- |
| Android SDK: Maven repository `https://developer.huawei.com/repo/`, artifact `com.huawei.hms:wearengine` (5.0.3.304 is the latest listed, 2025-07-04, needs Huawei Health 14.0.12.310 or later). `minSdkVersion 23`. The phone needs the Huawei Health app; "For non-Huawei phones, HMS Core (APK) is also required". | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/integrating-phone-sdk-0000001051137958>, <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/version-change-history-0000001086350238> |
| iOS SDK: `WearEngineSDK.framework`, iOS 13 or later. | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/integrated-sdk-ios-0000001921071177> |
| Watch side (lite wearable): Huawei's `wearengine.js` is copied into the project. `P2pClient` with `setPeerPkgName`, `setPeerFingerPrint`, `ping`, `send`, `registerReceiver`, `unregisterReceiver`. | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/integrating-fitnesstwatch-sdk-0000001052859174> |
| "The maximum size of a message is 1 KB" on lite wearables. | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/send-message-0000001052460491> |
| The two apps find each other by package name and by the SHA-256 fingerprint of the phone app's signing certificate. | same pages |
| A message is not delivered when "The lite wearable app is not running in the foreground" (error 206). | <https://developer.huawei.com/consumer/en/doc/harmonyos-guides/wearengine_faq-6> |
| The phone app must apply for Wear Engine access in AppGallery Connect: "the approval process may take one to two weeks". App-to-app messages are open to individual and enterprise developers. | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/applying-wearengine-0000001050777982> |
| Supported countries include Canada, the United Kingdom, Germany and Japan. The United States is not listed. | <https://developer.huawei.com/consumer/en/doc/connectivity-Guides/region-0000001057130266> |
| No React Native or Expo wrapper was found. | search of GitHub and npm, 2026-12-29 |

Class and method names above are from Huawei's guides. Check them against the SDK version that is actually
integrated before writing code.

## Phone side: where it would live

The Crossly seller app is React Native with Expo. The Wear OS link is an Expo native module in that app
(`crossly-watch-link`). The Huawei link would be a sibling: an Expo module named `crossly-huawei-link`, Android
first.

```
modules/crossly-huawei-link/
  index.ts                         isHuaweiWatchAvailable(), sendCredential(json), clearCredential(), startRelay(), stopRelay()
  android/build.gradle             maven { url 'https://developer.huawei.com/repo/' }; implementation 'com.huawei.hms:wearengine:<version>'
  android/.../CrosslyHuaweiLinkModule.kt
  ios/                             later: WearEngineSDK.framework
```

Android steps, in order (names from Huawei's Android guide):

1. `HiWear.getDeviceClient(context).hasAvailableDevices()`: is Huawei Health installed with a watch?
2. `HiWear.getAuthClient(context).requestPermission(..., Permission.DEVICE_MANAGER)`: the user approves once, in a
   Huawei Health screen.
3. `getBondedDevices()`, pick the connected one.
4. `HiWear.getP2pClient(context)`, then `setPeerPkgName("net.crossly.watch")` and `setPeerFingerPrint(<fingerprint
   of the watch app's signing certificate>)`.
5. `ping(device, callback)`: is Crossly installed on the watch (205) or not (204)?
6. `send(device, message, callback)` and `registerReceiver(device, receiver)`.

The module must not be included in builds for stores where the Huawei Maven artifact is unwanted without a
decision: it adds a Huawei SDK to the Android app. An Expo config plugin can keep it optional.

Account work for the owner, before any of this can run: a Huawei developer account, the phone app registered in
AppGallery Connect with its package name and signing fingerprint, and a Wear Engine access application for it.

## Messages

JSON text, UTF-8, each at most 1 KB. Every message has `v` (protocol version, 1) and `t` (type).

### Part A: hand over the token

| Direction | Message | Meaning |
| --- | --- | --- |
| watch to phone | `{"v":1,"t":"hello"}` | Sent when the Not connected screen opens. "Do you have a credential for me?" |
| phone to watch | `{"v":1,"t":"credential","token":"crossly_pat_live_...","account":"Ada's shop"}` | A read-only token the phone app created for the watch (scopes `analytics:read`, `orders:read`, `inbox:read`, `listings:read`). About 120 bytes. |
| phone to watch | `{"v":1,"t":"disconnect"}` | The seller signed out or removed the watch. |
| watch to phone | `{"v":1,"t":"ack","of":"credential"}` | Stored. |

Watch side: a second credential source next to the keypad. The Not connected page registers a receiver, sends
`hello`, and on `credential` validates the token with `common/lib/token.js`, checks it with Crossly, and stores it
with `common/data/store.js`. Everything after that is unchanged: the watch calls the API itself.

Because a lite wearable app only receives while it is in the foreground, the phone app sends the credential when
the watch says `hello`, not when the seller signs in.

### Part B: relay the data (Europe)

A second provider behind the existing interface in `common/data/provider.js`:

```
get(segments, query, done)   ->   done(failure, body)
```

`createRelayProvider({ p2p })` sends the request to the phone and assembles the answer:

| Direction | Message |
| --- | --- |
| watch to phone | `{"v":1,"t":"get","id":7,"p":"orders/counts","q":""}` |
| phone to watch | `{"v":1,"t":"res","id":7,"s":200,"n":3,"i":0,"d":"...first 800 characters of the body..."}` then `i` 1 and 2 |
| phone to watch | `{"v":1,"t":"res","id":7,"s":401,"n":0}` for a failure, with the HTTP status in `s` (0 when the phone has no network) |

Rules:

- The phone only serves the fixed list of read paths this app uses. It is not a general proxy.
- The phone **shrinks** each response before sending: for orders it keeps only the fields listed in
  `common/lib/model.js`, and it can add each order's title itself. A reduced order is about 250 bytes, so a list of
  12 is about four messages instead of about fifty.
- The watch applies the same parsing (`common/lib/model.js`) and the same failure mapping (`common/lib/errors.js`)
  to a relayed body as to a fetched one.
- The token never reaches the watch in this mode. The phone app uses its own signed-in session.
- A request with no complete answer after 40 seconds is a network failure, as today.

Choosing the provider: at start the app tries the relay when a phone app answers `ping`, and otherwise uses HTTP.
That choice lives in `common/data/session.js`, the only file that would change besides the new provider and the
Not connected page.

## What it costs

| Piece | Size |
| --- | --- |
| Expo module, Android (Part A) | Small: one Kotlin file, about the size of the Wear OS link module |
| Watch side Part A | Small: one receiver on the Not connected page |
| Relay on the phone (Part B) | Medium: a background-safe request handler, response reduction, chunking |
| Relay provider on the watch (Part B) | Medium: chunk assembly, timeouts, tests with a fake P2P client |
| iOS | Unknown until the iOS SDK is tried in an Expo build |
| Account work | Developer account, AppGallery Connect app records, Wear Engine application (one to two weeks) |

## Open questions

- Whether Huawei's `wearengine.js` may be committed to a public repository (its licence was not checked).
- Whether Wear Engine messaging itself works for watches in Europe. The country list includes European countries,
  which suggests it does, but no source says so in those words.
- Whether an Android phone without Google or Huawei services pre-installed can complete the Huawei Health
  permission screen.
