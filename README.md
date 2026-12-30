# fin-monitor

Emerging markets macro dashboard, published as a static site on GitHub Pages:

**https://haitianxu-ux.github.io/fin-monitor/**

The monitoring view tracks **external balances** for a default set of major EM economies, plus a live **US Macro & Dollar Smile** tab that shows where markets sit now:

- **Annual** World Bank series from 2000 through the latest available year
- **Quarterly** IMF current account balances and **monthly** IMF goods trade balances, including 2025–2026 observations where reported
- **Daily FRED** US 10-year yields, high-yield OAS, S&P 500, VIX, and the broad dollar, scored into the four US rates × risk-sentiment regimes

Annualizing the IMF quarterly current account matches the World Bank annual current account for most countries. South Africa is the main exception in 2023–2025. Trade is not the same concept across sources: World Bank annual trade is goods and services, while IMF monthly trade is goods only.

The project is config-driven so new countries, indicators, frequencies, and monitoring tabs can be added without rewriting the UI.

## What it monitors

Default country set, grouped by region:

- **EM Asia:** China, India, Indonesia, Thailand, Philippines, Malaysia, Vietnam
- **LatAm:** Brazil, Mexico, Chile, Colombia
- **EMEA:** Turkey, South Africa, Poland

### Annual World Bank indicators

| Dashboard id | Series | Code | Frequency |
| --- | --- | --- | --- |
| `ca_pct_gdp` | Current account balance (% of GDP) | `BN.CAB.XOKA.GD.ZS` | Annual |
| `ca_usd` | Current account balance (USD) | `BN.CAB.XOKA.CD` | Annual |
| `tb_pct_gdp` | Trade balance, goods & services (% of GDP) | `NE.RSB.GNFS.ZS` | Annual |
| `tb_usd` | Trade balance, goods & services (USD) | `NE.RSB.GNFS.CD` | Annual |

The page opens on the IMF quarterly current account (% of GDP). Use the indicator chips to switch among annual, quarterly, and monthly series.

### IMF higher-frequency indicators

| Dashboard id | Series | Dataset / key | Frequency |
| --- | --- | --- | --- |
| `ca_pct_gdp_q` | Current account balance (% of GDP) | IMF BOP CA / IMF quarterly GDP in USD | Quarterly, from 2015-Q1 |
| `ca_usd_q` | Current account balance (USD) | IMF BOP `NETCD_T.CAB.USD.Q` | Quarterly, from 2015-Q1 |
| `tb_goods_pct_gdp_m` | Goods trade balance (% of GDP) | IMF IMTS trade / monthly GDP | Monthly, from 2018-M01 |
| `tb_goods_usd_m` | Goods trade balance (USD) | IMF IMTS `TBG_USD.G001.M` | Monthly, from 2018-M01 |

The UI includes a multi-country trajectory chart (indicator switch, region presets, country toggles, frequency-aware windows, zero line, optional −3% GDP watch line), KPI cards, and a sortable latest-snapshot table with sparklines. Each country shows its actual latest reported period (`2025`, `2026-Q2`, or `2026-08`). Missing current-account or trade quarters/months are omitted rather than filled.

Time windows:

- Annual: 5Y / 10Y / 20Y / All
- Quarterly and monthly: 1Y / 3Y / 5Y / All

### US Macro & Dollar Smile

The second tab maps live US markets onto the EM regime diagram:

| Regime | US Rates | Risk sentiment | Typical EM read |
| --- | --- | --- | --- |
| 1. Goldilocks / Soft Landing | Yields falling | Risk-on | Best for all EM |
| 2. Reflation / Steady Growth | Yields rising | Risk-on | Mixed for EM |
| 3. Crisis / Flight to Safety | Yields falling | Risk-off | Bad for EM risk |
| 4. Fed / Inflation Shock | Yields rising | Risk-off | Worst for all EM |

**Scoring lookback** chips switch the regime window among 3M / 6M / 1Y. The US Rates axis compares the 30-day average 10-year yield with its lookback average. Risk sentiment is 60% absolute stress — VIX, HY OAS, and S&P 500 drawdown from the trailing 1-year high — and 40% momentum from 30-day vs lookback rolling averages. A **3M · 6M · 1Y Regime Summary** strip scores all three windows from the same snapshot: Tactical (3M), Medium-term (6M), and Cyclical (1Y). Each card shows the regime, Dollar Smile zone, and compact 10Y / HY OAS / S&P 500 / USD rolling-average moves. Clicking a card switches the active lookback used by the regime map, Dollar Smile, and driver cards, and a one-line note says whether the three horizons agree or why they diverge. **Marker spacing** chips set the trail step: 1M keeps the past 12 month-ends, 6M plots June and December markers over the past 6 years, and 1Y plots year-end markers across the available FRED history so the multi-year path is readable. The 2×2 map plots a **Now** marker and that trail. The Dollar Smile places the same reading on the left safe-haven wing, calm middle, or right yield-appeal wing, with a short readout of the live drivers.

FRED series, all keyless CSV extracts:

| Dashboard id | Series | FRED code |
| --- | --- | --- |
| `us10y` | US 10-year Treasury yield | `DGS10` |
| `hyOas` | ICE BofA US High Yield OAS | `BAMLH0A0HYM2` |
| `sp500` | S&P 500 | `SP500` |
| `vix` | CBOE VIX | `VIXCLS` |
| `usdBroad` | Nominal Broad US Dollar Index | `DTWEXBGS` |

FRED missing values marked `.` are skipped. ICE high-yield history on FRED is currently about three years, which is enough for the 1Y lookback and 12-month 1M trail. Older 6M and 1Y markers still score when HY OAS is missing by falling back to S&P 500 and VIX. Other FRED series in the snapshot start in 2018.

## Architecture

```
config/                 Declarative dashboard configuration
  app.json              Title, regions, time windows by frequency
  countries.json        Country universe, colours, regions
  indicators.json       Series definitions, source codes, frequency, SDMX keys
  sections.json         Monitoring tabs / views
  macro.json            FRED drivers, lookbacks, and regime copy
  sources.json          Attribution metadata
scripts/fetch-data.mjs  Pulls public APIs and writes static JSON
public/data/            Generated snapshot consumed by the site
src/                    React UI (reads config + static JSON)
```

The frontend never calls the World Bank, IMF, or FRED at runtime. `npm run fetch` materializes `public/data/dashboard.json`, and the static build serves that file. GitHub Actions re-fetches on each deploy so the published site stays current. The UI revalidates that snapshot on load and cache-busts it with the fetch timestamp, because GitHub Pages serves the file with a 10-minute browser cache.

Supported fetch sources today:

- `worldbank` — `https://api.worldbank.org/v2/` (keyless, annual)
- `imf` without `sdmx` — `https://www.imf.org/external/datamapper/api/v1/` (keyless, annual DataMapper)
- `imf` with `sdmx` — `https://api.imf.org/external/sdmx/3.0/` (keyless SDMX 3.0; quarterly/monthly)
- FRED CSV — `https://fred.stlouisfed.org/graph/fredgraph.csv?id=SERIES` (keyless daily US macro series)

The retired `dataservices.imf.org` CompactData service is not used.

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

The chart, filters, KPI cards, and table pick the country up automatically. IMF SDMX requests use ISO3 codes and batch every enabled country.

## Add a new indicator

1. Open `config/indicators.json` and add a series.

Annual World Bank example:

```json
{
  "id": "fx_reserves_usd",
  "label": "Total reserves",
  "shortLabel": "FX reserves",
  "description": "Total reserves including gold, current US dollars.",
  "source": "worldbank",
  "sourceCode": "FI.RES.TOTL.CD",
  "sourceName": "World Bank Open Data",
  "frequency": "annual",
  "unit": "usd",
  "unitLabel": "USD billions",
  "decimals": 1,
  "scale": 0.000000001,
  "higherIsBetter": true,
  "zeroLine": false
}
```

Quarterly or monthly IMF SDMX example:

```json
{
  "id": "ca_usd_q",
  "label": "Current Account Balance",
  "shortLabel": "CA USD bn · Q",
  "description": "Quarterly current account balance in US dollars from IMF BOP.",
  "source": "imf",
  "sourceCode": "BOP/NETCD_T.CAB.USD.Q",
  "sourceName": "IMF Balance of Payments",
  "frequency": "quarterly",
  "startPeriod": "2015-Q1",
  "unit": "usd",
  "unitLabel": "USD billions",
  "decimals": 1,
  "scale": 0.000000001,
  "higherIsBetter": true,
  "zeroLine": true,
  "sdmx": {
    "agency": "IMF.STA",
    "dataflow": "BOP",
    "version": "~",
    "key": "{countries}.NETCD_T.CAB.USD.Q",
    "sampleCountry": "CHN",
    "sampleKey": "CHN.NETCD_T.CAB.USD.Q"
  }
}
```

For a monthly IMTS series, set `"frequency": "monthly"`, `"startPeriod": "2018-M01"`, and an IMTS key such as `"{countries}.TBG_USD.G001.M"`. `{countries}` is replaced with the enabled ISO3 list (`CHN+IND+...`).

2. Add the indicator id to a section in `config/sections.json` (`indicatorIds`).
3. If the frequency is new to `config/app.json`, add matching `timeWindowsByFrequency` entries.
4. Run `npm run fetch`.

Optional fields:

- `scale` — multiply raw values before display (USD → billions)
- `watchThreshold` — highlight breaches and draw a reference line
- `zeroLine` — show the zero reference line on the chart
- `frequency` — `annual` (default), `quarterly`, or `monthly`
- `startPeriod` — first period to keep (`2015-Q1`, `2018-M01`)

The chart, tooltips, KPI cards, and snapshot table read `frequency` to label periods (`2026-Q2`, `2026-08`) and to compute year-on-year same-quarter or same-month changes.

## Add a new monitoring section

1. Define any new indicators in `config/indicators.json`.
2. Add a section object to `config/sections.json`:

```json
{
  "id": "imf-high-frequency",
  "label": "IMF Quarterly & Monthly",
  "title": "IMF higher-frequency external balances",
  "description": "Quarterly current account and monthly goods trade balances.",
  "indicatorIds": ["ca_usd_q", "tb_goods_usd_m"],
  "defaultIndicatorId": "ca_usd_q",
  "enabled": true
}
```

3. Run `npm run fetch` if the new indicators are not already in the snapshot.

The section tabs, indicator switcher, chart, and table are driven by this config. No UI rewrite is required for another World Bank annual view or IMF quarterly/monthly view that fits the same trajectory + snapshot layout.

A section with `"kind": "macro-regimes"` renders the US Macro & Dollar Smile view instead of the country trajectory layout.

## GitHub Pages deployment

The workflow in `.github/workflows/deploy.yml`:

- runs on push to `main`, manual `workflow_dispatch`, and a weekday cron (`17 6 * * 1-5`)
- re-fetches World Bank annual data, IMF quarterly/monthly SDMX data, and FRED daily US macro series
- builds with `base: '/fin-monitor/'`
- deploys with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`
- publishes a `dashboard.json` snapshot that the UI always revalidates, so a returning browser does not keep a pre-deploy extract

One-time repository setting:

1. Open **Settings → Pages**
2. Set **Source** to **GitHub Actions**

The published site URL is `https://haitianxu-ux.github.io/fin-monitor/`.

## Data notes

- Annual World Bank observations run from 2000 through the latest available year.
- IMF quarterly current account balances run from 2015-Q1 through the latest reported quarter for each country.
- IMF monthly goods trade balances run from 2018-M01 through the latest reported month for each country.
- Missing current-account and trade observations are omitted rather than filled.
- IMF % of GDP series convert quarterly GDP to USD with the IMF period-average exchange rate. Missing GDP or FX periods are linearly interpolated when both neighbors exist, otherwise carried forward. Vietnam has no IMF quarterly GDP, so annual World Bank GDP is spread evenly across quarters; monthly GDP is one-third of quarterly GDP. Estimated % of GDP readings are marked in the snapshot table.
- Snapshot changes are year-on-year: previous year, same quarter last year, or same month last year.
- US Macro & Dollar Smile scores use FRED daily prints. The as-of date is the latest common date across required series (`DGS10`, `BAMLH0A0HYM2`, `DTWEXBGS`). Risk blends absolute VIX, HY OAS, and S&P 500 drawdown with 30-day vs lookback rolling-average trend. When HY OAS is missing on older dates, the blend re-weights across S&P 500 and VIX.
- USD values are stored in raw dollars and displayed in billions.
- IMF SDMX `OBS_VALUE` fields are already in US dollars; `SCALE=6` is publication metadata and is not applied again.
- Attribution and the fetch timestamp are shown in the dashboard header and footer.
