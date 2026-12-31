# Changelog

## 0.1.1

- The package-level `suggestAccount(mcc, "SKR04")` now returns `undefined` when the mapped account is absent from the bundled SKR04 chart (currently MCCs 5817 and 5818).
- No substitute account is inferred. Other lookup results, SKR03 and custom `MCCMapper` instances are unchanged.
- The raw 2026.1 data and schemas are unchanged and still require accounting and provenance review. This is a defensive integrity fix, not a correction or certification of the underlying account data. See the [README data quality limitation](README.md#suggestaccountmcc-skr).

## 0.1.0

- Initial TypeScript package with SKR03/SKR04 lookups and MCC mapping.
