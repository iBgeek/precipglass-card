const ENTITY_KEYS = [
  'rain_rate_entity',
  'precip_type_entity',
  'today_entity',
  'yesterday_entity',
  'month_entity',
  'last_month_entity',
  'ytd_entity',
  'last_year_entity',
  'rain_days_entity',
  'last_rain_entity',
];

const TOGGLE_KEYS = [
  'show_header',
  'show_title_icon',
  'show_status',
  'show_rate',
  'show_daily',
  'show_daily_subtitles',
  'show_month',
  'show_year',
  'show_extras',
];

const DEMO = {
  rate: 0.18,
  rateUnit: 'in/h',
  type: 'rain',
  today: 0.42,
  yesterday: 0.15,
  month: 2.84,
  lastMonth: 3.6,
  ytd: 18.42,
  lastYear: 21.1,
  rainDays: 64,
  lastRain: '2026-12-24',
  unit: 'in',
};

const DROP_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2.2S5.5 9.6 5.5 14.2a6.5 6.5 0 0 0 13 0C18.5 9.6 12 2.2 12 2.2z"/></svg>';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toNumber(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || text === 'unavailable' || text === 'unknown' || text === 'none') return null;
  const num = Number(text);
  return Number.isFinite(num) ? num : null;
}

function normalizeConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const density = ['compact', 'standard', 'comfortable'].includes(src.density) ? src.density : 'standard';
  const rateStyle = ['meter', 'header'].includes(src.rate_style) ? src.rate_style : 'meter';
  const compStyle = ['paired', 'compact_bar'].includes(src.comparison_style) ? src.comparison_style : 'paired';
  const out = {
    type: src.type || 'custom:precipglass-card',
    title: src.title !== undefined && src.title !== null ? String(src.title) : 'Precipitation',
    density,
    rate_style: rateStyle,
    comparison_style: compStyle,
  };
  ENTITY_KEYS.forEach((key) => {
    out[key] = typeof src[key] === 'string' ? src[key].trim() : '';
  });
  TOGGLE_KEYS.forEach((key) => {
    out[key] = src[key] !== false;
  });
  Object.keys(src).forEach((key) => {
    if (!(key in out)) out[key] = src[key];
  });
  return out;
}

function unitKind(unit) {
  const u = String(unit || '').toLowerCase().replace(/\s+/g, '');
  if (!u) return '';
  if (u.startsWith('mm') || u.includes('millimet')) return 'mm';
  if (u.startsWith('cm')) return 'cm';
  if (u.startsWith('in') || u === '"' || u === 'inch' || u === 'inches') return 'in';
  return '';
}

function toInches(value, unit) {
  if (value === null) return null;
  const kind = unitKind(unit);
  if (kind === 'mm') return value / 25.4;
  if (kind === 'cm') return value / 2.54;
  return value;
}

function fromInches(value, kind) {
  if (value === null) return null;
  if (kind === 'mm') return value * 25.4;
  if (kind === 'cm') return value * 2.54;
  return value;
}

function amountDecimals(kind) {
  return kind === 'mm' ? 1 : 2;
}

function formatAmount(value, kind) {
  if (value === null || value === undefined) return '—';
  const text = value.toFixed(amountDecimals(kind));
  if (kind === 'mm') return text + ' mm';
  if (kind === 'cm') return text + ' cm';
  return text + '"';
}

function formatRate(value, kind) {
  if (value === null || value === undefined) return '—';
  const text = value.toFixed(kind === 'mm' ? 1 : 2);
  if (kind === 'mm') return text + ' mm/h';
  if (kind === 'cm') return text + ' cm/h';
  return text + ' in/h';
}

function formatSigned(value, kind) {
  if (value === null) return '';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '±';
  return sign + formatAmount(Math.abs(value), kind);
}

function classifyStatus(rateIn, typeText) {
  const type = String(typeText || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (type.includes('hail')) return { key: 'hail', label: type.includes('rain') ? 'Rain & Hail' : 'Hail' };
  if (type.includes('snow') || type.includes('sleet')) return { key: 'snow', label: type.includes('rain') ? 'Snow & Rain' : 'Snow' };
  if (rateIn === null) {
    if (type === 'none' || type === 'dry') return { key: 'dry', label: 'Dry' };
    if (type.includes('rain')) return { key: 'rain', label: 'Rain' };
    return { key: 'unknown', label: 'No Data' };
  }
  if (rateIn < 0.004) return { key: 'dry', label: 'Dry' };
  if (rateIn < 0.1) return { key: 'light', label: 'Light Rain' };
  if (rateIn < 0.3) return { key: 'moderate', label: 'Moderate Rain' };
  if (rateIn < 2) return { key: 'heavy', label: 'Heavy Rain' };
  return { key: 'severe', label: 'Severe Rain' };
}

function intensityPercent(rateIn) {
  if (rateIn === null || rateIn <= 0) return 0;
  const stops = [
    [0, 0],
    [0.004, 4],
    [0.1, 30],
    [0.3, 58],
    [2, 88],
    [4, 100],
  ];
  for (let i = 1; i < stops.length; i += 1) {
    if (rateIn <= stops[i][0]) {
      const [x0, y0] = stops[i - 1];
      const [x1, y1] = stops[i];
      return y0 + ((rateIn - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 100;
}

function formatDateText(raw) {
  if (raw === null || raw === undefined) return '';
  const text = String(raw).trim();
  if (!text || text === 'unavailable' || text === 'unknown') return '';
  let date = null;
  if (/^\d{9,13}$/.test(text)) {
    const n = Number(text);
    date = new Date(text.length <= 10 ? n * 1000 : n);
  } else {
    const parsed = new Date(text.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text + 'T12:00:00' : text);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date || Number.isNaN(date.getTime())) return text;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, sameYear
    ? { month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

function isInsidePicker(el) {
  let node = el;
  let guard = 0;
  while (node && guard < 60) {
    guard += 1;
    const name = String(node.localName || '').toLowerCase();
    if (name === 'hui-card-picker' || name === 'hui-card-preview' || name === 'hui-dialog-create-card') return true;
    if (node.parentNode) {
      node = node.parentNode;
    } else if (node.host) {
      node = node.host;
    } else {
      break;
    }
    if (node && node.nodeType === 11 && node.host) node = node.host;
  }
  return false;
}

function autoDetectEntities(hass) {
  if (!hass || !hass.states) return {};
  const all = Object.values(hass.states).filter((s) => {
    const domain = String(s.entity_id || '').split('.')[0];
    return ['sensor', 'input_number', 'input_text', 'input_datetime'].includes(domain);
  });
  const dc = (s) => String(s.attributes?.device_class || '').toLowerCase();
  const unit = (s) => String(s.attributes?.unit_of_measurement || '').toLowerCase();
  const text = (s) => (s.entity_id + ' ' + String(s.attributes?.friendly_name || '')).toLowerCase().replace(/[_-]+/g, ' ');
  const usable = (s) => s.state !== 'unavailable';
  const isPrecip = (s) => dc(s) === 'precipitation' || dc(s) === 'precipitation_intensity' || /rain|precip/.test(text(s));
  const isAmountUnit = (s) => /^(in|mm|cm|"|inches)$/.test(unit(s).trim()) || dc(s) === 'precipitation';
  const penalty = (s) => (/checked|utility|accumulation|raw|uncorrected/.test(text(s)) ? 1 : 0) + (usable(s) ? 0 : 2) + (/accurate|corrected|calibrated/.test(text(s)) ? -1 : 0);

  const pick = (predicate, exclude) => {
    const hits = all.filter((s) => predicate(s) && !(exclude && exclude.has(s.entity_id)));
    hits.sort((a, b) => penalty(a) - penalty(b) || a.entity_id.length - b.entity_id.length);
    return hits.length ? hits[0].entity_id : '';
  };

  const used = new Set();
  const take = (predicate) => {
    const id = pick(predicate, used);
    if (id) used.add(id);
    return id;
  };

  const found = {};
  found.rain_rate_entity = take((s) => (dc(s) === 'precipitation_intensity' || /\/\s*h/.test(unit(s))) && /rain|precip/.test(text(s)) && !/probab|chance/.test(text(s)));
  found.precip_type_entity = take((s) => /precip(itation)? type|rain type/.test(text(s)));
  found.yesterday_entity = take((s) => isPrecip(s) && isAmountUnit(s) && /yesterday/.test(text(s)));
  found.today_entity = take((s) => isPrecip(s) && isAmountUnit(s) && /today|daily/.test(text(s)) && !/yesterday|forecast|probab|chance/.test(text(s)));
  found.last_month_entity = take((s) => isPrecip(s) && /last month|previous month|month last/.test(text(s)));
  found.month_entity = take((s) => isPrecip(s) && isAmountUnit(s) && /month/.test(text(s)) && !/last|previous|settled|forecast/.test(text(s)));
  found.last_year_entity = take((s) => isPrecip(s) && /last year|previous year|year last/.test(text(s)));
  found.rain_days_entity = take((s) => /days with rain|rain days|rainy days|days of rain/.test(text(s)));
  found.ytd_entity = take((s) => isPrecip(s) && isAmountUnit(s) && /year|ytd|annual/.test(text(s)) && !/last|previous|days|wettest|forecast/.test(text(s)));
  found.last_rain_entity = take((s) => /last rain|last precip|rain last (event|time)|last rainfall/.test(text(s)) && !/month|year/.test(text(s)));

  const patch = {};
  Object.entries(found).forEach(([key, value]) => {
    if (value) patch[key] = value;
  });
  return patch;
}

class PrecipglassCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = normalizeConfig({});
    this._hass = null;
    this._rendered = false;
    this._lastSig = '';
  }

  static getConfigElement() {
    return document.createElement('precipglass-card-editor');
  }

  static getStubConfig() {
    return { title: 'Precipitation', density: 'standard' };
  }

  setConfig(config) {
    if (!config || typeof config !== 'object') throw new Error('Invalid configuration');
    this._config = normalizeConfig(config);
    this._lastSig = '';
    this._renderShell();
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) this._renderShell();
    const sig = this._signature();
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    this._update();
  }

  connectedCallback() {
    if (!this._rendered) this._renderShell();
    this._lastSig = '';
    this._update();
  }

  getCardSize() {
    const c = this._config;
    let size = 2;
    if (c.show_rate) size += 2;
    if (c.show_daily) size += 2;
    if (c.show_month) size += 1;
    if (c.show_year) size += 1;
    if (c.show_extras) size += 1;
    return size;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  _isDemo() {
    const configured = ENTITY_KEYS.some((key) => this._config[key]);
    return !configured || isInsidePicker(this);
  }

  _state(id) {
    if (!id || !this._hass || !this._hass.states) return null;
    return this._hass.states[id] || null;
  }

  _signature() {
    if (this._isDemo()) return 'demo|' + JSON.stringify(this._config);
    const parts = [JSON.stringify(this._config)];
    ENTITY_KEYS.forEach((key) => {
      const st = this._state(this._config[key]);
      if (!st) {
        parts.push(key + ':none');
        return;
      }
      const a = st.attributes || {};
      parts.push([key, st.state, a.unit_of_measurement, a.rain_days, a.date, a.last_changed].join(':'));
    });
    return parts.join('|');
  }

  _reading(id) {
    const st = this._state(id);
    if (!st) return { value: null, unit: '', state: null };
    return {
      value: toNumber(st.state),
      unit: String(st.attributes?.unit_of_measurement || ''),
      state: st,
    };
  }

  _collectData() {
    const c = this._config;
    if (this._isDemo()) {
      return {
        demo: true,
        unitKind: 'in',
        rate: DEMO.rate,
        rateIn: DEMO.rate,
        rateMapped: true,
        type: DEMO.type,
        today: DEMO.today,
        yesterday: DEMO.yesterday,
        month: DEMO.month,
        lastMonth: DEMO.lastMonth,
        ytd: DEMO.ytd,
        lastYear: DEMO.lastYear,
        rainDays: DEMO.rainDays,
        lastRain: formatDateText(DEMO.lastRain),
        mapped: {
          today: true, yesterday: true, month: true, lastMonth: true, ytd: true, lastYear: true, rainDays: true, lastRain: true,
        },
      };
    }

    const rate = this._reading(c.rain_rate_entity);
    const today = this._reading(c.today_entity);
    const yesterday = this._reading(c.yesterday_entity);
    const month = this._reading(c.month_entity);
    const lastMonth = this._reading(c.last_month_entity);
    const ytd = this._reading(c.ytd_entity);
    const lastYear = this._reading(c.last_year_entity);
    const rainDays = this._reading(c.rain_days_entity);

    const kind = [today, yesterday, month, ytd, lastMonth, lastYear]
      .map((r) => unitKind(r.unit))
      .find((k) => k) || (unitKind(rate.unit) || 'in');

    const amount = (r) => {
      if (r.value === null) return null;
      const sourceKind = unitKind(r.unit) || kind;
      if (sourceKind === kind) return r.value;
      return fromInches(toInches(r.value, sourceKind), kind);
    };

    const typeState = this._state(c.precip_type_entity);
    const type = typeState && !['unavailable', 'unknown'].includes(typeState.state) ? String(typeState.state) : '';

    let days = rainDays.value;
    if (days === null && rainDays.state && rainDays.state.attributes) {
      days = toNumber(rainDays.state.attributes.rain_days);
    }

    const lastRainState = this._state(c.last_rain_entity);
    const lastRain = lastRainState ? formatDateText(lastRainState.state) : '';

    return {
      demo: false,
      unitKind: kind,
      rate: rate.value === null ? null : fromInches(toInches(rate.value, unitKind(rate.unit) || 'in'), kind === 'cm' ? 'cm' : kind),
      rateIn: rate.value === null ? null : toInches(rate.value, unitKind(rate.unit) || 'in'),
      rateMapped: Boolean(c.rain_rate_entity),
      type,
      today: amount(today),
      yesterday: amount(yesterday),
      month: amount(month),
      lastMonth: amount(lastMonth),
      ytd: amount(ytd),
      lastYear: amount(lastYear),
      rainDays: days,
      lastRain,
      mapped: {
        today: Boolean(c.today_entity),
        yesterday: Boolean(c.yesterday_entity),
        month: Boolean(c.month_entity),
        lastMonth: Boolean(c.last_month_entity),
        ytd: Boolean(c.ytd_entity),
        lastYear: Boolean(c.last_year_entity),
        rainDays: Boolean(c.rain_days_entity),
        lastRain: Boolean(c.last_rain_entity),
      },
    };
  }

  _renderShell() {
    this._rendered = true;
    this.shadowRoot.innerHTML = '<style>' + this._css() + '</style><div class="card" part="card"></div>';
    this.shadowRoot.querySelector('.card').addEventListener('click', (ev) => this._onClick(ev));
  }

  _onClick(ev) {
    if (this._isDemo() || !this._hass) return;
    const target = ev.target.closest('[data-eid]');
    if (!target) return;
    const entityId = target.getAttribute('data-eid');
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId },
      bubbles: true,
      composed: true,
    }));
  }

  _eid(key) {
    const id = this._config[key];
    return id && !this._isDemo() ? ' data-eid="' + escapeHtml(id) + '"' : '';
  }

  _update() {
    const root = this.shadowRoot && this.shadowRoot.querySelector('.card');
    if (!root) return;
    const c = this._config;
    const d = this._collectData();
    const kind = d.unitKind;
    const status = classifyStatus(d.rateIn, d.type);
    root.className = 'card density-' + c.density + ' status-' + status.key + (d.demo ? ' is-demo' : '');

    let html = '';

    if (c.show_header) {
      const showPill = c.show_status && (d.rateMapped || d.type || d.demo);
      const showHeaderRate = c.show_rate && c.rate_style === 'header' && (d.rateMapped || d.demo);
      html += '<div class="head">' +
        '<div class="title-wrap">' + (c.show_title_icon ? DROP_SVG.replace('width="14" height="14"', 'width="18" height="18"') : '') +
        '<span class="title">' + escapeHtml(c.title || 'Precipitation') + '</span></div>' +
        '<div class="head-right">' +
          (showHeaderRate ? '<span class="head-rate"' + this._eid('rain_rate_entity') + '>RATE ' + escapeHtml((d.rate === null ? '—' : formatRate(d.rate, kind)).toUpperCase()) + '</span>' : '') +
          (showPill ? '<span class="status-pill st-' + status.key + '"' + this._eid(d.type ? 'precip_type_entity' : 'rain_rate_entity') + '><span class="dot"></span>' + escapeHtml(status.label) + '</span>' : '') +
        '</div>' +
      '</div>';
    }

    if (c.show_rate && c.rate_style !== 'header' && (d.rateMapped || d.demo)) {
      const pct = intensityPercent(d.rateIn);
      const raining = d.rateIn !== null && d.rateIn >= 0.004 && status.key !== 'snow';
      html += '<div class="rate"' + this._eid('rain_rate_entity') + '>' +
        '<div class="rate-main">' +
          '<span class="rate-lbl">Rain Rate</span>' +
          '<span class="rate-val">' + escapeHtml(d.rate === null ? '—' : formatRate(d.rate, kind)) + '</span>' +
        '</div>' +
        '<div class="intensity' + (raining ? ' active' : '') + '" role="meter" aria-label="Rain intensity" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '">' +
          '<div class="intensity-fill" style="width:' + pct.toFixed(1) + '%"></div>' +
          '<span class="tick" style="left:30%"></span><span class="tick" style="left:58%"></span><span class="tick" style="left:88%"></span>' +
        '</div>' +
        '<div class="scale"><span class="s-dry">Dry</span><span class="s-light">Light</span><span class="s-mod">Moderate</span><span class="s-heavy">Heavy</span><span class="s-sev">Severe</span></div>' +
      '</div>';
    }

    if (c.show_daily && (d.mapped.today || d.mapped.yesterday)) {
      const boxes = [];
      if (d.mapped.today) {
        boxes.push('<div class="stat"' + this._eid('today_entity') + '><span class="sb-lbl">Today</span><span class="sb-val">' + escapeHtml(formatAmount(d.today, kind)) + '</span>' + (c.show_daily_subtitles ? '<span class="sb-sub">Since midnight</span>' : '') + '</div>');
      }
      if (d.mapped.yesterday) {
        boxes.push('<div class="stat"' + this._eid('yesterday_entity') + '><span class="sb-lbl">Yesterday</span><span class="sb-val">' + escapeHtml(formatAmount(d.yesterday, kind)) + '</span>' + (c.show_daily_subtitles ? '<span class="sb-sub">24h total</span>' : '') + '</div>');
      }
      html += '<div class="daily' + (boxes.length === 1 ? ' single' : '') + '">' + boxes.join('') + '</div>';
    }

    const comps = [];
    if (c.show_month && (d.mapped.month || d.mapped.lastMonth)) {
      comps.push(this._compare({
        label: 'Month vs Last Month',
        currentLabel: 'This month',
        previousLabel: 'Last month',
        current: d.month,
        previous: d.lastMonth,
        currentMapped: d.mapped.month,
        previousMapped: d.mapped.lastMonth,
        tone: 'blue',
        currentKey: 'month_entity',
        previousKey: 'last_month_entity',
        kind,
      }));
    }
    if (c.show_year && (d.mapped.ytd || d.mapped.lastYear)) {
      comps.push(this._compare({
        label: 'Year-to-Date vs Last Year',
        currentLabel: 'This year',
        previousLabel: 'Last year',
        current: d.ytd,
        previous: d.lastYear,
        currentMapped: d.mapped.ytd,
        previousMapped: d.mapped.lastYear,
        tone: 'green',
        currentKey: 'ytd_entity',
        previousKey: 'last_year_entity',
        kind,
      }));
    }
    if (comps.length) html += '<div class="comps">' + comps.join('') + '</div>';

    if (c.show_extras && (d.mapped.rainDays || d.mapped.lastRain)) {
      const chips = [];
      if (d.mapped.rainDays) {
        chips.push('<span class="chip"' + this._eid('rain_days_entity') + '><span class="chip-lbl">Rain days</span><span class="chip-val">' + (d.rainDays === null ? '—' : String(Math.round(d.rainDays))) + '</span></span>');
      }
      if (d.mapped.lastRain) {
        chips.push('<span class="chip"' + this._eid('last_rain_entity') + '><span class="chip-lbl">Last rain</span><span class="chip-val">' + escapeHtml(d.lastRain || '—') + '</span></span>');
      }
      html += '<div class="extras">' + chips.join('') + '</div>';
    }

    if (!html) html = '<div class="empty">Nothing to show. Enable a section in the card editor.</div>';

    root.innerHTML = html;
  }

  _compare(o) {
    const both = o.currentMapped && o.previousMapped;
    const max = Math.max(o.current ?? 0, o.previous ?? 0, 0);
    const pct = (v) => (max > 0 && v !== null ? clamp((v / max) * 100, 0, 100) : 0);
    if (this._config.comparison_style === 'compact_bar') {
      const shortLbl = o.label === 'Month vs Last Month' ? 'Month vs Last' : (o.label === 'Year-to-Date vs Last Year' ? 'YTD vs Last Year' : o.label);
      const curTxt = formatAmount(o.current, o.kind);
      const prevTxt = both ? ' <span class="cmp-muted">/ ' + escapeHtml(formatAmount(o.previous, o.kind)) + '</span>' : '';
      const fillPct = max > 0 ? pct(o.current) : 0;
      return '<div class="cmp-compact"' + this._eid(o.currentKey) + '>' +
        '<div class="cmp-c-top">' +
          '<span class="cmp-c-lbl">' + escapeHtml(shortLbl) + '</span>' +
          '<span class="cmp-c-val"><span class="tone-' + o.tone + '">' + escapeHtml(curTxt) + '</span>' + prevTxt + '</span>' +
        '</div>' +
        '<div class="cmp-c-track"><div class="bar-fill tone-' + o.tone + '" style="width:' + fillPct.toFixed(1) + '%"></div></div>' +
      '</div>';
    }
    let deltaHtml = '';
    if (both && o.current !== null && o.previous !== null) {
      const diff = o.current - o.previous;
      const pctNum = o.previous > 0 ? Math.round(((o.current - o.previous) / o.previous) * 100) : 0;
      const pctText = o.previous > 0 ? ' (' + (pctNum > 0 ? '+' : pctNum < 0 ? '−' : '±') + Math.abs(pctNum) + '%)' : '';
      const tone = diff > 0 ? 'up' : diff < 0 ? 'down' : 'even';
      deltaHtml = '<span class="delta ' + tone + '">' + escapeHtml(formatSigned(diff, o.kind) + pctText) + '</span>';
    }
    const rows = [];
    if (o.currentMapped) {
      rows.push('<div class="bar-row"' + this._eid(o.currentKey) + '><span class="bar-lbl">' + escapeHtml(both ? o.currentLabel : o.label) + '</span>' +
        '<span class="bar-track"><span class="bar-fill tone-' + o.tone + '" style="width:' + pct(o.current).toFixed(1) + '%"></span></span>' +
        '<span class="bar-val tone-' + o.tone + '">' + escapeHtml(formatAmount(o.current, o.kind)) + '</span></div>');
    }
    if (o.previousMapped) {
      rows.push('<div class="bar-row"' + this._eid(o.previousKey) + '><span class="bar-lbl">' + escapeHtml(both ? o.previousLabel : o.label) + '</span>' +
        '<span class="bar-track"><span class="bar-fill tone-muted" style="width:' + pct(o.previous).toFixed(1) + '%"></span></span>' +
        '<span class="bar-val tone-muted">' + escapeHtml(formatAmount(o.previous, o.kind)) + '</span></div>');
    }
    return '<div class="cmp">' +
      (both ? '<div class="cmp-top"><span class="cmp-lbl">' + escapeHtml(o.label) + '</span>' + deltaHtml + '</div>' : '') +
      '<div class="bars">' + rows.join('') + '</div>' +
    '</div>';
  }

  _css() {
    return [
      '*, *::before, *::after { box-sizing: border-box; }',
      'svg { display: block; }',
      ':host { display: block; container-type: inline-size; container-name: pg-card; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; color: #f8fafc; }',
      '.card { background: linear-gradient(160deg, #0f192d, #0a1222); border: 1px solid rgba(148, 163, 184, 0.17); border-radius: 16px; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.04); padding: 16px 18px 18px; display: flex; flex-direction: column; gap: 14px; overflow: hidden; }',
      '.head { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }',
      '.title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; color: #38bdf8; }',
      '.title-wrap svg { flex: 0 0 auto; }',
      '.title { font-size: clamp(14px, 2.6cqw, 16px); font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.status-pill { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px; border-radius: 999px; font-size: 13px; font-weight: 800; white-space: nowrap; flex: 0 0 auto; background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.22); color: #e2e8f0; }',
      '.status-pill .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; box-shadow: 0 0 8px currentColor; }',
      '.st-dry { color: #cbd5e1; }',
      '.st-light, .st-rain { background: rgba(56, 189, 248, 0.15); border-color: rgba(56, 189, 248, 0.5); color: #e0f2fe; }',
      '.st-moderate { background: rgba(14, 165, 233, 0.24); border-color: rgba(56, 189, 248, 0.65); color: #f0f9ff; }',
      '.st-heavy { background: rgba(99, 102, 241, 0.24); border-color: rgba(129, 140, 248, 0.65); color: #e0e7ff; }',
      '.st-severe { background: rgba(168, 85, 247, 0.24); border-color: rgba(192, 132, 252, 0.65); color: #f3e8ff; }',
      '.st-hail { background: rgba(148, 163, 184, 0.22); border-color: rgba(226, 232, 240, 0.55); color: #f8fafc; }',
      '.st-snow { background: rgba(186, 230, 253, 0.16); border-color: rgba(186, 230, 253, 0.55); color: #f0f9ff; }',
      '.st-unknown { color: #94a3b8; }',
      '.rate { background: rgba(15, 23, 42, 0.66); border: 1px solid rgba(148, 163, 184, 0.15); border-radius: 14px; padding: 12px 14px 10px; display: flex; flex-direction: column; gap: 9px; }',
      '.rate-main { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }',
      '.rate-lbl { font-size: 15px; font-weight: 600; color: #cbd5e1; }',
      '.rate-val { font-size: clamp(24px, 5.2cqw, 32px); font-weight: 800; color: #7dd3fc; font-variant-numeric: tabular-nums; line-height: 1.05; white-space: nowrap; }',
      '.status-dry .rate-val, .status-unknown .rate-val { color: #cbd5e1; }',
      '.intensity { position: relative; height: 12px; border-radius: 999px; background: rgba(148, 163, 184, 0.16); overflow: hidden; }',
      '.intensity-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #0369a1, #38bdf8 55%, #818cf8); transition: width 0.6s ease; position: relative; }',
      '.intensity.active .intensity-fill::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(115deg, rgba(255,255,255,0) 0 10px, rgba(255,255,255,0.22) 10px 14px); background-size: 28px 100%; animation: pg-flow 1.4s linear infinite; }',
      '.status-snow .intensity-fill { background: linear-gradient(90deg, #7dd3fc, #e0f2fe); }',
      '.status-hail .intensity-fill { background: linear-gradient(90deg, #64748b, #e2e8f0); }',
      '.tick { position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(10, 18, 34, 0.75); }',
      '.scale { position: relative; height: 15px; font-size: 11.5px; font-weight: 700; color: #94a3b8; letter-spacing: 0.2px; }',
      '.scale span { position: absolute; top: 0; white-space: nowrap; }',
      '.scale .s-dry { left: 0; }',
      '.scale .s-light { left: 17%; transform: translateX(-50%); }',
      '.scale .s-mod { left: 44%; transform: translateX(-50%); }',
      '.scale .s-heavy { left: 73%; transform: translateX(-50%); }',
      '.scale .s-sev { right: 0; }',
      '.daily { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }',
      '.daily.single { grid-template-columns: minmax(0, 1fr); }',
      '.stat { background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.15); border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }',
      '.sb-lbl { font-size: 14px; font-weight: 600; color: #94a3b8; }',
      '.sb-val { font-size: clamp(24px, 5cqw, 30px); font-weight: 800; color: #f8fafc; font-variant-numeric: tabular-nums; line-height: 1.1; white-space: nowrap; }',
      '.sb-sub { font-size: 12.5px; color: #64748b; font-weight: 600; white-space: nowrap; }',
      '.comps { display: flex; flex-direction: column; gap: 16px; }',
      '.cmp { display: flex; flex-direction: column; gap: 8px; }',
      '.cmp-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }',
      '.cmp-lbl { font-size: 15px; font-weight: 700; color: #cbd5e1; }',
      '.delta { font-size: 13px; font-weight: 800; padding: 3px 10px; border-radius: 999px; white-space: nowrap; font-variant-numeric: tabular-nums; border: 1px solid transparent; }',
      '.delta.up { color: #7dd3fc; background: rgba(56, 189, 248, 0.15); border-color: rgba(56, 189, 248, 0.4); }',
      '.delta.down { color: #fcd34d; background: rgba(245, 158, 11, 0.14); border-color: rgba(245, 158, 11, 0.38); }',
      '.delta.even { color: #cbd5e1; background: rgba(148, 163, 184, 0.14); border-color: rgba(148, 163, 184, 0.3); }',
      '.bars { display: flex; flex-direction: column; gap: 6px; }',
      '.bar-row { display: grid; grid-template-columns: 92px minmax(0, 1fr) 78px; align-items: center; gap: 10px; }',
      '.bar-lbl { font-size: 13.5px; font-weight: 600; color: #94a3b8; white-space: nowrap; }',
      '.bar-track { height: 9px; border-radius: 999px; background: rgba(148, 163, 184, 0.16); overflow: hidden; }',
      '.bar-fill { display: block; height: 100%; border-radius: 999px; transition: width 0.6s ease; }',
      '.bar-fill.tone-blue { background: linear-gradient(90deg, #0284c7, #38bdf8); }',
      '.bar-fill.tone-green { background: linear-gradient(90deg, #059669, #34d399); }',
      '.bar-fill.tone-muted { background: rgba(148, 163, 184, 0.55); }',
      '.bar-val { font-size: 17px; font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }',
      '.bar-val.tone-blue { color: #38bdf8; }',
      '.bar-val.tone-green { color: #34d399; }',
      '.bar-val.tone-muted { color: #cbd5e1; font-weight: 700; }',
      '.extras { display: flex; flex-wrap: wrap; gap: 8px; }',
      '.chip { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px; border-radius: 999px; background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.2); font-size: 13px; white-space: nowrap; }',
      '.chip-lbl { color: #94a3b8; font-weight: 600; }',
      '.chip-val { color: #f8fafc; font-weight: 800; font-variant-numeric: tabular-nums; }',
      '.head-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }',
      '.head-rate { font-size: 14px; font-weight: 700; color: #38bdf8; letter-spacing: 0.3px; white-space: nowrap; font-variant-numeric: tabular-nums; }',
      '.cmp-compact { display: flex; flex-direction: column; gap: 5px; }',
      '.cmp-c-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }',
      '.cmp-c-lbl { font-size: 15px; font-weight: 600; color: #cbd5e1; white-space: nowrap; }',
      '.cmp-c-val { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }',
      '.cmp-c-val .tone-blue { color: #38bdf8; }',
      '.cmp-c-val .tone-green { color: #34d399; }',
      '.cmp-muted { color: #94a3b8; font-weight: 700; }',
      '.cmp-c-track { height: 8px; border-radius: 999px; background: rgba(148, 163, 184, 0.16); overflow: hidden; }',
      '.empty { font-size: 14px; color: #94a3b8; padding: 6px 0; }',
      '[data-eid] { cursor: pointer; }',
      '.card.density-compact { padding: 12px 14px 13px; gap: 10px; }',
      '.density-compact .rate { padding: 9px 12px 8px; gap: 7px; }',
      '.density-compact .stat { padding: 10px 12px; }',
      '.density-compact .sb-val { font-size: clamp(21px, 4.4cqw, 26px); }',
      '.density-compact .rate-val { font-size: clamp(21px, 4.4cqw, 27px); }',
      '.density-compact .comps { gap: 11px; }',
      '.card.density-comfortable { padding: 20px 22px 22px; gap: 18px; }',
      '.density-comfortable .stat { padding: 18px 18px; }',
      '.density-comfortable .sb-val { font-size: clamp(26px, 5.4cqw, 34px); }',
      '@keyframes pg-flow { from { background-position: 0 0; } to { background-position: 28px 0; } }',
      '@container pg-card (max-width: 460px) {',
      '  .card { padding: 14px; gap: 12px; }',
      '  .card.density-comfortable { padding: 16px; gap: 14px; }',
      '  .bar-row { grid-template-columns: 80px minmax(0, 1fr) 70px; gap: 8px; }',
      '  .stat { padding: 12px; }',
      '}',
      '@container pg-card (max-width: 370px) {',
      '  .head { flex-wrap: wrap; }',
      '  .daily { gap: 8px; }',
      '  .bar-row { grid-template-columns: 74px minmax(0, 1fr) 64px; gap: 7px; }',
      '  .bar-lbl { font-size: 12.5px; }',
      '  .bar-val { font-size: 15.5px; }',
      '  .scale { font-size: 10.5px; }',
      '}',
      '@media (prefers-reduced-motion: reduce) { .intensity-fill, .bar-fill { transition: none; } .intensity.active .intensity-fill::after { animation: none; } }',
    ].join('');
  }
}

class PrecipglassCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = normalizeConfig({});
    this._hass = null;
    this._rendered = false;
    this._form = null;
    this._detectStatus = '';
  }

  setConfig(config) {
    this._config = normalizeConfig(config);
    if (!this._rendered) this._render();
    this._syncAll();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._rendered) this._syncForm();
  }

  _emit(next) {
    this._config = normalizeConfig(next);
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: this._config },
      bubbles: true,
      composed: true,
    }));
  }

  _update(patch) {
    this._emit({ ...this._config, ...patch });
    this._syncAll();
  }

  _toggleRow(key, label) {
    return '<label class="toggle-row">' +
      '<span class="toggle-lbl">' + escapeHtml(label) + '</span>' +
      '<input type="checkbox" class="toggle-chk" data-key="' + key + '" />' +
      '<span class="switch-ui"></span>' +
    '</label>';
  }

  _render() {
    this._rendered = true;
    this.shadowRoot.innerHTML =
      '<style>' +
        '*, *::before, *::after { box-sizing: border-box; }' +
        ':host { display: block; font-family: var(--paper-font-body1_-_font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif); color: var(--primary-text-color, #e2e8f0); }' +
        '.wrap { display: flex; flex-direction: column; gap: 12px; padding: 4px 0 8px; }' +
        'details.sec { border: 1px solid var(--divider-color, rgba(148, 163, 184, 0.24)); border-radius: 12px; background: var(--card-background-color, rgba(15, 23, 42, 0.35)); overflow: hidden; }' +
        'details.sec > summary { list-style: none; cursor: pointer; padding: 12px 14px; font-size: 14px; font-weight: 700; color: var(--primary-text-color, #e2e8f0); display: flex; align-items: center; justify-content: space-between; user-select: none; background: var(--secondary-background-color, rgba(148, 163, 184, 0.08)); }' +
        'details.sec > summary::-webkit-details-marker { display: none; }' +
        'details.sec > summary::after { content: "▾"; font-size: 13px; color: var(--secondary-text-color, #94a3b8); transition: transform 0.15s ease; }' +
        'details.sec:not([open]) > summary::after { transform: rotate(-90deg); }' +
        '.sec-body { padding: 14px; display: flex; flex-direction: column; gap: 12px; border-top: 1px solid var(--divider-color, rgba(148, 163, 184, 0.16)); }' +
        '.grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }' +
        '@media (max-width: 520px) { .grid2 { grid-template-columns: 1fr; } }' +
        '.fld { display: flex; flex-direction: column; gap: 5px; min-width: 0; }' +
        '.fld label { font-size: 12.5px; font-weight: 600; color: var(--secondary-text-color, #94a3b8); }' +
        '.fld input[type="text"], .fld select { width: 100%; padding: 8px 10px; border-radius: 9px; border: 1px solid var(--divider-color, rgba(148, 163, 184, 0.3)); background: var(--secondary-background-color, rgba(15, 23, 42, 0.55)); color: var(--primary-text-color, #f1f5f9); font-size: 13.5px; font-family: inherit; outline: none; }' +
        '.fld select option { color: var(--primary-text-color, #f1f5f9); background: var(--card-background-color, #ffffff); }' +
        '.fld input:focus, .fld select:focus { border-color: var(--primary-color, #38bdf8); }' +
        '.toggle-list { display: flex; flex-direction: column; gap: 6px; }' +
        '.toggle-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; padding: 4px 0; user-select: none; }' +
        '.toggle-lbl { font-size: 13.5px; font-weight: 500; color: var(--primary-text-color, #e2e8f0); }' +
        '.toggle-chk { position: absolute; opacity: 0; width: 0; height: 0; }' +
        '.switch-ui { position: relative; width: 38px; height: 22px; border-radius: 999px; background: var(--switch-unchecked-track-color, rgba(148, 163, 184, 0.45)); transition: background 0.18s ease; flex: 0 0 auto; }' +
        '.switch-ui::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.3); transition: transform 0.18s ease; }' +
        '.toggle-chk:checked + .switch-ui { background: var(--primary-color, #38bdf8); }' +
        '.toggle-chk:checked + .switch-ui::after { transform: translateX(16px); }' +
        '.toggle-chk:focus-visible + .switch-ui { outline: 2px solid var(--primary-color, #38bdf8); outline-offset: 2px; }' +
        '.bar-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }' +
        '.btn { padding: 8px 14px; border-radius: 9px; font-family: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }' +
        '.btn-primary { background: var(--primary-color, #0284c7); color: var(--text-primary-color, #ffffff); border: 1px solid var(--primary-color, #0284c7); }' +
        '.btn-primary:hover { filter: brightness(1.08); }' +
        '.btn-secondary { border: 1px solid var(--divider-color, rgba(148, 163, 184, 0.4)); background: var(--secondary-background-color, rgba(30, 41, 59, 0.7)); color: var(--primary-text-color, #e2e8f0); }' +
        '.hint { font-size: 12.5px; line-height: 1.45; color: var(--secondary-text-color, #94a3b8); }' +
        '.status-note { font-size: 12.5px; color: var(--primary-color, #0369a1); font-weight: 600; }' +
        '.status-note:empty { display: none; }' +
        'ha-form { display: block; width: 100%; }' +
      '</style>' +
      '<div class="wrap">' +
        '<details class="sec" open>' +
          '<summary>General &amp; Layout</summary>' +
          '<div class="sec-body">' +
            '<div class="grid2">' +
              '<div class="fld"><label for="pg-title">Title</label><input id="pg-title" type="text" data-text="title" placeholder="Precipitation" /></div>' +
              '<div class="fld"><label for="pg-density">Density</label><select id="pg-density" data-select="density">' +
                '<option value="compact">Compact</option>' +
                '<option value="standard">Standard</option>' +
                '<option value="comfortable">Comfortable</option>' +
              '</select></div>' +
              '<div class="fld"><label for="pg-rate-style">Rain Rate Placement</label><select id="pg-rate-style" data-select="rate_style">' +
                '<option value="meter">Intensity Meter Box</option>' +
                '<option value="header">Inline in Header</option>' +
              '</select></div>' +
              '<div class="fld"><label for="pg-comp-style">Comparison Style</label><select id="pg-comp-style" data-select="comparison_style">' +
                '<option value="paired">Paired Bars + Delta</option>' +
                '<option value="compact_bar">Compact Single Bar</option>' +
              '</select></div>' +
            '</div>' +
          '</div>' +
        '</details>' +
        '<details class="sec" open>' +
          '<summary>Precipitation Entities</summary>' +
          '<div class="sec-body">' +
            '<div class="bar-actions">' +
              '<button type="button" class="btn btn-primary" id="btn-detect">Auto-Detect Entities</button>' +
              '<button type="button" class="btn btn-secondary" id="btn-clear">Clear Entities</button>' +
            '</div>' +
            '<span class="status-note" id="detect-status"></span>' +
            '<div class="hint">Every entity is optional. The card adapts to whichever ones you map. Amounts follow each entity\'s unit (in or mm).</div>' +
            '<div id="entity-form"></div>' +
          '</div>' +
        '</details>' +
        '<details class="sec" open>' +
          '<summary>Visible Sections</summary>' +
          '<div class="sec-body"><div class="toggle-list">' +
            this._toggleRow('show_header', 'Show Header') +
            this._toggleRow('show_title_icon', 'Show Title Icon') +
            this._toggleRow('show_status', 'Show Precipitation Status Pill') +
            this._toggleRow('show_rate', 'Show Rain Rate') +
            this._toggleRow('show_daily', 'Show Today & Yesterday') +
            this._toggleRow('show_daily_subtitles', 'Show Daily Subtitles') +
            this._toggleRow('show_month', 'Show Month vs Last Month') +
            this._toggleRow('show_year', 'Show Year-to-Date vs Last Year') +
            this._toggleRow('show_extras', 'Show Rain Days & Last Rain') +
          '</div></div>' +
        '</details>' +
      '</div>';

    const root = this.shadowRoot;
    root.querySelector('input[data-text]').addEventListener('input', (ev) => this._update({ title: ev.target.value }));
    root.querySelectorAll('select[data-select]').forEach((sel) => {
      sel.addEventListener('change', () => this._update({ [sel.dataset.select]: sel.value }));
    });
    root.querySelectorAll('input.toggle-chk').forEach((chk) => {
      chk.addEventListener('change', () => this._update({ [chk.dataset.key]: chk.checked }));
    });

    const amountDomains = ['sensor', 'input_number'];
    const schema = [
      { name: 'rain_rate_entity', label: 'Rain Rate', selector: { entity: { domain: ['sensor'] } } },
      { name: 'precip_type_entity', label: 'Precipitation Type (Optional)', selector: { entity: { domain: ['sensor'] } } },
      { name: 'today_entity', label: 'Today', selector: { entity: { domain: amountDomains } } },
      { name: 'yesterday_entity', label: 'Yesterday', selector: { entity: { domain: amountDomains } } },
      { name: 'month_entity', label: 'This Month', selector: { entity: { domain: amountDomains } } },
      { name: 'last_month_entity', label: 'Last Month', selector: { entity: { domain: amountDomains } } },
      { name: 'ytd_entity', label: 'Year-to-Date', selector: { entity: { domain: amountDomains } } },
      { name: 'last_year_entity', label: 'Last Year', selector: { entity: { domain: amountDomains } } },
      { name: 'rain_days_entity', label: 'Rain Days This Year (Optional)', selector: { entity: { domain: amountDomains } } },
      { name: 'last_rain_entity', label: 'Last Rain Event (Optional)', selector: { entity: { domain: ['sensor', 'input_text', 'input_datetime'] } } },
    ];
    const form = document.createElement('ha-form');
    form.schema = schema;
    form.computeLabel = (s) => s.label || s.name;
    form.addEventListener('value-changed', (ev) => {
      ev.stopPropagation();
      const value = ev.detail.value || {};
      const patch = {};
      ENTITY_KEYS.forEach((key) => {
        patch[key] = value[key] || '';
      });
      this._detectStatus = '';
      this._update(patch);
    });
    this._form = form;
    root.getElementById('entity-form').appendChild(form);

    root.getElementById('btn-detect').addEventListener('click', () => {
      const found = autoDetectEntities(this._hass);
      const count = Object.keys(found).length;
      this._detectStatus = count
        ? 'Auto-detected ' + count + ' precipitation ' + (count === 1 ? 'entity' : 'entities') + '.'
        : 'No precipitation entities found. Pick them manually.';
      this._update(found);
    });
    root.getElementById('btn-clear').addEventListener('click', () => {
      const patch = {};
      ENTITY_KEYS.forEach((key) => { patch[key] = ''; });
      this._detectStatus = 'Entities cleared. The card shows demo data until entities are mapped.';
      this._update(patch);
    });
    this._syncAll();
  }

  _syncForm() {
    if (!this._form) return;
    const data = {};
    ENTITY_KEYS.forEach((key) => {
      if (this._config[key]) data[key] = this._config[key];
    });
    this._form.data = data;
    if (this._hass) this._form.hass = this._hass;
  }

  _syncAll() {
    if (!this._rendered) return;
    const root = this.shadowRoot;
    const c = this._config;
    const title = root.querySelector('input[data-text]');
    if (title && root.activeElement !== title) title.value = c.title;
    root.querySelectorAll('select[data-select]').forEach((sel) => {
      sel.value = String(c[sel.dataset.select] ?? '');
    });
    root.querySelectorAll('input.toggle-chk').forEach((chk) => {
      chk.checked = Boolean(c[chk.dataset.key]);
    });
    const note = root.getElementById('detect-status');
    if (note) note.textContent = this._detectStatus;
    this._syncForm();
  }
}

if (!customElements.get('precipglass-card')) {
  customElements.define('precipglass-card', PrecipglassCard);
}
if (!customElements.get('precipglass-card-editor')) {
  customElements.define('precipglass-card-editor', PrecipglassCardEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'precipglass-card')) {
  window.customCards.push({
    type: 'precipglass-card',
    name: 'Precipglass Card',
    description: 'Dark-glass precipitation card with live rain rate and intensity, status pill, today and yesterday totals, and month and year comparisons — fully editable in the UI.',
    preview: true,
    documentationURL: 'https://github.com/iBgeek/precipglass-card',
  });
}
