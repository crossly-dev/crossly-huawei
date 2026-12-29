# Changelog

All notable changes to Crossly for Huawei watches. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

Nothing has been released to AppGallery yet. Version 1.0.0 below is what the repository builds.

## [1.0.0] - not released

### Added

- Lite wearable app for HUAWEI WATCH GT 5, GT 6, GT 7 and WATCH FIT 4, FIT 5 (and their Pro models).
- Today: revenue for the last 30 days, orders to ship, unread messages, with the last-known numbers shown at once.
- Orders: the newest orders waiting to ship, with item title or SKU, price, marketplace and buyer.
- Order detail: the facts of one order, from what the list already loaded.
- Not connected: how to connect, and a keypad to type a read-only Personal Access Token.
- Loading, error and empty states, Refresh, and Disconnect.
- Round and rectangular layouts.
- Unit tests of the logic, the data layer and the pages, and static checks of the app, all run in CI.
- A real `hvigorw assembleHap` build (debug and release) in CI with Huawei's public command line tools.

### Known limits

- Not yet run on a real watch.
- Huawei blocks network requests from watch apps in Europe, and on a WATCH GT 5 or older paired with an iPhone.
- English only.
