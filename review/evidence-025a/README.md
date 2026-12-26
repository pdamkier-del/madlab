# MADLAB-025a · local release rehearsal, 2026-12-26

Previous synthetic hosted source from the handoff was 8de3888a5e9de8e3f887f84ecfeebdca58c1d31c. It is an ancestor of the local [PR 55](https://github.com/pdamkier-del/madlab/pull/55) candidate by 33 commits. Candidate 2f805d54867b8d4c1491bd62ba1a2b0c8375eb17 changes only STATUS.md after accepted code 3ddf946f5f264ec3485405924e4700cca3dbbbae. [Candidate CI](https://github.com/pdamkier-del/madlab/actions/runs/52012704091) succeeded. The new rehearsal is a manual local check outside that workflow.

Compared main 5f4edf6abb0d73421fe3c5ce1e97890678c2485e with that candidate using git rev-list --left-right --count and git diff --name-only from merge base 49473734e8bd9d5d397ad71b4589a3e43c4d8309. Main has 11 unique commits touching only STATUS.md and review/OFFER_ADAPTER_PREPARATION.md. Candidate has 72 unique commits. Reconcile documentation before any future release.

## Reproduce from a checkout containing both commits

Use Node 24, Playwright and local Chromium. Run from the repository root with clean disposable worktrees. Each build uses its own scripts/build-static.mjs to stamp version.json and sw.js.

```sh
set -eu
tmp=$(mktemp -d)
git worktree add --detach "$tmp/old" 8de3888a5e9de8e3f887f84ecfeebdca58c1d31c
git worktree add --detach "$tmp/new" 2f805d54867b8d4c1491bd62ba1a2b0c8375eb17
for dir in "$tmp/old" "$tmp/new"; do
  (cd "$dir" && node scripts/build-static.mjs && node scripts/fingerprint-backend.mjs --check)
done
CHROMIUM=/usr/bin/chromium node tests/release-025a.cjs "$tmp/old/public" "$tmp/new/public"
```

[Worker hashes and results](rehearsal.log) use Playwright 1.62.1 and Chromium 156.0.8078.79 on loopback /madlab/#i-dag. Backend fingerprints passed separately with SHA-256 c18a12aad7f4cb23efaf0c9612bee778b8ecceee0f8408be1d0efb8c6c12a27b (old) and 489b492a75ee78623a6bac614e124dc29b2d4833b8031d968becd37326b4a74e (candidate). This verifies source fingerprints only.

## Recovery boundary

Use the visible update action at 390×844 and 1440×1000. Confirm four meals, purchase, cook one and add a manual item using the old UI. Compare raw storage across offline reloads and downloaded backups across upgrade. Verify Goma stays disconnected. Save a candidate-only note. Require lossless old decoding of the edited export before switching back. On mismatch stop, retain both exports and the newer state, and use a compatible reader. Restoring the pre-upgrade file loses later edits, so only restore into an empty isolated profile and compare first. The restore revision starts at 1.

Probe unsupported version 3 both as a file against populated storage and as existing storage on launch. Require rejection with unchanged bytes and recovery on the weekly entry route. The household route has a separate account view when storage is unreadable. This checks one v2 household and an unsupported version marker. No guarantee for arbitrary candidate-only commands or future same-version fields. No live endpoint, authenticated sync, physical phones, production rollback or deployment tested. MADLAB-021 and MADLAB-025 remain gated.

## Other local checks

- [npm test summary](unit-summary.log) after fetching missing fixture commits 9a348bea86a8766536cbdc0bd07477aa081cab51 and 2aa5e6ee0e0e1785bb386892f57916eebc954ce2 that caused two initial failures. All 292 passed.
- python3 -m unittest discover -s tests -p '*_test.py' passed 3 tests. node review/goma-coverage-oracle.mjs reported 23 passes.
- [Existing PWA log](pwa.log) from CHROMIUM=/usr/bin/chromium MADLAB_PREVIOUS_REF=a91617eeb14c43726799fd6d948113148367c373 node tests/pwa.cjs. Its older baseline covers failed install and two tabs separately.
