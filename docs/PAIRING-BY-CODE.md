# Pairing by code

**Status: specified, not built.** Nothing in the app implements this. It is the recommended next step for
connecting, because typing 40 characters on a watch is the weakest part of version 1.

## The idea

The watch shows a short code and a QR code. The seller opens a link on the phone, signs in to Crossly, checks the
code and approves. The watch receives its own access a few seconds later. Nobody types a token.

This is the OAuth 2.0 Device Authorization Grant ([RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)). Crossly's
sign-in server already advertises it in its public metadata
(<https://crossly.net/.well-known/oauth-authorization-server>):

- `device_authorization_endpoint`: `https://crossly.net/atlas/oauth2/device_authorization`
- `token_endpoint`: `https://crossly.net/atlas/oauth2/token`
- `grant_types_supported` includes `urn:ietf:params:oauth:grant-type:device_code` and `refresh_token`
- `scopes_supported` includes `analytics:read`, `orders:read`, `inbox:read`, `listings:read` and `offline_access`
- `token_endpoint_auth_methods_supported` includes `none` (a public client, which is what a watch is)

The Crossly API accepts such tokens: its OpenAPI description says a request may carry "a personal access token"
or "a seller OAuth access token from Crossly sign-in".

That the endpoints are advertised is all we verified. We did not call them: there is no client to call them with.

## What is needed before it can be built

1. **A registered public OAuth client for the watch**, created by a Crossly admin: no secret, device code grant
   and refresh token grant allowed, scopes limited to the four read scopes plus `offline_access`. Its client id is
   not a secret and would go in `common/config.js`.
2. **A check of the user code format.** A watch can show about 9 large characters on one line. The server must
   issue short codes (RFC 8628 suggests 8 letters).
3. **A decision on token lifetime.** The watch must store a refresh token and renew the access token itself.

## Watch side, when built

| Step | Detail |
| --- | --- |
| Start | `POST device_authorization_endpoint`, form encoded: `client_id`, `scope`. `@system.fetch` sends an object as `application/x-www-form-urlencoded` by default. |
| Show | `user_code` as text, and `verification_uri_complete` in the `qrcode` component (it takes up to 256 characters). |
| Poll | `POST token_endpoint` with `grant_type=urn:ietf:params:oauth:grant-type:device_code`, `device_code`, `client_id`, every `interval` seconds. Handle `authorization_pending`, `slow_down`, `access_denied`, `expired_token`. |
| Store | Access and refresh tokens are longer than the 127 byte limit of one `@system.storage` value, so they go in a file under `internal://app/`. |
| Use | A new credential kind next to the Personal Access Token in `common/data/store.js`. On a 401, refresh once, then retry; if the refresh fails, return to Not connected. |
| Limits | Huawei caps a request header at 2 KB. The access token travels in a header, so its size must be checked against that cap before anything else is built. |

The screens, the API client and the provider interface do not change: only where the bearer token comes from.

## Why it is not built now

- No client id exists, and creating one is an account action for a Crossly admin.
- Without a client the flow cannot be exercised even once, and an untested sign-in flow is worse than none.
- The header size limit may rule it out for long access tokens. That needs one measurement first.

This route does not help in Europe: it still needs the watch to make network requests.
