# fin-monitor

Emerging markets macro dashboard, published as a static site on GitHub Pages:

**https://haitianxu-ux.github.io/fin-monitor/**

The first monitoring view tracks **external balances** for a default set of major EM economies, using live World Bank Open Data. The project is config-driven so new countries, indicators, and monitoring tabs can be added without rewriting the UI.

## What it monitors

Default country set, grouped by region:

- **EM Asia:** China, India, Indonesia, Thailand, Philippines, Malaysia, Vietnam
- **LatAm:** Brazil, Mexico, Chile, Colombia
- **EMEA:** Turkey, South Africa, Poland

Default indicators (World Bank WDI):

| Dashboard id | Series | Code |
| --- | --- | --- |
| `ca_pct_gdp` | Current account balance (% of GDP) | `BN.CAB.XOKA.GD.ZS` |
| `ca_usd` | Current account balance (USD) | `BN.CAB.XOKA.CD` |
| `tb_pct_gdp` | Trade balance, goods & services (% of GDP) | `NE.RSB.GNFS.ZS` |
| `tb_usd` | Trade balance, goods & services (USD) | `NE.RSB.GNFS.CD` |

The UI includes a multi-country trajectory chart (indicator switch, region presets, country toggles, 5Y/10Y/20Y/All windows, zero line, optional −3% GDP watch line), KPI cards, and a sortable latest-snapshot table with sparklines.

## Architecture

```
config/                 Declarative dashboard configuration
  app.json              Title, regions, time windows
  countries.json        Country universe, colours, regions
  indicators.json       Series definitions and source codes
  sections.json         Monitoring tabs / views
  sources.json          Attribution metadata
scripts/fetch-data.mjs  Pulls public APIs and writes static JSON
public/data/            Generated snapshot consumed by the site
src/                    React UI (reads config + static JSON)
```

The frontend never calls the World Bank or IMF at runtime. `npm run fetch` materializes `public/data/dashboard.json`, and the static build serves that file. GitHub Actions re-fetches on each deploy so the published site stays current.

Supported fetch sources today:

- `worldbank` — `https://api.worldbank.org/v2/` (keyless)
- `imf` — `https://www.imf.org/external/datamapper/api/v1/` (keyless)

## Run locally

Requires Node 22+.

```bash
npm install
npm run fetch    # download real series into public/data/dashboard.json
npm run dev      # http://localhost:5173
```

Production build (GitHub Pages base path `/fin-monitor/`):

```bash
GITHUB_PAGES=true npm run build
GITHUB_PAGES=true npm run preview
```

Local preview without the Pages base path:

```bash
npm run build
npm run preview
```

## Add a new country

1. Open `config/countries.json`.
2. Append an object with `iso3`, `iso2`, `name`, `shortName`, `region`, `color`, and `enabled: true`.
3. If the region is new, also add it to `config/app.json` → `regions`.
4. Run `npm run fetch`.

The chart, filters, KPI cards, and table pick the country up automatically.

## Add a new indicator

1. Open `config/indicators.json` and add a series, for example FX reserves:

```json
{
  "id": "fx_reserves_usd",
  "label": "Total reserves",
  "shortLabel": "FX reserves",
  "description": "Total reserves including gold, current US dollars.",
  "source": "worldbank",
  "sourceCode": "FI.RES.TOTL.CD",
  "sourceName": "World Bank Open Data",
  "unit": "usd",
  "unitLabel": "USD billions",
  "decimals": 1,
  "scale": 0.000000001,
  "higherIsBetter": true,
  "zeroLine": false
}
```

2. Add the indicator id to a section in `config/sections.json` (`indicatorIds`).
3. Run `npm run fetch`.

Use `"source": "imf"` and an IMF DataMapper code when the World Bank series is not the right fit. Optional fields:

- `scale` — multiply raw values before display (USD → billions)
- `watchThreshold` — highlight breaches and draw a reference line
- `zeroLine` — show the zero reference line on the chart

## Add a new monitoring section

1. Define any new indicators in `config/indicators.json`.
2. Add a section object to `config/sections.json`:

```json
{
  "id": "prices-and-policy",
  "label": "Prices & Policy",
  "title": "Prices and Policy Rates",
  "description": "Inflation and policy-rate trajectories for the same EM universe.",
  "indicatorIds": ["cpi_inflation", "policy_rate"],
  "defaultIndicatorId": "cpi_inflation",
  "enabled": true
}
```

3. Run `npm run fetch` if the new indicators are not already in the snapshot.

The section tabs, indicator switcher, chart, and table are driven by this config. No UI rewrite is required for another World Bank/IMF annual view that fits the same trajectory + snapshot layout.

## GitHub Pages deployment

The workflow in `.github/workflows/deploy.yml`:

- runs on push to `main`, manual `workflow_dispatch`, and a weekly Monday cron
- re-fetches World Bank data
- builds with `base: '/fin-monitor/'`
- deploys with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`

One-time repository setting:

1. Open **Settings → Pages**
2. Set **Source** to **GitHub Actions**

This repository is currently private. GitHub Pages for private repositories requires a GitHub plan that includes Pages for private repos; the published site URL is still `https://haitianxu-ux.github.io/fin-monitor/`.

## Data notes

- Series are annual World Bank observations from 2000 through the latest available year.
- Missing observations are omitted rather than filled.
- USD values are stored in raw dollars and displayed in billions.
- Attribution and the fetch timestamp are shown in the dashboard header and footer.
