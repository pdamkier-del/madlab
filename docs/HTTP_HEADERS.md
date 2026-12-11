# HTTP response headers · existing synthetic Render site

Configured11December2026 through Render Dashboard > madlab-household-test > Headers, normal UI. Existing site/workspace, no new service/payment/upgrade; autoDeploy remains off. Three rules, each Request Path `/*`:

| Header | Value |
|---|---|
| Content-Security-Policy | `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://*.supabase.co; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'` |
| X-Frame-Options | `DENY` |
| Referrer-Policy | `no-referrer` |

Before: all three were absent in actual responses; `X-Content-Type-Options: nosniff` already existed and remains. After: direct HTTPS response read confirms all values. CSP matches the current index.html meta policy with the header-only `frame-ancestors 'none'` addition. Keep both policies aligned when changing allowed asset/API origins. No camera/file-input permissions were disabled.

Full94 actual authenticated HTTPS/shared-browser regression passed again after configuring these headers on frontend a91617eeb14c43726799fd6d948113148367c373 / backend18 / sha256:301a0927725981342a9ac5b9ed77af822bd743496da425d95e5c534f0a4628ce. This verifies app/login/sync compatibility and header delivery; no separate iframe/browser-engine matrix is claimed. It does not accept private origin/CORS narrowing, cache/trusted-device/logout policy, private Auth/recovery/onboarding, physical021, long-term R06 operation or production data.

Rollback: in the same Headers page delete only these three named rules and Save Changes. That restores the prior meta-only policy and prior response values; preserve existing platform headers and all other service settings. No source, database state, credentials or savegames are affected. If rollback is needed, record it and rerun the affected browser checks; do not silently claim the hardening remains in effect.
