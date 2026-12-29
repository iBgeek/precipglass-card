# Precipglass Card

A standalone dark-glass Home Assistant precipitation card showing live rain rate and intensity, Today and Yesterday totals, Month vs. Last Month and Year-to-Date vs. Last Year comparison bars, and optional rain-day pills. Configured entirely in the visual editor.

## Screenshots

All screenshots use demo data.

### Standard layout

![Precipglass Card standard layout](docs/images/view-standard.png)

### Visual editor

![Precipglass Card visual editor](docs/images/view-editor.png)

## Features

- Live rain rate meter with Dry, Light, Moderate, Heavy, and Severe scale (or compact header rate style)
- Precipitation status pill adapting to rain, snow, hail, or dry conditions
- Today and Yesterday rainfall total cards
- Month vs. Last Month and Year-to-Date vs. Last Year comparison bars with delta and percentage badges
- Optional Rain Days and Last Rain metadata chips
- Automatic unit handling for inches and millimeters, plus Auto-Detect Entities in the visual editor

## Installation

### Marketplace

Once **Precipglass Card** is available in the Marketplace, you can install it by searching for it:

1. Open **Settings > Marketplace** (HACS).
2. Search for **Precipglass Card**.
3. Open it and click **Download**.
4. Reload your browser.

Until then, use the custom repository steps below.

### Manual: add as a custom repository

1. Open the Marketplace (**Settings > Marketplace**) or **HACS**.
2. Open the top-right menu and choose **Custom repositories**.
3. Add `https://github.com/iBgeek/precipglass-card` and set the category to **Dashboard**.
4. Install **Precipglass Card**.
5. Refresh your browser if prompted.

### Manual

1. Copy `precipglass-card.js` to `/config/www/precipglass-card/precipglass-card.js`.
2. Add a dashboard resource (**Settings > Dashboards > ⋮ > Resources**):

```yaml
url: /local/precipglass-card/precipglass-card.js
type: module
```

3. Refresh your browser and add **Precipglass Card** from the card picker.

## Configuration

| Option | Default | Description |
| --- | --- | --- |
| `title` | `Precipitation` | Card header title. |
| `density` | `standard` | `compact`, `standard`, or `comfortable`. |
| `rate_style` | `meter` | `meter` or `header`. |
| `comparison_style` | `paired` | `paired` or `compact_bar`. |

Visibility toggles (all default to `true`): `show_header`, `show_title_icon`, `show_status`, `show_rate`, `show_daily`, `show_daily_subtitles`, `show_month`, `show_year`, `show_extras`.

Entity options: `rain_rate_entity`, `precip_type_entity`, `today_entity`, `yesterday_entity`, `month_entity`, `last_month_entity`, `ytd_entity`, `last_year_entity`, `rain_days_entity`, `last_rain_entity`.

### YAML example

```yaml
type: custom:precipglass-card
title: Precipitation
density: standard
rain_rate_entity: sensor.harbor_rain_rate
precip_type_entity: sensor.harbor_precip_type
today_entity: sensor.harbor_rain_today
yesterday_entity: sensor.harbor_rain_yesterday
month_entity: sensor.harbor_rain_month
last_month_entity: sensor.harbor_rain_last_month
ytd_entity: sensor.harbor_rain_ytd
last_year_entity: sensor.harbor_rain_last_year
```

## License

MIT. See [LICENSE](LICENSE).
