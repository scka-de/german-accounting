# german-accounting — Library Specification

## Overview

`german-accounting` is a Python library that provides structured data and utilities for German accounting (Buchhaltung). It covers Standardkontenrahmen (SKR03, SKR04), MCC-to-account mapping, DATEV EXTF export, and GoBD validation — everything a developer needs to build accounting-aware applications for the German market.

## Installation

```bash
pip install german-accounting
```

## Package Name

- PyPI: `german-accounting`
- Import: `german_accounting`

## Python Version

- Minimum: Python 3.10
- Target: Python 3.12+

## Dependencies

- Minimal core: zero external dependencies (data + pure Python logic)
- Optional: `pydantic` for strict validation mode
- Dev: `pytest`, `ruff`, `mypy`

## Project Structure

```
german-accounting/
├── pyproject.toml
├── README.md
├── LICENSE                     # MIT
├── CHANGELOG.md
├── src/
│   └── german_accounting/
│       ├── __init__.py
│       ├── kontenrahmen/
│       │   ├── __init__.py
│       │   ├── base.py         # Konto, Kontenrahmen classes
│       │   ├── skr03.py        # SKR03 accessor
│       │   ├── skr04.py        # SKR04 accessor
│       │   └── data/
│       │       ├── skr03.json
│       │       ├── skr04.json
│       │       └── skr03_skr04_mapping.json
│       ├── mcc/
│       │   ├── __init__.py
│       │   ├── mapper.py       # MCC-to-SKR mapping logic
│       │   └── data/
│       │       └── mcc_skr_mapping.json
│       ├── datev/
│       │   ├── __init__.py
│       │   ├── extf.py         # EXTF writer/reader
│       │   ├── buchung.py      # Buchungssatz model
│       │   └── validation.py   # EXTF format validation
│       ├── tax/
│       │   ├── __init__.py
│       │   ├── steuerschluessel.py  # BU-Schlüssel / tax codes
│       │   └── ust.py               # USt rates and logic
│       └── validation/
│           ├── __init__.py
│           └── gobd.py         # GoBD compliance checks
├── tests/
│   ├── test_kontenrahmen.py
│   ├── test_mcc.py
│   ├── test_datev.py
│   ├── test_tax.py
│   └── test_validation.py
└── docs/
    ├── quickstart.md
    ├── kontenrahmen.md
    ├── mcc-mapping.md
    └── datev-export.md
```

## Data Files Format

All data files are JSON. They are the core value of the library and should be usable independently of the Python code (any language can consume them).

### skr03.json / skr04.json Schema

```json
{
  "meta": {
    "name": "SKR03",
    "version": "2026",
    "description": "Standardkontenrahmen 03 (Prozessgliederungsprinzip)",
    "source": "Community-curated, based on publicly available Kontenrahmen documentation",
    "license": "MIT"
  },
  "klassen": [
    {
      "id": 0,
      "name": "Anlage- und Kapitalkonten",
      "range": [0, 999]
    }
  ],
  "konten": [
    {
      "konto": "4650",
      "name": "Bewirtungskosten",
      "klasse": 4,
      "gruppe": "Betriebliche Aufwendungen",
      "untergruppe": "Bewirtungs- und Reisekosten",
      "typ": "aufwand",
      "ust_relevant": true,
      "steuerschluessel": [9, 8],
      "skr04_equivalent": "6640",
      "notes": "Abzugsfähig zu 70% (§4 Abs.5 Nr.2 EStG). Beleg mit Angabe der bewirteten Personen erforderlich."
    }
  ]
}
```

### mcc_skr_mapping.json Schema

```json
{
  "meta": {
    "version": "2026.1",
    "description": "Mapping from ISO 18245 MCC codes to SKR03/SKR04 accounts",
    "confidence_levels": {
      "high": "MCC determines account in >90% of cases",
      "medium": "MCC suggests account but alternatives are common",
      "low": "MCC is ambiguous, multiple valid accounts possible"
    },
    "license": "MIT"
  },
  "mappings": [
    {
      "mcc": "4121",
      "mcc_name": "Taxicabs/Limousines",
      "mcc_category": "Transportation",
      "skr03": {
        "primary": {
          "konto": "4673",
          "name": "Reisekosten Unternehmer Fahrtkosten",
          "confidence": "high"
        },
        "alternatives": [
          {
            "konto": "4663",
            "name": "Reisekosten Arbeitnehmer Fahrtkosten",
            "condition": "Employee travel, not owner"
          }
        ]
      },
      "skr04": {
        "primary": {
          "konto": "6673",
          "name": "Reisekosten Unternehmer Fahrtkosten",
          "confidence": "high"
        },
        "alternatives": [
          {
            "konto": "6663",
            "name": "Reisekosten Arbeitnehmer Fahrtkosten",
            "condition": "Employee travel, not owner"
          }
        ]
      },
      "needs_beleg": true,
      "ust_abzug": true,
      "notes": "Distinction between Unternehmer (4673) and Arbeitnehmer (4663) depends on who travels"
    }
  ]
}
```

## API Design

### 1. Kontenrahmen (Chart of Accounts)

```python
from german_accounting import SKR03, SKR04

# Get account by number
konto = SKR03.get("4650")
konto.nummer        # "4650"
konto.name          # "Bewirtungskosten"
konto.klasse        # 4
konto.gruppe        # "Betriebliche Aufwendungen"
konto.typ           # "aufwand" | "ertrag" | "aktiv" | "passiv"
konto.ust_relevant  # True
konto.steuerschluessel  # [9, 8]
konto.skr04         # "6640" (cross-reference)
konto.notes         # "Abzugsfähig zu 70%..."

# Search accounts
results = SKR03.search("Reisekosten")
# Returns list of matching Konto objects

# List all accounts in a Kontenklasse
klasse4 = SKR03.klasse(4)
# Returns all accounts in range 4000-4999

# Cross-reference
skr04_konto = SKR03.get("4650").to_skr04()
# Returns equivalent SKR04 Konto object

# Check if account exists
SKR03.exists("4650")  # True
SKR03.exists("9999")  # False

# List all Kontenklassen
for kl in SKR03.klassen():
    print(f"{kl.id}: {kl.name}")
```

### 2. MCC Mapping

```python
from german_accounting import suggest_account, MCCMapper

# Simple lookup
result = suggest_account(mcc="5812")
result.primary          # AccountSuggestion(konto="4650", name="Bewirtungskosten", confidence="medium")
result.alternatives     # [AccountSuggestion(konto="4654", ...), ...]
result.needs_beleg      # True
result.ust_abzug        # True
result.notes            # "Could be Bewirtung (4650) or Aufmerksamkeit (4654)"

# With SKR preference
result = suggest_account(mcc="5812", skr="SKR04")
result.primary.konto    # "6640" (SKR04 equivalent)

# Batch mapping
mapper = MCCMapper(skr="SKR03")
results = mapper.map_many([
    {"mcc": "5812", "amount": 47.50},
    {"mcc": "4121", "amount": 23.00},
    {"mcc": "5111", "amount": 12.99},
])

# Get all MCC codes
all_mccs = MCCMapper.list_mccs()

# Get all MCC codes mapped to a specific account
mccs_for_reise = MCCMapper.mccs_for_account("4673")
```

### 3. DATEV EXTF Export

```python
from german_accounting import DatevExport
from datetime import date

# Create export
export = DatevExport(
    berater_nummer=1001,
    mandanten_nummer=456,
    wirtschaftsjahr_beginn=date(2026, 1, 1),
    datum_von=date(2026, 4, 1),
    datum_bis=date(2026, 4, 30),
    skr="SKR03",
    bezeichnung="Buchungen April 2026"
)

# Add bookings
export.add_buchung(
    betrag=47.50,
    soll_haben="S",              # S=Soll, H=Haben
    konto="4650",
    gegenkonto="1800",           # Bank
    belegdatum=date(2026, 4, 3),
    buchungstext="Geschäftsessen Kunde Müller",
    belegfeld1="RE-2026-042",
    bu_schluessel="9"            # 19% VSt
)

# Validate before export
errors = export.validate()
# Returns list of ValidationError or empty list

# Export to file
export.to_file("EXTF_Buchungsstapel_April2026.csv")

# Export to string
csv_content = export.to_string()

# Export to bytes
csv_bytes = export.to_bytes()
```

### 4. Buchungssatz (Booking Entry)

```python
from german_accounting import Buchungssatz

buchung = Buchungssatz(
    betrag=1200.00,
    soll_haben="S",
    konto="8400",
    gegenkonto="1800",
    belegdatum=date(2026, 4, 3),
    buchungstext="Software License",
    belegfeld1="RE-2026-100",
    bu_schluessel="9"
)

# Validate individual booking
buchung.validate(skr="SKR03")
# Checks: konto exists in SKR03, gegenkonto exists,
# bu_schluessel is valid for this konto, etc.

# Serialize
buchung.to_dict()
buchung.to_extf_row()
```

### 5. Tax / Steuerschlüssel

```python
from german_accounting import Steuerschluessel, UStSatz

# Get tax code info
st = Steuerschluessel.get(9)
st.code        # 9
st.name        # "Vorsteuer 19%"
st.satz        # 0.19
st.typ         # "vorsteuer"

# Current USt rates
UStSatz.NORMAL       # 0.19
UStSatz.ERMAESSIGT   # 0.07

# Calculate USt
from german_accounting import berechne_ust
netto, ust, brutto = berechne_ust(100.00, satz=0.19)
# netto=100.00, ust=19.00, brutto=119.00

netto, ust, brutto = berechne_ust(119.00, satz=0.19, brutto=True)
# netto=100.00, ust=19.00, brutto=119.00
```

### 6. GoBD Validation

```python
from german_accounting import validate_buchungssatz, validate_export

# Validate a single entry
errors = validate_buchungssatz(
    konto="4650",
    gegenkonto="1800",
    betrag=47.50,
    bu_schluessel="9",
    belegdatum=date(2026, 4, 3),
    skr="SKR03"
)
# Returns: [] or [ValidationError("BU-Schlüssel 9 not valid for Konto 4650")]

# Validate an entire export
errors = validate_export(export)
# Checks:
# - All required fields present
# - Dates within fiscal year
# - Konto/Gegenkonto exist in selected SKR
# - BU-Schlüssel valid for each Konto
# - No duplicate Belegnummern
# - Soll/Haben consistency
```

## Data Classes

```python
@dataclass
class Konto:
    nummer: str
    name: str
    klasse: int
    gruppe: str
    untergruppe: str | None
    typ: Literal["aufwand", "ertrag", "aktiv", "passiv"]
    ust_relevant: bool
    steuerschluessel: list[int]
    notes: str | None = None

    def to_skr04(self) -> "Konto": ...
    def to_skr03(self) -> "Konto": ...

@dataclass
class AccountSuggestion:
    konto: str
    name: str
    confidence: Literal["high", "medium", "low"]
    condition: str | None = None

@dataclass
class MCCSuggestion:
    mcc: str
    mcc_name: str
    mcc_category: str
    primary: AccountSuggestion
    alternatives: list[AccountSuggestion]
    needs_beleg: bool
    ust_abzug: bool
    notes: str | None = None

@dataclass
class ValidationError:
    field: str
    message: str
    severity: Literal["error", "warning"]
    code: str  # e.g. "GOBD_001", "SKR_INVALID_KONTO"

@dataclass
class Buchungssatz:
    betrag: float
    soll_haben: Literal["S", "H"]
    konto: str
    gegenkonto: str
    belegdatum: date
    buchungstext: str
    belegfeld1: str | None = None
    belegfeld2: str | None = None
    bu_schluessel: str | None = None
    kostenstelle1: str | None = None
    kostenstelle2: str | None = None

    def validate(self, skr: str = "SKR03") -> list[ValidationError]: ...
    def to_dict(self) -> dict: ...
    def to_extf_row(self) -> str: ...
```

## EXTF Format Details

The EXTF (Extern To Fibu) format is a semicolon-separated CSV with:
- Line 1: Header row with metadata (format version, consultant number, client number, fiscal year, date range, etc.)
- Line 2: Column headers
- Lines 3+: Data rows

Key header fields:
- Field 1: "EXTF" (constant — identifies as external format)
- Field 2: Version number (currently 700)
- Field 3: Data category (21 = Buchungsstapel, 16 = Debitoren/Kreditoren)
- Field 4: Format name ("Buchungsstapel" or "Debitoren/Kreditoren")
- Field 5: Format version (currently 13 for Buchungsstapel)
- Field 8: Herkunft (origin identifier, 2 chars)
- Field 11: Berater-Nummer (consultant number)
- Field 12: Mandanten-Nummer (client number)
- Field 13: WJ-Beginn (fiscal year start, YYYYMMDD)
- Field 14: Sachkontenlänge (account number length, typically 4)
- Field 15: Datum von (date from, YYYYMMDD)
- Field 16: Datum bis (date to, YYYYMMDD)

Encoding: UTF-8 with BOM (required by DATEV)
Line endings: \r\n (CRLF)
Decimal separator: comma (,) not dot (.)
Text delimiter: double quotes (")
Field delimiter: semicolon (;)

## Versioning

- Library version: SemVer (1.0.0, 1.1.0, etc.)
- Data version: Year-based (2026.1, 2026.2, etc.) — separate from lib version
- SKR data updates when DATEV publishes changes (typically annually)
- MCC mapping updates continuously via community contributions

## Testing Strategy

- Unit tests for all public API methods
- Validation tests with known-good EXTF files
- Round-trip tests: create EXTF → parse EXTF → compare
- SKR cross-reference tests: every SKR03 account with an SKR04 mapping must resolve correctly in both directions
- MCC mapping coverage: track % of MCC codes mapped and % with confidence "high"

## Roadmap

### v0.1.0 (MVP)
- SKR03 and SKR04 as structured JSON data
- Basic Konto lookup, search, and cross-reference
- MCC-to-SKR mapping (top 200 MCCs)
- Basic EXTF export (Buchungsstapel only)

### v0.2.0
- Full EXTF support (Buchungsstapel + Stammdaten)
- EXTF reader (parse existing EXTF files)
- GoBD validation
- Steuerschlüssel / BU-Schlüssel support

### v0.3.0
- Additional SKRs (SKR49 Vereine, SKR51 Kfz, etc.)
- Industry-specific MCC mappings (Handwerker, Gastro, etc.)
- ZUGFeRD/XRechnung basic support

### v1.0.0
- Stable API
- Comprehensive test coverage
- Full documentation
- Community-validated MCC mappings

## License

MIT — both code and data files.

## Contributing

MCC mapping contributions are especially welcome. Each contribution should include:
- The MCC code and name
- The suggested SKR03 and SKR04 account(s)
- Confidence level with justification
- Any conditions or alternatives
- Source or reasoning for the mapping
