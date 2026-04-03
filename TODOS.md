# TODOS — german-accounting v0.1.0

## P0 — Must ship with v0.1.0

- [ ] Scaffold TypeScript package (`package.json`, `tsconfig.json`, `tsup.config.ts`)
- [ ] `src/kontenrahmen.ts` — `Konto` interface + `Kontenrahmen` class (get, search, klasse, exists)
- [ ] `src/mcc.ts` — `MCCSuggestion`, `AccountSuggestion` + `MCCMapper` with MCC range expansion
- [ ] `src/index.ts` — export `SKR03`, `SKR04`, `suggestAccount`
- [ ] Bundle JSON data files into `src/data/` (skr03.json, skr04.json, mcc_skr_mapping.json)
- [ ] `schemas/skr03.schema.json` + `schemas/mcc_skr_mapping.schema.json`
- [ ] `tests/kontenrahmen.test.ts` (get, search, klasse, exists, edge cases)
- [ ] `tests/mcc.test.ts` (range lookup, exact lookup, SKR04 path, missing MCC → undefined)
- [ ] `tests/data_integrity.test.ts` (referential integrity: all MCC primary accounts exist in SKR03)
- [ ] `.github/workflows/ci.yml` (schema validation + Vitest on push/PR)
- [ ] `.github/PULL_REQUEST_TEMPLATE/mcc_mapping.md`
- [ ] README with `npm install german-accounting`, quick start, contribution guide

## P1 — npm publish automation

- [ ] `.github/workflows/publish.yml` — publish to npm on `v*` tag push
  - Run `npm pack --dry-run` to verify bundle includes JSON data
  - Confirm `files` array in `package.json` includes `dist/` and `src/data/`
  - Use `NPM_TOKEN` secret
  - Consider: also upload `skr03.json`, `skr04.json`, `mcc_skr_mapping.json` as GitHub Release artifacts for non-npm consumers

## P2 — v0.2 scope (do not implement now)

- [ ] DATEV EXTF export
- [ ] `Buchungssatz` model (use `Decimal`, not `float`, for `betrag`)
- [ ] Steuerschlüssel / BU-Schlüssel module
- [ ] GoBD validation
- [ ] `MCCMapper.mccsForAccount()` reverse lookup
- [ ] Full SKR04 dataset with its own `SKR04` singleton (beyond cross-references)
- [ ] Docs site
