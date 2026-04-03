# german-accounting

Machine-readable SKR03/SKR04 chart of accounts with MCC-to-account mapping for German SME accounting.

The first open source dataset that treats German accounting data as a language-agnostic product. Any developer — TypeScript, Python, Go, Rust — can consume the JSON files directly. The MCC-to-SKR mapping with confidence levels and alternatives doesn't exist anywhere else in open source.

## Install

```bash
npm install german-accounting
```

Or consume the JSON files directly from [GitHub Releases](https://github.com/german-accounting/german-accounting/releases) — no Node required.

## Quick start

```typescript
import { SKR03, SKR04, suggestAccount } from "german-accounting";

// Look up an account by number
const konto = SKR03.get("4650");
// { konto: "4650", name: "Bewirtungskosten", klasse: 4, typ: "aufwand", ... }

// Get an account suggestion for a transaction
const suggestion = suggestAccount("5812");
// {
//   mcc: "5812",
//   mcc_name: "Eating Places, Restaurants",
//   primary: { konto: "4650", confidence: "high", condition: null },
//   alternatives: [{ konto: "1800", condition: "If private meal" }],
//   needs_beleg: true,
//   ust_abzug: true
// }

// SaaS subscriptions (GitHub, Slack, Notion, etc.)
const saas = suggestAccount("5817");
// { primary: { konto: "4969" /* Software-Nutzungsrechte */, confidence: "high" }, ... }

// Target SKR04 instead
const skr04 = suggestAccount("5812", "SKR04");
// { primary: { konto: "6640", name: null, confidence: "high" }, alternatives: [] }

// Search accounts by name
const reisekosten = SKR03.search("Reisekosten");
// All accounts matching "Reisekosten" (case-insensitive)

// All Klasse 4 expense accounts
const expenses = SKR03.klasse(4);

// Check if an account exists
SKR03.exists("4650"); // true
SKR03.exists("9999"); // false
```

## API

### `SKR03` / `SKR04`

Pre-loaded `Kontenrahmen` instances. Both are singletons loaded at import time.

```typescript
SKR03.get(konto: string): Konto | undefined
SKR03.search(query: string): readonly Konto[]   // case-insensitive substring
SKR03.klasse(k: number): readonly Konto[]
SKR03.exists(konto: string): boolean
SKR03.size: number
```

### `suggestAccount(mcc, skr?)`

```typescript
suggestAccount(mcc: string, skr?: "SKR03" | "SKR04"): MCCSuggestion | undefined
```

Returns `undefined` if the MCC is not in the dataset. MCC range entries (airlines `3000-3350`, hotels `3351-3500`, car rentals `3501-3999`) are expanded at load time, so any code in those ranges resolves correctly.

### Types

```typescript
interface Konto {
  konto: string;           // "4650"
  name: string;            // "Bewirtungskosten"
  klasse: number;          // 4
  typ: "aufwand" | "ertrag" | "aktiv" | "passiv";
  gruppe: string;
  untergruppe?: string;
  ust_relevant: boolean;
  steuerschluessel: readonly number[];
  skr04?: string | null;   // cross-reference (SKR03 only)
  skr03?: string | null;   // back-reference (SKR04 only)
  notes?: string | null;
}

interface MCCSuggestion {
  mcc: string;
  mcc_name: string;
  category: string;
  primary: AccountSuggestion;
  alternatives: readonly AccountSuggestion[];
  needs_beleg: boolean;
  ust_abzug: boolean;
  notes: string | null;
}

interface AccountSuggestion {
  konto: string;
  name: string | null;
  confidence: "high" | "medium" | "low";
  condition: string | null;
}
```

## Data

The JSON files are the primary product. They live in `src/data/` and are published as GitHub Release artifacts on every version tag.

| File | Description |
|------|-------------|
| `skr03.json` | 289 SKR03 accounts with enriched metadata |
| `skr04.json` | 254 SKR04 accounts derived from SKR03 cross-references |
| `mcc_skr_mapping.json` | 230 MCC-to-SKR mappings (incl. digital goods 5815-5818, hotel range 3351-3500) |

Formal JSON Schemas are in `schemas/`. CI validates all data files against the schemas on every push.

## Contributing MCC mappings

1. Edit `src/data/mcc_skr_mapping.json` — add or modify an entry. Required fields: `mcc`, `mcc_name`, `category`, `skr03.primary`, `skr03.confidence`, `skr04_primary`, `needs_beleg`, `ust_abzug`.
2. Run `npm test` to verify referential integrity (all account numbers resolve, schema validates).
3. Submit a PR using the [MCC mapping template](.github/PULL_REQUEST_TEMPLATE/mcc_mapping.md).

CI will block any PR where a referenced account number doesn't exist in `skr03.json`.

## License

MIT — code and data.
