function createSessionDetails(shadow, trigger, isZh = false) {
  const t = (zh, en) => (isZh ? zh : en);
  const localeTag = isZh ? 'zh-CN' : 'en-US';
  const template = document.createElement('template');
  template.innerHTML = `
    <style>
      .session-detail { display: none; position: fixed; inset: auto; margin: 0; box-sizing: border-box;
        width: min(548px, calc(100vw - 16px)); padding: 0; overflow: auto; overscroll-behavior: contain;
        border: 1px solid var(--ct-rule); border-radius: 14px; font-size: 12px;
        background: var(--ct-card); color: var(--color-text-primary, CanvasText);
        box-shadow: light-dark(0 12px 32px rgb(0 0 0 / .14), 0 16px 40px rgb(0 0 0 / .28)); font-variant-numeric: tabular-nums; -webkit-app-region: no-drag; }
      .session-detail:popover-open { display: block; }
      .session-detail-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 13px 15px 10px; }
      .session-title-wrap { min-width: 0; flex: 1; }
      .session-detail h2, .session-detail h3, .session-detail p { margin: 0; }
      .session-detail h2 { font-size: 14px; font-weight: 650; letter-spacing: -.01em; }
      .session-meta-row { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
      .session-meta-row[hidden] { display: none; }
      .session-header-actions { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; }
      .session-currency { margin: 0; padding: 2px 7px; height: 22px; border-radius: 999px; border: 1px solid var(--ct-rule);
        background: var(--ct-fill); color: var(--ct-muted); font: inherit; font-size: 10.5px; font-weight: 620; cursor: pointer; line-height: 1;
        transition: border-color 120ms ease-out, color 120ms ease-out, background-color 120ms ease-out; }
      .session-currency:hover { border-color: color-mix(in srgb, var(--ct-context) 35%, var(--ct-rule)); color: var(--ct-context); }
      .session-close, .session-tab { margin: 0; border: 0; cursor: pointer; background: transparent; color: inherit; font: inherit; }
      .session-close { flex-shrink: 0; width: 24px; height: 24px; border-radius: 7px; color: var(--ct-muted); font-size: 17px; line-height: 1;
        transition: background-color 120ms ease-out, color 120ms ease-out; }
      .session-close:hover { background: var(--ct-hover); color: inherit; }
      .session-detail :focus-visible { outline: 1px solid var(--ct-context); outline-offset: -1px; }
      .session-tabs { position: relative; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px;
        margin: 0 14px; padding: 3px; border-radius: 999px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .session-tab-glider { position: absolute; left: 3px; top: 3px; bottom: 3px; width: calc((100% - 14px) / 3);
        border-radius: 999px; pointer-events: none; box-sizing: border-box;
        background: light-dark(color-mix(in srgb, #2563eb 12%, #ffffff), color-mix(in srgb, #3b82f6 22%, #1d2638));
        border: 1px solid light-dark(color-mix(in srgb, #2563eb 28%, transparent), color-mix(in srgb, #60a5fa 32%, transparent));
        box-shadow: light-dark(0 1px 4px rgb(37 99 235 / .12), 0 1px 6px rgb(0 0 0 / .28));
        transition: transform 360ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      .session-tab { position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        padding: 5px 8px; border-radius: 999px; white-space: nowrap; color: var(--ct-muted); font-size: 12px; font-weight: 520;
        transition: color 240ms ease-out; }
      .session-tab svg { flex-shrink: 0; opacity: .82; transition: opacity 240ms ease-out; }
      .session-tab:hover { color: inherit; }
      .session-tab[aria-selected="true"] { color: light-dark(#1d4ed8, #93c5fd); font-weight: 620; }
      .session-tab[aria-selected="true"] svg { opacity: 1; }
      .tab-badge { font-size: 11px; opacity: .85; font-weight: 540; }
      .session-page { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; }
      .session-page[hidden] { display: none; }
      @keyframes ct-slide-right { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }
      @keyframes ct-slide-left { from { opacity: 0; transform: translateX(-16px); } to { opacity: 1; transform: translateX(0); } }
      .session-page.slide-right { animation: ct-slide-right 340ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      .session-page.slide-left { animation: ct-slide-left 340ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      @media (prefers-reduced-motion: reduce) {
        .session-tab-glider { transition: none; }
        .session-page.slide-right, .session-page.slide-left { animation: none; }
      }
      .session-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .session-summary-sub { gap: 6px; }
      .session-stat { min-width: 0; padding: 10px 10px; background: var(--ct-elevated);
        border: 1px solid var(--ct-rule); border-radius: 10px; }
      .session-summary-sub .session-stat { padding: 8px 10px; }
      .session-stat span { display: block; color: var(--ct-muted); font-size: 10.5px; line-height: 1.3; }
      .session-stat strong { display: block; margin-top: 5px; font-size: clamp(13px, 1.8vw, 17px);
        font-weight: 660; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; letter-spacing: -.3px; }
      .session-summary-sub .session-stat strong { margin-top: 3px; font-size: 13px; letter-spacing: -.15px; }
      .session-stat strong[data-stat="speed"], .session-stat strong[data-stat="average"] { color: var(--ct-speed); }
      .session-section { padding: 11px 12px; background: var(--ct-elevated); border: 1px solid var(--ct-rule); border-radius: 10px; }
      .session-section[hidden] { display: none; }
      .session-section-head, .session-quota-label { display: flex; align-items: center; justify-content: space-between;
        gap: 5px 10px; flex-wrap: wrap; }
      .session-detail h3 { font-size: 12px; font-weight: 630; }
      .session-note { color: var(--ct-muted); font-size: 10.5px; line-height: 1.45; }
      .session-badge { display: inline-flex; align-items: center; max-width: 100%; padding: 1px 6px; border-radius: 999px;
        font-size: 10px; font-weight: 560; background: var(--ct-fill); border: 1px solid var(--ct-rule); color: var(--ct-muted);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .session-badge.accent { color: var(--ct-context); border-color: color-mix(in srgb, var(--ct-context) 32%, var(--ct-rule)); }
      .session-badge.failed { color: var(--ct-danger); border-color: color-mix(in srgb, var(--ct-danger) 35%, var(--ct-rule)); }
      .session-section > .session-note { margin-top: 6px; }
      .session-meter { display: flex; width: 100%; height: 6px; margin: 9px 0 8px;
        background: var(--ct-rule); border-radius: 999px; overflow: hidden; }
      .session-meter i { flex-shrink: 0; width: 0%; transition: width 360ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      .session-meter .cached { background: var(--ct-ctx-tone); }
      .session-meter .uncached { background: color-mix(in srgb, var(--ct-ctx-tone) 48%, var(--ct-muted)); }
      .session-legend { display: flex; gap: 6px 14px; flex-wrap: wrap; color: var(--ct-muted); font-size: 10.5px; }
      .session-legend-key { display: inline-flex; align-items: center; gap: 5px; }
      .session-legend-key i { width: 7px; height: 7px; border-radius: 2px; background: var(--ct-ctx-tone); }
      .session-legend-key.uncached i { background: color-mix(in srgb, var(--ct-ctx-tone) 48%, var(--ct-muted)); }
      .session-legend-key b { color: var(--color-text-primary, CanvasText); font-weight: 620; }
      .session-quota-row { margin-top: 10px; }
      .session-quota-row .session-meter { margin: 5px 0 0; }
      .session-quota-row .session-meter i { background: var(--ct-context); }
      .session-quota-row[data-tone="warn"] .session-meter i { background: var(--ct-warn); }
      .session-quota-row[data-tone="danger"] .session-meter i { background: var(--ct-danger); }
      .session-quota-row[data-expired] .session-meter i { background: var(--ct-muted); }
      .session-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 6px; }
      .session-table th, .session-table td { text-align: right; padding: 6px 4px 6px 8px; border-bottom: 1px solid var(--ct-rule); vertical-align: top; }
      .session-table tbody tr:hover td { background: var(--ct-fill); }
      .session-table tbody tr:last-child > * { border-bottom: 0; }
      .session-table th:first-child, .session-table td:first-child { padding-inline-start: 0; text-align: left; }
      .session-table th { color: var(--ct-muted); font-size: 10px; font-weight: 550; }
      .session-table td { white-space: nowrap; }
      .session-table td:first-child { white-space: normal; word-break: break-word; }
      .session-table .session-empty { height: 34px; text-align: center; color: var(--ct-muted); }
      .session-step-scroll { max-height: 196px; overflow: auto; margin-top: 4px; }
      .session-step-scroll th { position: sticky; top: 0; background: var(--ct-elevated); z-index: 1; }
      .session-step-head { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
      .session-step-sub, .session-cell-sub { margin-top: 2px; color: var(--ct-muted); font-size: 10px; line-height: 1.3; word-break: break-word; }
      .session-tools { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
      .session-tool-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 7px; border-radius: 7px;
        font-size: 10.5px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .session-tool-chip b { color: var(--ct-muted); font-weight: 600; }
      .session-history-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
      .session-history-card { margin: 0; padding: 8px 9px; background: var(--ct-elevated); border: 1px solid var(--ct-rule); border-radius: 10px;
        text-align: left; color: inherit; font: inherit; cursor: pointer;
        transition: background-color 120ms ease-out, border-color 120ms ease-out; }
      .session-history-card:hover { background: var(--ct-fill); }
      .session-history-card[aria-pressed="true"] { border-color: var(--ct-context);
        background: color-mix(in srgb, var(--ct-context) 10%, var(--ct-elevated)); }
      .session-history-card span { display: block; color: var(--ct-muted); font-size: 10px; }
      .session-history-card strong { display: block; margin-top: 3px; font-size: 14px; font-weight: 660; letter-spacing: -.2px; }
      .session-history-card em { display: block; margin-top: 2px; font-style: normal; color: var(--ct-muted); font-size: 10px; }
      .hero-head, .hero-split-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
      .hero-span { color: var(--ct-muted); font-size: 11px; font-weight: 550; }
      .pill-switch { position: relative; display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 999px;
        background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .pill-glider { position: absolute; top: 2px; bottom: 2px; left: 0; border-radius: 999px; pointer-events: none; z-index: 0;
        background: light-dark(color-mix(in srgb, #2563eb 13%, #ffffff), color-mix(in srgb, #3b82f6 24%, #1d2638));
        box-shadow: inset 0 0 0 1px light-dark(color-mix(in srgb, #2563eb 28%, transparent), color-mix(in srgb, #60a5fa 32%, transparent));
        transition: transform 340ms cubic-bezier(0.25, 0.85, 0.3, 1), width 340ms cubic-bezier(0.25, 0.85, 0.3, 1), opacity 200ms ease-out; }
      .pill-switch.subtle .pill-glider {
        background: light-dark(#ffffff, color-mix(in srgb, #ffffff 11%, var(--ct-elevated)));
        box-shadow: light-dark(0 1px 3px rgb(0 0 0 / .14), inset 0 0 0 1px rgb(255 255 255 / .10), 0 1px 2px rgb(0 0 0 / .28)); }
      .pill-switch button { position: relative; z-index: 1; margin: 0; border: 0; padding: 3px 8px; border-radius: 999px; background: transparent;
        color: var(--ct-muted); font: inherit; font-size: 10.5px; font-weight: 540; cursor: pointer;
        transition: color 240ms ease-out, background-color 240ms ease-out; }
      .pill-switch button:hover { color: inherit; }
      .pill-switch button[aria-pressed="true"] {
        background: light-dark(color-mix(in srgb, #2563eb 13%, #ffffff), color-mix(in srgb, #3b82f6 24%, #1d2638));
        color: light-dark(#1d4ed8, #93c5fd); font-weight: 620;
        box-shadow: inset 0 0 0 1px light-dark(color-mix(in srgb, #2563eb 28%, transparent), color-mix(in srgb, #60a5fa 32%, transparent)); }
      .pill-switch.subtle button[aria-pressed="true"] { background: var(--ct-elevated); color: inherit;
        box-shadow: light-dark(0 1px 3px rgb(0 0 0 / .12), 0 1px 2px rgb(0 0 0 / .24)); }
      .pill-switch.has-glider button[aria-pressed="true"] { background: transparent; box-shadow: none; }
      @keyframes ct-reveal { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
      @keyframes ct-fade { from { opacity: 0.45; } to { opacity: 1; } }
      .usage-morph { animation: ct-fade 340ms ease-out; }
      .session-summary-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
      .session-summary-4 .session-stat { padding: 8px 9px; }
      .session-summary-4 .session-stat strong { margin-top: 3px; font-size: 13px; letter-spacing: -.15px; }
      .session-stat strong[data-stat="cost"] { color: var(--ct-context); }
      .session-stat strong[data-stat="cache-hit"] { color: var(--ct-speed); }
      .stat-row { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-top: 5px; }
      .stat-row strong { margin-top: 0; }
      .ov-spark { width: 54px; height: 20px; flex-shrink: 0; overflow: visible; }
      .date-range-bar { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 8px; flex-wrap: wrap;
        animation: ct-reveal 300ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      .date-range-bar[hidden] { display: none; }
      .date-input { padding: 3px 7px; border-radius: 7px; border: 1px solid var(--ct-rule); background: var(--ct-fill);
        color: inherit; font: inherit; font-size: 11px; color-scheme: light dark; }
      .date-sep { color: var(--ct-muted); font-size: 11px; }
      .analytics-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-top: 9px; }
      .analytics-card { padding: 6px 8px; border-radius: 8px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .analytics-card span { display: block; color: var(--ct-muted); font-size: 9.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .analytics-card strong { display: block; margin-top: 2px; font-size: 12.5px; font-weight: 660; letter-spacing: -.15px; }
      .a-card { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--ct-rule); }
      .a-card-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
      .a-card-title { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 630; }
      .a-fit-wrap { position: relative; }
      .a-fit-svg { display: block; width: 100%; height: 118px; overflow: visible; cursor: crosshair; margin-top: 4px; user-select: none; -webkit-user-select: none; touch-action: none; }
      .chart-brush { fill: light-dark(rgb(37 99 235 / .16), rgb(79 143 247 / .22)); stroke: light-dark(#2563eb, #4f8ff7); stroke-width: 1; pointer-events: none; }
      .a-ci-band { fill: light-dark(#2563eb, #4f8ff7); fill-opacity: .14; stroke: light-dark(#2563eb, #4f8ff7); stroke-opacity: .24; stroke-width: .75; }
      .a-fit-line { fill: none; stroke: light-dark(#2563eb, #4f8ff7); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
      .a-ols-line { stroke: var(--ct-muted); stroke-width: 1.1; stroke-dasharray: 3.5 3; opacity: .78; }
      .a-dot { fill: light-dark(#2563eb, #60a5fa); fill-opacity: .45; }
      .a-axis-txt { fill: var(--ct-muted); font-size: 9px; font-family: inherit; }
      .a-fit-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: 4px; font-size: 10px; color: var(--ct-muted); }
      .a-leg { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .a-leg-item { display: inline-flex; align-items: center; gap: 4px; }
      .a-leg-dot { width: 6px; height: 6px; border-radius: 999px; background: light-dark(#2563eb, #60a5fa); opacity: .7; }
      .a-leg-line { width: 10px; height: 2px; border-radius: 1px; background: light-dark(#2563eb, #4f8ff7); }
      .a-leg-ci { width: 9px; height: 6px; border-radius: 2px; background: light-dark(rgb(37 99 235 / .22), rgb(79 143 247 / .26)); border: 1px solid light-dark(rgb(37 99 235 / .45), rgb(79 143 247 / .45)); }
      .a-leg-ols { width: 10px; border-top: 1.5px dashed var(--ct-muted); }
      .a-models-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
      .smodel-card { padding: 8px 10px; border-radius: 9px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .smodel-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11.5px; }
      .smodel-name { font-weight: 620; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .smodel-right { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }
      .smodel-pct { padding: 1px 6px; border-radius: 999px; font-size: 10px; font-weight: 620; color: var(--ct-speed);
        background: color-mix(in srgb, var(--ct-speed) 14%, transparent); border: 1px solid color-mix(in srgb, var(--ct-speed) 28%, transparent); }
      .smodel-bar { display: flex; height: 5px; margin: 6px 0; border-radius: 999px; background: var(--ct-rule); overflow: hidden; }
      .smodel-bar-inner { display: flex; height: 100%; border-radius: 999px; overflow: hidden; transition: width 220ms ease-out; }
      .smodel-bar-inner i { height: 100%; }
      .s-reason { background: light-dark(#16a34a, #22c55e); }
      .dot-re { background: light-dark(#16a34a, #22c55e); }
      .smodel-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; font-size: 10px; color: var(--ct-muted); }
      .smodel-dots { display: inline-flex; align-items: center; gap: 7px; flex-wrap: wrap; }
      .smodel-dots span { display: inline-flex; align-items: center; gap: 3px; }
      .smodel-dots i { width: 5.5px; height: 5.5px; border-radius: 999px; }
      .smodel-empty { padding: 14px 0; text-align: center; color: var(--ct-muted); font-size: 11px; }
      .analytics-sub-head { margin: 10px 0 4px; font-size: 11px; font-weight: 600; color: var(--ct-muted); }
      @media (prefers-reduced-motion: reduce) {
        .pill-glider, .session-tab-glider, .session-page.slide-right, .session-page.slide-left, .date-range-bar, .usage-morph { transition: none !important; animation: none !important; }
      }
      .hero-kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
      .hero-kpi-lbl { display: flex; align-items: center; gap: 5px; color: var(--ct-muted); font-size: 10.5px; }
      .hero-kpi-lbl i { width: 6px; height: 6px; border-radius: 999px; flex-shrink: 0; }
      .hero-kpi-val { margin-top: 3px; font-size: 17px; font-weight: 680; letter-spacing: -.3px; line-height: 1.15; }
      .hero-kpi-val.accent { color: var(--ct-context); }
      .hero-kpi-val small, .hero-kpi-sub { font-size: 10.5px; font-weight: 500; color: var(--ct-muted); margin-left: 3px; }
      .hero-split { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
      .hero-split[hidden], .hero-stack[hidden] { display: none; }
      .hero-split-val { margin-top: 3px; font-size: 13px; font-weight: 640; }
      .hero-split-val span { margin-left: 4px; font-size: 10.5px; font-weight: 500; color: var(--ct-muted); }
      .hero-stack { display: flex; width: 100%; height: 6px; margin-top: 10px; border-radius: 999px; background: var(--ct-rule); overflow: hidden; }
      .hero-stack i { height: 100%; transition: width 360ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      .hero-stack .s-in { background: light-dark(#d97706, #fb923c); }
      .hero-stack .s-ca { background: light-dark(#2563eb, #4f8ff7); }
      .hero-stack .s-out { background: light-dark(#0d9488, #2dd4bf); }
      .dot-in { background: light-dark(#d97706, #fb923c); }
      .dot-ca { background: light-dark(#2563eb, #4f8ff7); }
      .dot-out { background: light-dark(#0d9488, #2dd4bf); }
      .trend-wrap { position: relative; margin-top: 8px; }
      .trend-peak-row { display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 2px; min-height: 18px; flex-wrap: wrap; }
      .trend-peak-row[hidden] { display: none; }
      .trend-peak { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 10px; font-weight: 600;
        background: color-mix(in srgb, var(--ct-context) 14%, var(--ct-fill)); border: 1px solid color-mix(in srgb, var(--ct-context) 34%, var(--ct-rule)); }
      .trend-reset { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 10px; font-weight: 600;
        color: var(--ct-text); background: var(--ct-fill); border: 1px solid var(--ct-rule); cursor: pointer; font-family: inherit; }
      .trend-reset:hover { border-color: var(--ct-context); color: var(--ct-context); }
      .trend-reset[hidden] { display: none; }
      .trend-svg { display: block; width: 100%; height: 124px; overflow: visible; cursor: crosshair; user-select: none; -webkit-user-select: none; touch-action: none; }
      .trend-x { display: flex; justify-content: space-between; margin-top: 4px; color: var(--ct-muted); font-size: 10px; }
      .trend-tip { position: absolute; top: 24px; left: 8px; padding: 4px 8px; border-radius: 7px; font-size: 10.5px;
        background: var(--ct-card); border: 1px solid var(--ct-rule); box-shadow: light-dark(0 4px 12px rgb(0 0 0 / .14), 0 6px 18px rgb(0 0 0 / .32)); pointer-events: none; white-space: nowrap; z-index: 2; }
      .seg-pct { color: var(--ct-speed); font-weight: 600; margin-right: 6px; }
      .calls-table { font-size: 10.5px; }
      .calls-table th, .calls-table td { padding: 5px 4px; }
      .calls-table .col-seq { color: var(--ct-muted); text-align: left; white-space: nowrap; }
      .calls-table .col-spd { font-weight: 640; }
      .calls-table .col-cache { color: var(--ct-speed); font-weight: 620; }
      .calls-table .col-cost { color: inherit; font-weight: 560; }
      .session-step-scroll.tall { max-height: 360px; }
      .session-bars { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
      .session-bar-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 11px; }
      .session-bar-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 540; }
      .session-bar-val { flex-shrink: 0; color: var(--ct-muted); font-size: 10.5px; }
      .session-bar-track { height: 5px; margin-top: 4px; border-radius: 999px; background: var(--ct-rule); overflow: hidden; }
      .session-bar-track i { display: block; height: 100%; border-radius: 999px; background: var(--ct-context); transition: width 360ms cubic-bezier(0.25, 0.85, 0.3, 1); }
      @media (max-width: 420px) {
        .session-history-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 360px) {
        .session-summary { gap: 5px; }
        .session-stat { padding: 8px 6px; }
      }
    </style>
    <section class="session-detail" id="ct-session-detail" popover="manual" role="dialog" aria-labelledby="ct-session-heading">
      <header class="session-detail-header">
        <div class="session-title-wrap">
          <h2 id="ct-session-heading">${t('当前聊天', 'Current Chat')}</h2>
          <div class="session-meta-row" data-meta-row hidden></div>
        </div>
        <div class="session-header-actions">
          <button class="session-currency" type="button" data-currency-toggle aria-label="${t('切换计价币种', 'Toggle currency')}">$ USD</button>
          <button class="session-close" type="button" aria-label="${t('关闭详情', 'Close details')}">×</button>
        </div>
      </header>
      <div class="session-tabs" role="tablist" aria-label="${t('会话详情', 'Session details')}">
        <span class="session-tab-glider" aria-hidden="true"></span>
        <button class="session-tab" id="ct-tab-overview" type="button" role="tab" aria-controls="ct-page-overview" aria-selected="true">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8h2.6l1.7-4.5 2.4 9 2-5.5 1.3 1H14.5"/></svg>
          <span>${t('概览', 'Overview')}</span>
        </button>
        <button class="session-tab" id="ct-tab-usage" type="button" role="tab" aria-controls="ct-page-usage" aria-selected="false" tabindex="-1">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3.5 13V8.5M8 13V3.5M12.5 13V6.5"/></svg>
          <span>${t('用量', 'Usage')}</span>
        </button>
        <button class="session-tab" id="ct-tab-steps" type="button" role="tab" aria-controls="ct-page-steps" aria-selected="false" aria-label="${t('步骤', 'Steps')}" tabindex="-1">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M2 6h12M6 6v7.5M2 9.8h12"/></svg>
          <span>${t('步骤', 'Steps')}</span><span class="tab-badge" data-tab-steps-count></span>
        </button>
      </div>
      <div class="session-page" id="ct-page-overview" role="tabpanel" aria-labelledby="ct-tab-overview">
        <div class="session-summary">
          <div class="session-stat"><span>${t('最近生成', 'Latest speed')}</span><div class="stat-row"><strong data-stat="speed">—</strong><svg class="ov-spark" viewBox="0 0 54 20" data-ov-spark aria-hidden="true"></svg></div></div>
          <div class="session-stat"><span>${t('首 token 延迟', 'Time to first token')}</span><strong data-stat="ttft">—</strong></div>
          <div class="session-stat"><span>${t('平均生成速度', 'Average speed')}</span><strong data-stat="average">—</strong></div>
        </div>
        <div class="session-summary-4">
          <div class="session-stat"><span>${t('估算费用', 'Est. Cost')}</span><strong data-stat="cost">—</strong></div>
          <div class="session-stat"><span>${t('模型请求', 'Model calls')}</span><strong data-stat="requests">—</strong></div>
          <div class="session-stat"><span>${t('缓存命中率', 'Cache hit')}</span><strong data-stat="cache-hit">—</strong></div>
          <div class="session-stat"><span>${t('子代理', 'Subagents')}</span><strong data-stat="subagents">—</strong></div>
        </div>
        <section class="session-section">
          <div class="session-section-head"><h3>${t('上下文窗口', 'Context Window')}</h3><span class="session-note" data-context-summary>—</span></div>
          <div class="session-meter" data-context-meter aria-hidden="true" hidden><i class="cached"></i><i class="uncached"></i></div>
          <div class="session-legend" data-context-legend hidden>
            <span class="session-legend-key"><i aria-hidden="true"></i>${t('缓存输入', 'Cached input')} <b data-context-cached>—</b></span>
            <span class="session-legend-key uncached"><i aria-hidden="true"></i>${t('未缓存输入', 'Uncached input')} <b data-context-uncached>—</b></span>
            <span class="session-badge" data-context-hit hidden></span>
          </div>
        </section>
        <section class="session-section">
          <div class="session-section-head"><h3>${t('账户额度快照', 'Account Quota')}</h3><span class="session-note" data-quota-time></span></div>
          <div data-quota-rows></div><p class="session-note" data-quota-empty>${t('当前聊天暂无额度记录', 'No quota records for this chat')}</p>
        </section>
      </div>
      <div class="session-page" id="ct-page-usage" role="tabpanel" aria-labelledby="ct-tab-usage" hidden>
        <section class="session-section" data-usage-hero hidden>
          <div class="hero-head">
            <span class="hero-span" data-usage-span>—</span>
            <div class="pill-switch" role="group" aria-label="${t('统计范围', 'Usage scope')}" data-usage-ranges></div>
          </div>
          <div class="hero-head" data-u-channel-row hidden style="margin-top:6px">
            <span class="session-note">${t('统计渠道', 'Channel')}</span>
            <div class="pill-switch subtle" role="group" aria-label="${t('统计渠道', 'Billing channel')}" data-usage-channels></div>
          </div>
          <div class="date-range-bar" data-date-bar hidden>
            <input class="date-input" type="date" data-date-from aria-label="${t('开始日期', 'Start date')}">
            <span class="date-sep">~</span>
            <input class="date-input" type="date" data-date-to aria-label="${t('结束日期', 'End date')}">
          </div>
          <div class="hero-kpis">
            <div><div class="hero-kpi-lbl">${t('总 Token', 'Total Tokens')}</div><div class="hero-kpi-val"><span data-u-total>—</span><small data-u-count></small></div></div>
            <div><div class="hero-kpi-lbl" data-u-mid-lbl>${t('估算费用', 'Est. Cost')}</div><div class="hero-kpi-val accent"><span data-u-mid>—</span><small data-u-mid-sub></small></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中率', 'Cache Hit Rate')}</div><div class="hero-kpi-val accent"><span data-u-hit>—</span><small data-u-hit-sub></small></div></div>
          </div>
          <div class="hero-split" data-u-split hidden>
            <div><div class="hero-kpi-lbl"><i class="dot-in" aria-hidden="true"></i>${t('新增输入', 'New Input')}</div><div class="hero-split-val"><b data-u-in>—</b><span data-u-in-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中', 'Cache Read')}</div><div class="hero-split-val"><b data-u-ca>—</b><span data-u-ca-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-out" aria-hidden="true"></i>${t('模型输出', 'Output')}</div><div class="hero-split-val"><b data-u-out>—</b><span data-u-out-pct></span></div></div>
          </div>
          <div class="hero-stack" data-u-stack hidden aria-hidden="true"><i class="s-in"></i><i class="s-ca"></i><i class="s-out"></i></div>
        </section>
        <section class="session-section" data-usage-trend-section hidden>
          <div class="session-section-head">
            <div class="hero-kpi-lbl"><strong style="font-size:12px;color:inherit" data-u-trend-title>${t('用量趋势', 'Usage Trend')}</strong><span class="session-badge" data-u-trend-tag></span></div>
            <span class="session-note" data-u-trend-meta></span>
          </div>
          <div class="trend-wrap">
            <div class="trend-peak-row"><span class="trend-peak" data-u-peak hidden></span><button class="trend-reset" type="button" data-u-reset hidden></button></div>
            <svg class="trend-svg" viewBox="0 0 480 124" preserveAspectRatio="none" data-u-svg></svg>
            <div class="trend-x" data-u-axis></div>
            <div class="trend-tip" data-u-tip hidden></div>
          </div>
        </section>
        <section class="session-section" data-usage-body-section>
          <div class="hero-head" data-u-seg-head>
            <div class="pill-switch subtle" role="group" aria-label="${t('维度', 'Dimension')}" data-u-dims></div>
            <div class="pill-switch subtle" role="group" aria-label="${t('排序', 'Sort')}" data-u-sorts hidden></div>
          </div>
          <div data-u-pane-tokens hidden>
            <h3 class="session-note" style="margin-top:8px">${t('Token 用量', 'Token Usage')}</h3>
            <table class="session-table"><thead><tr><th scope="col">${t('类别', 'Category')}</th><th scope="col">${t('最新请求', 'Latest')}</th><th scope="col">${t('会话累计', 'Session')}</th></tr></thead>
              <tbody data-usage-rows></tbody></table>
          </div>
          <div data-u-pane-models hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('模型', 'Model')}</th><th scope="col">${t('请求', 'Calls')}</th><th scope="col">${t('输入', 'Input')}</th><th scope="col">${t('输出', 'Output')}</th><th scope="col">${t('费用', 'Cost')}</th></tr></thead>
              <tbody data-model-rows></tbody></table>
          </div>
          <div data-u-pane-subagents hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('任务 / 角色', 'Task')}</th><th scope="col">${t('状态', 'Status')}</th><th scope="col">${t('Token', 'Tokens')}</th></tr></thead>
              <tbody data-subagent-rows></tbody></table>
          </div>
          <div class="session-tools" data-tool-chips hidden></div>
          <div class="session-bars" data-u-bars hidden></div>
        </section>
      </div>
      <div class="session-page" id="ct-page-steps" role="tabpanel" aria-labelledby="ct-tab-steps" hidden>
        <section class="session-section">
          <div class="hero-head" data-s-seg-head>
            <div class="pill-switch subtle" role="group" aria-label="${t('步骤视图', 'Steps view')}" data-s-dims></div>
            <div style="display:flex;align-items:center;gap:6px">
              <div class="pill-switch subtle" role="group" aria-label="${t('调用排序', 'Sort calls')}" data-s-sorts hidden></div>
              <span class="session-note" data-s-count></span>
            </div>
          </div>
          <div class="session-step-scroll tall" data-s-pane-calls hidden>
            <table class="session-table calls-table"><thead><tr><th scope="col">#</th><th scope="col">${t('模型', 'Model')}</th><th scope="col">${t('速度', 'Speed')}</th><th scope="col">${t('耗时', 'Span')}</th><th scope="col">${t('上下文 / 思考 / 回复', 'Ctx / Think / Reply')}</th><th scope="col">${t('缓存', 'Cache')}</th><th scope="col">${t('费用', 'Cost')}</th></tr></thead><tbody data-request-rows></tbody></table>
          </div>
          <div class="session-step-scroll tall" data-s-pane-steps hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('类型', 'Type')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('记录 token', 'Tokens')}</th></tr></thead><tbody data-step-rows></tbody></table>
          </div>
          <div class="session-step-scroll tall" data-s-pane-turns hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('状态', 'Status')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('首 token', 'TTFT')}</th></tr></thead><tbody data-turn-rows></tbody></table>
          </div>
          <div data-s-pane-analytics hidden>
            <div class="analytics-strip" data-s-analytics-kpis></div>
            <div class="a-card" data-a-line-card>
              <div class="a-card-head">
                <div class="a-card-title"><span>${t('会话走势', 'Session Trend')}</span><span class="session-badge" data-a-line-badge>—</span></div>
                <div class="pill-switch subtle" role="group" aria-label="${t('走势指标', 'Trend metric')}" data-a-line-metrics></div>
              </div>
              <div class="trend-wrap" data-a-line-wrap>
                <div class="trend-peak-row"><span class="trend-peak" data-a-line-peak hidden></span><button class="trend-reset" type="button" data-a-line-reset hidden></button></div>
                <svg class="trend-svg" viewBox="0 0 460 112" preserveAspectRatio="none" data-a-line-svg style="height:112px"></svg>
                <div class="trend-x" data-a-line-axis></div>
                <div class="trend-tip" data-a-line-tip hidden></div>
              </div>
              <div class="smodel-empty" data-a-line-empty hidden>${t('需至少 2 次调用展示走势', 'Needs at least 2 calls for session trend')}</div>
            </div>
            <div class="a-card" data-a-fit-card>
              <div class="a-card-head">
                <div class="a-card-title"><span>${t('趋势拟合', 'Trend Fit')}</span><span class="session-badge" data-a-fit-badge>—</span></div>
                <div class="pill-switch subtle" role="group" aria-label="${t('拟合指标', 'Fit metric')}" data-a-fit-metrics></div>
              </div>
              <div class="a-fit-wrap" data-a-fit-wrap>
                <div class="trend-peak-row" data-a-fit-zoom-row hidden><button class="trend-reset" type="button" data-a-fit-reset hidden></button></div>
                <svg class="a-fit-svg" viewBox="0 0 460 118" data-a-fit-svg></svg>
                <div class="trend-tip" data-a-fit-tip hidden style="top:14px"></div>
                <div class="a-fit-foot">
                  <span class="a-leg">
                    <span class="a-leg-item"><i class="a-leg-dot"></i>${t('观测值', 'Obs')}</span>
                    <span class="a-leg-item"><i class="a-leg-line"></i>${t('LOESS 拟合', 'LOESS')}</span>
                    <span class="a-leg-item"><i class="a-leg-ci"></i>95% CI</span>
                    <span class="a-leg-item"><i class="a-leg-ols"></i>${t('OLS 线性', 'OLS')}</span>
                  </span>
                  <span data-a-fit-stats></span>
                </div>
              </div>
              <div class="smodel-empty" data-a-fit-empty hidden>${t('暂无足够采样点生成回归拟合', 'Not enough samples for regression fit')}</div>
            </div>
            <div class="a-card" data-a-models-card hidden>
              <div class="a-card-head">
                <div class="a-card-title"><span>${t('模型总览', 'Models Summary')}</span></div>
                <span class="session-note" data-a-models-meta></span>
              </div>
              <div class="a-models-list" data-a-models-list></div>
            </div>
            <div class="a-card" data-s-mix-card hidden>
              <div class="analytics-sub-head" data-s-mix-head style="margin-top:0">${t('步骤类型分布', 'Step Breakdown')}</div>
              <div class="session-bars" data-s-mix-bars></div>
            </div>
            <div class="a-card" data-s-tools-card hidden>
              <div class="analytics-sub-head" data-s-tools-head style="margin-top:0">${t('工具调用频次', 'Top Tools')}</div>
              <div class="session-tools" data-s-tools-chips></div>
            </div>
          </div>
        </section>
      </div>
    </section>`;
  shadow.append(template.content);

  const panel = shadow.querySelector('.session-detail');
  const tabs = Array.from(panel.querySelectorAll('.session-tab'));
  const glider = panel.querySelector('.session-tab-glider');
  const pages = Array.from(panel.querySelectorAll('.session-page'));
  const format = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 0 });
  const dateFormat = new Intl.DateTimeFormat(localeTag, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const timeFormat = new Intl.DateTimeFormat(localeTag, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const stepNames = {
    AgentMessage: t('助手输出', 'Assistant'),
    Reasoning: t('模型推理', 'Reasoning'),
    CommandExecution: t('执行命令', 'Command'),
    McpToolCall: t('MCP 工具', 'MCP Tool'),
    FileChange: t('文件修改', 'File Edit'),
    UserMessage: t('用户输入', 'User'),
    Extension: t('扩展', 'Extension'),
    SubAgentActivity: t('子代理', 'Subagent'),
    ImageView: t('查看图片', 'Image'),
    ContextCompaction: t('压缩上下文', 'Compaction'),
  };
  const STORE_KEY = 'codex-titlebar:ui-state:v1';
  function loadUiState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }
  function saveUiState(patch) {
    try {
      const next = { ...loadUiState(), ...patch };
      localStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch {}
  }
  const savedUi = loadUiState();
  let readings = {};
  let activeTab = Number.isInteger(savedUi.activeTab) && savedUi.activeTab >= 0 && savedUi.activeTab < tabs.length ? savedUi.activeTab : 0;
  let usageScope = typeof savedUi.usageScope === 'string' ? savedUi.usageScope : 'session';
  let customFrom = '';
  let customTo = '';
  let sessionDim = 'tokens';
  let historyDim = typeof savedUi.historyDim === 'string' ? savedUi.historyDim : 'models';
  let historySort = 'tokens';
  let stepsDim = typeof savedUi.stepsDim === 'string' ? savedUi.stepsDim : null;
  let callsSort = 'latest';
  let aLineMetric = typeof savedUi.aLineMetric === 'string' ? savedUi.aLineMetric : 'total';
  let aFitMetric = typeof savedUi.aFitMetric === 'string' ? savedUi.aFitMetric : 'tps';
  let currencyPref = savedUi.currencyPref === 'usd' || savedUi.currencyPref === 'cny' ? savedUi.currencyPref : 'auto';
  let usageChannel = 'auto';
  let zoomRanges = { usage: null, line: null, fit: null };
  let lastThread = null;
  let invoker = trigger;
  const svgMorphCache = new WeakMap();
  const svgBrushCfg = new WeakMap();
  const svgBrushBound = new WeakSet();
  const brushDraggingSvgs = new WeakSet();

  function applyZoomSlice(pts, range) {
    if (!Array.isArray(pts) || pts.length < 2) {
      return { pts: pts ?? [], offset: 0, total: Array.isArray(pts) ? pts.length : 0, zoomed: false };
    }
    if (!range) return { pts, offset: 0, total: pts.length, zoomed: false };
    const lo = Math.max(0, Math.min(pts.length - 2, range.lo));
    const hi = Math.max(lo + 1, Math.min(pts.length - 1, range.hi));
    return { pts: pts.slice(lo, hi + 1), offset: lo, total: pts.length, zoomed: lo > 0 || hi < pts.length - 1 };
  }

  function updateResetBtn(btn, slice, onReset) {
    if (!btn) return false;
    btn.hidden = !slice.zoomed;
    if (!slice.zoomed) { btn.onclick = null; return false; }
    const a = slice.pts[0]?.label ?? '';
    const b = slice.pts[slice.pts.length - 1]?.label ?? '';
    btn.textContent = t(`↺ 重置 (${a}~${b})`, `↺ Reset (${a}–${b})`);
    btn.onclick = onReset;
    return true;
  }

  function resolveBrushSlice(ptXs, bx0, bx1) {
    let lo = ptXs.findIndex(px => px >= bx0 - 1.5);
    let hi = -1;
    for (let i = ptXs.length - 1; i >= 0; i -= 1) {
      if (ptXs[i] <= bx1 + 1.5) { hi = i; break; }
    }
    const nearest = target => {
      let best = 0, bestDist = Infinity;
      for (let i = 0; i < ptXs.length; i += 1) {
        const d = Math.abs(ptXs[i] - target);
        if (d < bestDist) { bestDist = d; best = i; }
      }
      return best;
    };
    if (lo < 0 || hi < 0 || hi <= lo) {
      lo = nearest(bx0);
      hi = nearest(bx1);
      if (lo > hi) [lo, hi] = [hi, lo];
    }
    return [lo, hi];
  }

  function setSvgBrush(svg, cfg) {
    svgBrushCfg.set(svg, cfg);
    if (svgBrushBound.has(svg)) return;
    svgBrushBound.add(svg);
    const toSvgX = (clientX, c) => {
      const rect = svg.getBoundingClientRect();
      const raw = ((clientX - rect.left) / Math.max(1, rect.width)) * c.W;
      return Math.max(c.leftX, Math.min(c.rightX, raw));
    };
    svg.addEventListener('dblclick', () => {
      const c = svgBrushCfg.get(svg);
      if (c?.onReset) c.onReset();
    });
    svg.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const c = svgBrushCfg.get(svg);
      if (!c || !c.onZoom || !c.ptXs || c.ptXs.length < 2) return;
      ev.preventDefault();
      const startClientX = ev.clientX;
      const startSvgX = toSvgX(ev.clientX, c);
      let curSvgX = startSvgX;
      let brushed = false;
      const finish = (apply, endClientX) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        brushDraggingSvgs.delete(svg);
        if (c.brush) c.brush.style.display = 'none';
        if (brushed && c.tip) c.tip.hidden = true;
        if (!apply || !brushed || Math.abs(endClientX - startClientX) < 10) return;
        const bx0 = Math.min(startSvgX, curSvgX);
        const bx1 = Math.max(startSvgX, curSvgX);
        const [lo, hi] = resolveBrushSlice(c.ptXs, bx0, bx1);
        if (hi > lo && (lo > 0 || hi < c.ptXs.length - 1)) c.onZoom(lo, hi);
      };
      const onMove = mv => {
        curSvgX = toSvgX(mv.clientX, c);
        if (!brushed && Math.abs(mv.clientX - startClientX) >= 4) {
          brushed = true;
          brushDraggingSvgs.add(svg);
          if (c.onBrushStart) c.onBrushStart();
        }
        if (!brushed) return;
        const bx0 = Math.min(startSvgX, curSvgX);
        const bx1 = Math.max(startSvgX, curSvgX);
        if (c.brush) {
          c.brush.setAttribute('x', bx0.toFixed(1));
          c.brush.setAttribute('y', c.topPad);
          c.brush.setAttribute('width', Math.max(1, bx1 - bx0).toFixed(1));
          c.brush.setAttribute('height', Math.max(1, c.baseY - c.topPad));
          c.brush.style.display = '';
        }
        if (c.tip) {
          const [lo, hi] = resolveBrushSlice(c.ptXs, bx0, bx1);
          if (hi > lo) {
            c.tip.textContent = `${c.labels[lo]} ~ ${c.labels[hi]} · ${t(`${hi - lo + 1} 点`, `${hi - lo + 1} pts`)}`;
            c.tip.hidden = false;
            const pctX = (((bx0 + bx1) / 2) / c.W) * 100;
            c.tip.style.left = pctX > 60 ? 'auto' : `${Math.max(2, pctX - 10)}%`;
            c.tip.style.right = pctX > 60 ? `${Math.max(2, 100 - pctX - 10)}%` : 'auto';
          }
        }
      };
      const onUp = up => finish(true, up.clientX);
      const onCancel = () => finish(false, startClientX);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });
  }
  const canAnimate = () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && typeof requestAnimationFrame === 'function';
  const query = selector => panel.querySelector(selector);
  const isOpen = () => panel.matches(':popover-open');
  const number = value => Number.isFinite(value) ? format.format(value) : '—';
  const speed = value => Number.isFinite(value) ? `≈${value.toFixed(1)} t/s` : '—';

  function compact(value) {
    if (!Number.isFinite(value)) return '—';
    if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
    if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
    return number(value);
  }

  function isExternalSession(detail = readings.detail ?? {}) {
    const prov = String(detail.meta?.provider || '').trim().toLowerCase();
    if (prov && prov !== 'openai') return true;
    const mod = String(detail.meta?.model || '').trim().toLowerCase();
    if (/^deepseek-/.test(mod)) return true;
    const keys = Object.keys(detail.models ?? {});
    return keys.length > 0 && keys.every(k => /^deepseek-/.test(String(k).toLowerCase()));
  }

  function resolveChannel(detail = readings.detail ?? {}) {
    const channels = detail.history?.channels;
    if (!channels) return 'all';
    if (usageChannel === 'official' || usageChannel === 'external' || usageChannel === 'all') return usageChannel;
    return isExternalSession(detail) && channels.external ? 'external' : (channels.official ? 'official' : 'all');
  }

  function resolveCurrency(detail = readings.detail ?? {}) {
    if (currencyPref === 'cny' || currencyPref === 'usd') return currencyPref;
    if (activeTab === 1 && usageScope !== 'session' && detail.history?.channels) {
      return resolveChannel(detail) === 'external' ? 'cny' : 'usd';
    }
    const prov = String(detail.meta?.provider || '').trim().toLowerCase();
    if (prov === 'deepseek') return 'cny';
    const mod = String(detail.meta?.model || '').trim().toLowerCase();
    if (/^deepseek-/.test(mod)) return 'cny';
    const keys = Object.keys(detail.models ?? {});
    if (keys.length > 0 && keys.every(k => /^deepseek-/.test(String(k).toLowerCase()))) return 'cny';
    return 'usd';
  }

  function pickCost(obj, detail = readings.detail ?? {}) {
    if (!obj) return null;
    if (resolveCurrency(detail) === 'cny') {
      if (Number.isFinite(obj.cost_cny)) return obj.cost_cny;
      return Number.isFinite(obj.cost) ? obj.cost * 6.7118 : null;
    }
    return Number.isFinite(obj.cost) ? obj.cost : null;
  }

  function usd(value, detail = readings.detail ?? {}) {
    const sym = resolveCurrency(detail) === 'cny' ? '¥' : '$';
    if (!Number.isFinite(value)) return '—';
    if (value === 0) return `${sym}0.00`;
    if (value < 1) return `${sym}${value.toFixed(3)}`;
    return `${sym}${value.toFixed(2)}`;
  }

  function duration(value) {
    if (!Number.isFinite(value)) return '—';
    if (value < 1e3) return `${Math.round(value)} ms`;
    if (value < 60e3) return `${(value / 1e3).toFixed(1)} s`;
    const seconds = Math.round(value / 1e3);
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  }

  function formatTime(ts) {
    if (ts === null || ts === undefined) return '';
    const date = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts);
    return Number.isNaN(date.getTime()) ? '' : timeFormat.format(date);
  }

  function text(selector, value) { query(selector).textContent = value; }

  function makeBadge(label, extraClass = '', tooltip = '') {
    const el = document.createElement('span');
    el.className = extraClass ? `session-badge ${extraClass}` : 'session-badge';
    el.textContent = label;
    if (tooltip) el.title = tooltip;
    return el;
  }

  function cellWithSub(main, sub) {
    const frag = document.createDocumentFragment();
    const top = document.createElement('div');
    if (main instanceof Node) top.append(main);
    else top.textContent = main;
    frag.append(top);
    if (sub) {
      const subEl = document.createElement('div');
      subEl.className = 'session-cell-sub';
      subEl.textContent = sub;
      frag.append(subEl);
    }
    return frag;
  }

  function fillRows(selector, rows, missing, colSpan = 3) {
    const target = query(selector);
    if (!rows.length) {
      const cell = document.createElement('td');
      cell.className = 'session-empty';
      cell.colSpan = colSpan;
      cell.textContent = missing;
      const row = document.createElement('tr');
      row.append(cell);
      target.replaceChildren(row);
      return;
    }
    target.replaceChildren(...rows.map(values => {
      const row = document.createElement('tr');
      for (const value of values) {
        const cell = document.createElement('td');
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value;
        row.append(cell);
      }
      return row;
    }));
  }

  function paintMeta(meta) {
    const row = query('[data-meta-row]');
    const pills = [];
    if (meta?.model) {
      const label = meta.effort ? `${meta.model} · ${meta.effort}` : meta.model;
      pills.push(makeBadge(label, 'accent'));
    }
    if (meta?.cwd) {
      const parts = String(meta.cwd).split(/[\\/]+/).filter(Boolean);
      const base = parts.length ? parts[parts.length - 1] : meta.cwd;
      const ws = meta.git_branch ? `${base} · ${meta.git_branch}` : base;
      pills.push(makeBadge(ws, '', meta.cwd));
    } else if (meta?.git_branch) {
      pills.push(makeBadge(meta.git_branch));
    }
    if ((meta?.compactions ?? 0) > 0) {
      pills.push(makeBadge(t(`压缩 ${meta.compactions} 次`, `${meta.compactions} compact`)));
    }
    const policy = [meta?.approval, meta?.sandbox].filter(Boolean).join(' · ');
    if (policy) pills.push(makeBadge(policy));
    row.hidden = pills.length === 0;
    row.replaceChildren(...pills);
  }

  function paintContext(context) {
    const available = context && Number.isFinite(context.input) && context.window > 0;
    const hasCacheSplit = available && Number.isFinite(context.cached);
    const meter = query('[data-context-meter]');
    meter.hidden = !available;
    query('[data-context-legend]').hidden = !hasCacheSplit;
    text('[data-context-summary]', available ? `${compact(context.input)} / ${compact(context.window)} · ${(100 * context.input / context.window).toFixed(1)}%` : '—');
    if (!available) return;
    const cached = hasCacheSplit ? Math.min(context.input, Math.max(0, context.cached)) : 0;
    const used = Math.min(100, 100 * context.input / context.window);
    const cachedPart = Math.min(used, 100 * cached / context.window);
    meter.querySelector('.cached').style.width = `${cachedPart}%`;
    meter.querySelector('.uncached').style.width = `${used - cachedPart}%`;
    if (hasCacheSplit) {
      text('[data-context-cached]', number(cached));
      text('[data-context-uncached]', number(context.input - cached));
      const hitEl = query('[data-context-hit]');
      hitEl.hidden = context.input <= 0;
      if (!hitEl.hidden) {
        const hitPct = Math.round((100 * cached) / context.input);
        hitEl.textContent = t(`命中 ${hitPct}%`, `Hit ${hitPct}%`);
      }
    }
  }

  function paintQuota(snapshot) {
    const windows = snapshot?.windows ?? [];
    const captured = snapshot?.observed_at;
    text('[data-quota-time]', Number.isFinite(captured) ? t(`记录于 ${dateFormat.format(captured * 1000)}`, `Recorded ${dateFormat.format(captured * 1000)}`) : '');
    query('[data-quota-empty]').hidden = windows.length > 0;
    query('[data-quota-rows]').replaceChildren(...windows.map(window => {
      const row = document.createElement('div');
      row.className = 'session-quota-row';
      const label = document.createElement('div');
      label.className = 'session-quota-label';
      const title = document.createElement('span');
      const length = window.minutes === 10080
        ? t('每周', 'Weekly')
        : window.minutes > 0 && window.minutes % 60 === 0
          ? t(`${window.minutes / 60} 小时`, `${window.minutes / 60}h`)
          : t(`${window.minutes} 分钟`, `${window.minutes}m`);
      title.textContent = t(`${length} · 已用 ${window.used_percent.toFixed(1)}%`, `${length} · ${window.used_percent.toFixed(1)}% used`);
      if (window.used_percent >= 90) row.dataset.tone = 'danger';
      else if (window.used_percent >= 75) row.dataset.tone = 'warn';
      const time = document.createElement('span');
      time.className = 'session-note';
      const reset = window.resets_at;
      if (Number.isFinite(reset)) {
        const expired = reset * 1000 < Date.now();
        row.toggleAttribute('data-expired', expired);
        time.textContent = expired
          ? t('该快照已过重置时间', 'Snapshot past reset time')
          : t(`${dateFormat.format(reset * 1000)} 重置`, `Resets ${dateFormat.format(reset * 1000)}`);
      }
      label.append(title, time);
      const track = document.createElement('div');
      track.className = 'session-meter';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      fill.style.width = `${Math.min(100, Math.max(0, window.used_percent))}%`;
      track.append(fill);
      row.append(label, track);
      return row;
    }));
  }

  function stepTitle(step) {
    const base = Object.hasOwn(stepNames, step.kind) ? stepNames[step.kind] : t('其他步骤', 'Other');
    if (!step.label && !step.failed) return base;
    const frag = document.createDocumentFragment();
    const head = document.createElement('div');
    head.className = 'session-step-head';
    const nameEl = document.createElement('span');
    nameEl.textContent = base;
    head.append(nameEl);
    if (step.failed) head.append(makeBadge(t('失败', 'Failed'), 'failed'));
    frag.append(head);
    if (step.label) {
      const sub = document.createElement('div');
      sub.className = 'session-step-sub';
      sub.textContent = step.label;
      frag.append(sub);
    }
    return frag;
  }

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function formatSpan(startTs, endTs) {
    if (!Number.isFinite(startTs) || !Number.isFinite(endTs)) return '—';
    const fmt = new Intl.DateTimeFormat(localeTag, { month: 'short', day: 'numeric' });
    const a = fmt.format(startTs * 1000);
    const b = fmt.format(endTs * 1000);
    return a === b ? a : `${a} ~ ${b}`;
  }

  function parseYmd(str) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str || '')) return null;
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function buildCustomBucket(dailyList, fromStr, toStr) {
    const empty = { sessions: 0, tokens: 0, start_ts: null, end_ts: null, breakdown: null, trend_kind: 'daily', trend: [], peak: null, top_models: [], top_projects: [], top_sessions: [] };
    const startDt = parseYmd(fromStr);
    const endDt = parseYmd(toStr);
    if (!startDt || !endDt) return empty;
    const [aDt, bDt] = startDt <= endDt ? [startDt, endDt] : [endDt, startDt];
    const [aStr, bStr] = startDt <= endDt ? [fromStr, toStr] : [toStr, fromStr];
    const byDate = new Map((Array.isArray(dailyList) ? dailyList : []).map(d => [d.date, d]));
    let tokens = 0, sessions = 0, input = 0, cached = 0, output = 0, cost = 0, costCny = 0, cov = 0, hasCost = false, hasCny = false;
    const modelsMap = new Map();
    const projectsMap = new Map();
    const mergeEntries = (dest, list, keyFn) => {
      for (const item of list ?? []) {
        const key = keyFn(item);
        if (!key) continue;
        const prev = dest.get(key) ?? { ...item, sessions: 0, tokens: 0, cost: null, cost_cny: null };
        prev.sessions += item.sessions ?? 0;
        prev.tokens += item.tokens ?? 0;
        if (Number.isFinite(item.cost)) prev.cost = +((prev.cost ?? 0) + item.cost).toFixed(4);
        if (Number.isFinite(item.cost_cny)) prev.cost_cny = +((prev.cost_cny ?? 0) + item.cost_cny).toFixed(4);
        dest.set(key, prev);
      }
    };
    const accumulateDay = rec => {
      if (!rec) return;
      tokens += rec.tokens ?? 0;
      sessions += rec.sessions ?? 0;
      input += rec.input ?? 0;
      cached += rec.cached ?? 0;
      output += rec.output ?? 0;
      cov += rec.cov ?? 0;
      if (Number.isFinite(rec.cost)) { cost += rec.cost; hasCost = true; }
      if (Number.isFinite(rec.cost_cny)) { costCny += rec.cost_cny; hasCny = true; }
      mergeEntries(modelsMap, rec.models, m => m.name);
      mergeEntries(projectsMap, rec.projects, p => p.path || p.name);
    };
    const trend = [];
    const spanDays = Math.round((bDt - aDt) / 86400000) + 1;
    const cursor = new Date(aDt.getTime());
    for (let step = 0; step < Math.min(spanDays, 400); step += 1) {
      const ymd = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      const rec = byDate.get(ymd);
      accumulateDay(rec);
      trend.push({ label: `${cursor.getMonth() + 1}/${cursor.getDate()}`, tokens: rec?.tokens ?? 0, sessions: rec?.sessions ?? 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
    if (spanDays > 400) {
      for (const rec of byDate.values()) {
        if (rec.date >= aStr && rec.date <= bStr) accumulateDay(rec);
      }
    }
    const peak = trend.reduce((best, p) => (p.tokens > 0 && (!best || p.tokens > best.tokens) ? p : best), null);
    return {
      sessions, tokens,
      start_ts: Math.floor(aDt.getTime() / 1000),
      end_ts: Math.floor(bDt.getTime() / 1000) + 86399,
      breakdown: (cov > 0 || hasCost) ? { input, cached, output, cost: hasCost ? +cost.toFixed(4) : null, cost_cny: hasCny ? +costCny.toFixed(4) : null, coverage: tokens > 0 ? Math.min(1, cov / tokens) : 0 } : null,
      trend_kind: 'daily', trend, peak,
      top_models: [...modelsMap.values()].sort((x, y) => y.tokens - x.tokens).slice(0, 6),
      top_projects: [...projectsMap.values()].sort((x, y) => y.tokens - x.tokens).slice(0, 6),
      top_sessions: [],
    };
  }

  function fillToolChips(container, entries) {
    container.replaceChildren(...entries.slice(0, 18).map(([name, count]) => {
      const chip = document.createElement('span');
      chip.className = 'session-tool-chip';
      chip.title = `${name}: ${count}`;
      const label = document.createElement('span');
      label.textContent = name;
      const num = document.createElement('b');
      num.textContent = number(count);
      chip.append(label, num);
      return chip;
    }));
  }

  function paintSparkline(samples) {
    const svg = query('[data-ov-spark]');
    const pts = Array.isArray(samples) ? samples.filter(Number.isFinite) : [];
    if (pts.length < 2) {
      svg.hidden = true;
      svg.replaceChildren();
      return;
    }
    svg.hidden = false;
    const W = 54, H = 20, pad = 2;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(1e-6, max - min);
    const coords = pts.map((v, i) => ({
      x: +(pad + (i * (W - pad * 2)) / (pts.length - 1)).toFixed(1),
      y: +(H - pad - ((v - min) / span) * (H - pad * 2)).toFixed(1),
    }));
    const dLine = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ');
    const areaD = `${dLine} L ${coords[coords.length - 1].x},${H} L ${coords[0].x},${H} Z`;
    const last = coords[coords.length - 1];
    svg.replaceChildren(
      svgEl('path', { d: areaD, fill: 'var(--ct-speed)', 'fill-opacity': '0.16' }),
      svgEl('path', { d: dLine, fill: 'none', stroke: 'var(--ct-speed)', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      svgEl('circle', { cx: last.x, cy: last.y, r: 2, fill: 'var(--ct-speed)' }),
    );
  }

  function renderPillSwitch(container, options, activeKey, onPick) {
    container.classList.add('has-glider');
    const prevKeyStr = container.dataset.keys || '';
    const nextKeyStr = options.map(([k]) => k).join('\x00');
    let gliderEl = container.querySelector(':scope > .pill-glider');
    let btnMap = new Map();
    if (prevKeyStr !== nextKeyStr) {
      gliderEl = document.createElement('span');
      gliderEl.className = 'pill-glider';
      gliderEl.setAttribute('aria-hidden', 'true');
      const els = [gliderEl];
      for (const [key, label] of options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.key = key;
        btn.textContent = label;
        btn.setAttribute('aria-pressed', String(key === activeKey));
        btn.addEventListener('click', () => {
          if (btn.getAttribute('aria-pressed') === 'true') return;
          onPick(key);
        });
        btnMap.set(key, btn);
        els.push(btn);
      }
      container.replaceChildren(...els);
      container.dataset.keys = nextKeyStr;
    } else {
      for (const btn of container.querySelectorAll(':scope > button[data-key]')) {
        btnMap.set(btn.dataset.key, btn);
      }
      for (const [key, label] of options) {
        const btn = btnMap.get(key);
        if (!btn) continue;
        if (btn.textContent !== label) btn.textContent = label;
        btn.setAttribute('aria-pressed', String(key === activeKey));
      }
    }
    const placeGlider = () => {
      const activeBtn = btnMap.get(activeKey);
      if (!activeBtn || !gliderEl) return;
      if (activeBtn.offsetWidth <= 0) {
        gliderEl.style.opacity = '0';
        container.classList.remove('has-glider');
        return;
      }
      container.classList.add('has-glider');
      gliderEl.style.opacity = '1';
      gliderEl.style.width = `${activeBtn.offsetWidth}px`;
      gliderEl.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    };
    if (prevKeyStr === nextKeyStr) {
      placeGlider();
    } else if (typeof requestAnimationFrame === 'function') {
      const activeBtn = btnMap.get(activeKey);
      if (activeBtn && activeBtn.offsetWidth > 0) placeGlider();
      else if (gliderEl) gliderEl.style.opacity = '0';
      requestAnimationFrame(placeGlider);
    } else {
      placeGlider();
    }
  }

  function evalCubicEase(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i += 1) {
      const s = (lo + hi) * 0.5, inv = 1 - s;
      const bx = 3 * inv * inv * s * 0.25 + 3 * inv * s * s * 0.30 + s * s * s;
      if (bx < t) lo = s; else hi = s;
    }
    const s = (lo + hi) * 0.5, inv = 1 - s;
    return 3 * inv * inv * s * 0.85 + 3 * inv * s * s * 1 + s * s * s;
  }

  function splineSegments(coords, baseY, topPad) {
    const segs = [];
    for (let i = 0; i < coords.length - 1; i += 1) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];
      const cp1x = +(p1.x + (p2.x - p0.x) / 6).toFixed(2);
      const cp1y = +Math.min(baseY, Math.max(topPad, p1.y + (p2.y - p0.y) / 6)).toFixed(2);
      const cp2x = +(p2.x - (p3.x - p1.x) / 6).toFixed(2);
      const cp2y = +Math.min(baseY, Math.max(topPad, p2.y - (p3.y - p1.y) / 6)).toFixed(2);
      segs.push({ x0: p1.x, y0: p1.y, cx1: cp1x, cy1: cp1y, cx2: cp2x, cy2: cp2y, x3: p2.x, y3: p2.y });
    }
    return segs;
  }

  function segsToPaths(segs, baseY) {
    if (!segs.length) return { dLine: '', dArea: '' };
    let dLine = `M ${segs[0].x0.toFixed(1)},${segs[0].y0.toFixed(1)}`;
    for (const s of segs) {
      dLine += ` C ${s.cx1.toFixed(1)},${s.cy1.toFixed(1)} ${s.cx2.toFixed(1)},${s.cy2.toFixed(1)} ${s.x3.toFixed(1)},${s.y3.toFixed(1)}`;
    }
    const dArea = `${dLine} L ${segs[segs.length - 1].x3.toFixed(1)},${baseY} L ${segs[0].x0.toFixed(1)},${baseY} Z`;
    return { dLine, dArea };
  }

  function solveSegParamForX(seg, targetX) {
    if (targetX <= seg.x0) return 0;
    if (targetX >= seg.x3) return 1;
    let lo = 0, hi = 1;
    for (let it = 0; it < 18; it += 1) {
      const t = (lo + hi) * 0.5, inv = 1 - t;
      const x = inv ** 3 * seg.x0 + 3 * inv ** 2 * t * seg.cx1 + 3 * inv * t ** 2 * seg.cx2 + t ** 3 * seg.x3;
      if (x < targetX) lo = t; else hi = t;
    }
    return (lo + hi) * 0.5;
  }

  function splitCubicSegAt(seg, t) {
    const lerp = (a, b) => a + (b - a) * t;
    const x01 = lerp(seg.x0, seg.cx1), y01 = lerp(seg.y0, seg.cy1);
    const x12 = lerp(seg.cx1, seg.cx2), y12 = lerp(seg.cy1, seg.cy2);
    const x23 = lerp(seg.cx2, seg.x3), y23 = lerp(seg.cy2, seg.y3);
    const x012 = lerp(x01, x12), y012 = lerp(y01, y12);
    const x123 = lerp(x12, x23), y123 = lerp(y12, y23);
    const xm = lerp(x012, x123), ym = lerp(y012, y123);
    return [
      { x0: seg.x0, y0: seg.y0, cx1: x01, cy1: y01, cx2: x012, cy2: y012, x3: xm, y3: ym },
      { x0: xm, y0: ym, cx1: x123, cy1: y123, cx2: x23, cy2: y23, x3: seg.x3, y3: seg.y3 },
    ];
  }

  function extractCubicSubseg(seg, xStart, xEnd) {
    const t0 = solveSegParamForX(seg, xStart);
    const t1 = solveSegParamForX(seg, xEnd);
    const right = t0 <= 1e-6 ? seg : splitCubicSegAt(seg, t0)[1];
    const rem = 1 - t0;
    const localT1 = rem > 1e-8 ? Math.min(1, Math.max(0, (t1 - t0) / rem)) : 1;
    const sub = localT1 >= 1 - 1e-6 ? { ...right } : splitCubicSegAt(right, localT1)[0];
    sub.x0 = xStart;
    sub.x3 = xEnd;
    return sub;
  }

  function alignCubicChains(fromSegs, toSegs) {
    const leftX = Math.min(fromSegs[0].x0, toSegs[0].x0);
    const rightX = Math.max(fromSegs[fromSegs.length - 1].x3, toSegs[toSegs.length - 1].x3);
    const raw = [leftX, rightX];
    for (const s of fromSegs) raw.push(s.x0, s.x3);
    for (const s of toSegs) raw.push(s.x0, s.x3);
    raw.sort((a, b) => a - b);
    const knots = [raw[0]];
    for (let i = 1; i < raw.length; i += 1) {
      if (raw[i] - knots[knots.length - 1] > 0.05) knots.push(raw[i]);
    }
    const sampleChain = chain => {
      const res = [];
      let idx = 0;
      for (let k = 0; k < knots.length - 1; k += 1) {
        const a = knots[k], b = knots[k + 1], mid = (a + b) * 0.5;
        while (idx < chain.length - 1 && chain[idx].x3 < mid) idx += 1;
        res.push(extractCubicSubseg(chain[idx], a, b));
      }
      return res;
    };
    return [sampleChain(fromSegs), sampleChain(toSegs)];
  }

  function animateMorphPath(svg, areaPath, linePath, finalCoords, baseY, topPad, sig) {
    const prev = svgMorphCache.get(svg);
    if (prev?.raf) cancelAnimationFrame(prev.raf);
    const targetSegs = splineSegments(finalCoords, baseY, topPad);
    const setPaths = segs => {
      const { dLine, dArea } = segsToPaths(segs, baseY);
      areaPath.setAttribute('d', dArea);
      linePath.setAttribute('d', dLine);
    };
    const startSegs = prev?.curSegs || prev?.segs;
    if (!canAnimate() || !startSegs || !startSegs.length || !targetSegs.length) {
      setPaths(targetSegs);
      svgMorphCache.set(svg, { segs: targetSegs, curSegs: targetSegs, sig, raf: 0 });
      return;
    }
    const [alignedFrom, alignedTo] = alignCubicChains(startSegs, targetSegs);
    const interpolateSegs = e => alignedFrom.map((a, i) => {
      const b = alignedTo[i];
      return {
        x0: a.x0 + (b.x0 - a.x0) * e, y0: a.y0 + (b.y0 - a.y0) * e,
        cx1: a.cx1 + (b.cx1 - a.cx1) * e, cy1: a.cy1 + (b.cy1 - a.cy1) * e,
        cx2: a.cx2 + (b.cx2 - a.cx2) * e, cy2: a.cy2 + (b.cy2 - a.cy2) * e,
        x3: a.x3 + (b.x3 - a.x3) * e, y3: a.y3 + (b.y3 - a.y3) * e,
      };
    });
    setPaths(startSegs);
    const startTs = performance.now();
    const state = { segs: targetSegs, curSegs: startSegs, sig, raf: 0 };
    svgMorphCache.set(svg, state);
    const step = now => {
      const raw = Math.min(1, (now - startTs) / 420);
      if (raw >= 1) {
        state.raf = 0;
        state.curSegs = targetSegs;
        setPaths(targetSegs);
        return;
      }
      const cur = interpolateSegs(evalCubicEase(raw));
      state.curSegs = cur;
      setPaths(cur);
      state.raf = requestAnimationFrame(step);
    };
    state.raf = requestAnimationFrame(step);
  }

  function renderAreaChart({ svg, axis, tip, peakEl, metaEl, gradId, W, H, pts, valKey = 'tokens', peak, metaText, formatPeak, formatTip, adaptiveY = false, formatY = null, onZoom = null, onReset = null }) {
    if (!pts || pts.length < 2) {
      const prev = svgMorphCache.get(svg);
      if (prev?.raf) cancelAnimationFrame(prev.raf);
      svg.replaceChildren();
      svgMorphCache.delete(svg);
      svgBrushCfg.delete(svg);
      return false;
    }
    const vals = pts.map(p => (Number.isFinite(p[valKey]) ? p[valKey] : 0));
    const sig = `${W}:${H}:${adaptiveY ? 1 : 0}:${formatY ? 1 : 0}:${pts.map((p, i) => `${p.label}=${vals[i]}`).join('|')}`;
    const cached = svgMorphCache.get(svg);
    if (cached && cached.sig === sig && !cached.raf && svg.childElementCount > 0) {
      if (metaEl && metaText !== undefined) metaEl.textContent = metaText;
      if (peakEl) {
        peakEl.hidden = !peak;
        if (peak) peakEl.textContent = formatPeak(peak);
      }
      const existingBrush = svgBrushCfg.get(svg);
      if (existingBrush) setSvgBrush(svg, { ...existingBrush, onZoom, onReset });
      return true;
    }
    tip.hidden = true;
    if (metaEl && metaText !== undefined) metaEl.textContent = metaText;
    if (peakEl) {
      peakEl.hidden = !peak;
      if (peak) peakEl.textContent = formatPeak(peak);
    }
    const topPad = 10, baseY = H - 8;
    const leftX = formatY ? 40 : 6;
    const rightX = W - 6;
    const dMin = Math.min(...vals);
    const dMax = Math.max(...vals);
    const rawSpan = dMax - dMin;
    let minVal, maxVal;
    if (adaptiveY) {
      if (rawSpan > 1e-6) {
        const pad = rawSpan * 0.16;
        minVal = Math.max(0, dMin - pad);
        maxVal = dMax + pad * 0.55;
      } else if (dMax > 0) {
        minVal = Math.max(0, dMin * 0.8);
        maxVal = dMax * 1.2;
      } else {
        minVal = 0;
        maxVal = 1;
      }
    } else {
      minVal = Math.min(0, dMin);
      maxVal = Math.max(1e-6, dMax);
    }
    const span = Math.max(1e-6, maxVal - minVal);
    const coords = pts.map((p, idx) => ({
      ...p,
      x: +(leftX + (idx * (rightX - leftX)) / (pts.length - 1)).toFixed(1),
      y: +(baseY - ((vals[idx] - minVal) / span) * (baseY - topPad)).toFixed(1),
    }));

    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.append(
      svgEl('stop', { offset: '0%', 'stop-color': 'light-dark(#2563eb, #4f8ff7)', 'stop-opacity': '0.34' }),
      svgEl('stop', { offset: '100%', 'stop-color': 'light-dark(#2563eb, #4f8ff7)', 'stop-opacity': '0.02' }),
    );
    defs.append(grad);
    const children = [defs];
    const gridFracs = formatY ? [0, 0.33, 0.67, 1] : [0.25, 0.5, 0.75];
    for (const frac of gridFracs) {
      const gy = (topPad + (baseY - topPad) * frac).toFixed(1);
      children.push(svgEl('line', { x1: formatY ? leftX : 0, y1: gy, x2: formatY ? rightX : W, y2: gy, stroke: 'var(--ct-rule)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      if (formatY) {
        const yv = minVal + span * (1 - frac);
        const yl = svgEl('text', { x: 2, y: +(Number(gy) + 3).toFixed(1), class: 'a-axis-txt' });
        yl.textContent = formatY(yv);
        children.push(yl);
      }
    }
    const areaPath = svgEl('path', { fill: `url(#${gradId})` });
    const linePath = svgEl('path', { fill: 'none', stroke: 'light-dark(#2563eb, #4f8ff7)', 'stroke-width': 2.1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    children.push(areaPath, linePath);

    const cross = svgEl('line', { x1: 0, y1: topPad, x2: 0, y2: baseY, stroke: 'var(--ct-muted)', 'stroke-width': 1, 'stroke-dasharray': '2 2' });
    const dot = svgEl('circle', { r: 4, fill: 'light-dark(#2563eb, #4f8ff7)', stroke: 'var(--ct-card)', 'stroke-width': 1.5 });
    const brush = svgEl('rect', { class: 'chart-brush' });
    cross.style.display = 'none';
    dot.style.display = 'none';
    brush.style.display = 'none';
    const hit = svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' });
    hit.addEventListener('pointermove', ev => {
      if (brushDraggingSvgs.has(svg)) return;
      const rect = svg.getBoundingClientRect();
      const svgX = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const rel = Math.max(0, Math.min(1, (svgX - leftX) / Math.max(1, rightX - leftX)));
      const pt = coords[Math.round(rel * (coords.length - 1))];
      cross.setAttribute('x1', pt.x);
      cross.setAttribute('x2', pt.x);
      dot.setAttribute('cx', pt.x);
      dot.setAttribute('cy', pt.y);
      cross.style.display = '';
      dot.style.display = '';
      tip.textContent = formatTip(pt);
      tip.hidden = false;
      const pctX = (pt.x / W) * 100;
      tip.style.left = pctX > 60 ? 'auto' : `${Math.max(2, pctX - 6)}%`;
      tip.style.right = pctX > 60 ? `${Math.max(2, 100 - pctX - 6)}%` : 'auto';
    });
    hit.addEventListener('pointerleave', () => {
      if (brushDraggingSvgs.has(svg)) return;
      cross.style.display = 'none';
      dot.style.display = 'none';
      tip.hidden = true;
    });
    children.push(brush, cross, dot, hit);
    svg.replaceChildren(...children);
    setSvgBrush(svg, {
      W, leftX, rightX, topPad, baseY, brush, tip,
      ptXs: coords.map(c => c.x),
      labels: coords.map(c => c.label),
      onBrushStart: () => { cross.style.display = 'none'; dot.style.display = 'none'; },
      onZoom, onReset,
    });
    animateMorphPath(svg, areaPath, linePath, coords, baseY, topPad, sig);

    if (axis) {
      axis.style.paddingLeft = formatY ? `${((leftX - 4) / W * 100).toFixed(1)}%` : '';
      const tickCount = Math.min(5, pts.length);
      const ticks = [];
      for (let i = 0; i < tickCount; i += 1) {
        const idx = tickCount === 1 ? 0 : Math.round((i * (pts.length - 1)) / (tickCount - 1));
        const spanEl = document.createElement('span');
        spanEl.textContent = pts[idx].label;
        ticks.push(spanEl);
      }
      axis.replaceChildren(...ticks);
    }
    return true;
  }

  function paintTrendSvg(pts, kindLabel, tagText, peak, countUnit, titleText = null, brushOpts = {}) {
    const section = query('[data-usage-trend-section]');
    const isSessionCtx = countUnit === 'calls';
    const slice = applyZoomSlice(pts, zoomRanges.usage);
    const viewPts = slice.pts;
    const viewPeak = slice.zoomed
      ? viewPts.reduce((best, p) => (!best || (p.tokens ?? 0) > (best.tokens ?? 0) ? p : best), null)
      : peak;
    const ok = renderAreaChart({
      svg: query('[data-u-svg]'),
      axis: query('[data-u-axis]'),
      tip: query('[data-u-tip]'),
      peakEl: query('[data-u-peak]'),
      metaEl: query('[data-u-trend-meta]'),
      gradId: 'ct-trend-grad',
      W: 480,
      H: 124,
      pts: viewPts,
      valKey: 'tokens',
      peak: viewPeak && (slice.zoomed ? (viewPeak.tokens ?? 0) > 0 : true) ? viewPeak : null,
      metaText: viewPts.length ? t(`${kindLabel} (${viewPts.length} 点) · 悬停详情 / 框选放大`, `${kindLabel} (${viewPts.length} pts) · Hover or drag to zoom`) : '',
      formatPeak: pk => t(`峰值 ${pk.label} · ${compact(pk.tokens)}`, `Peak ${pk.label} · ${compact(pk.tokens)}`),
      formatTip: pt => isSessionCtx
        ? `${pt.label} · ${t('上下文', 'Context')} ${compact(pt.tokens)}${pt.model ? ` (${pt.model})` : ''}`
        : `${pt.label} · ${compact(pt.tokens)} (${t(`${number(pt.sessions)} 会话`, `${number(pt.sessions)}s`)})`,
      onZoom: (lo, hi) => {
        zoomRanges.usage = { lo: slice.offset + lo, hi: slice.offset + hi };
        brushOpts.onChanged?.();
      },
      onReset: () => {
        if (!zoomRanges.usage) return;
        zoomRanges.usage = null;
        brushOpts.onChanged?.();
      },
    });
    updateResetBtn(query('[data-u-reset]'), slice, () => {
      zoomRanges.usage = null;
      brushOpts.onChanged?.();
    });
    section.hidden = !ok;
    if (ok) {
      text('[data-u-trend-title]', titleText ?? t('用量趋势', 'Usage Trend'));
      text('[data-u-trend-tag]', tagText);
    }
  }

  function computeTrendFit(pts) {
    const n = pts.length;
    if (n < 2) return null;
    const xs = pts.map(p => p.x);
    const ys = pts.map(p => p.y);
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < n; i += 1) {
      const dx = xs[i] - meanX, dy = ys[i] - meanY;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    const slope = sxx > 1e-12 ? sxy / sxx : 0;
    const intercept = meanY - slope * meanX;
    const r = sxx > 1e-12 && syy > 1e-12 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : 0;
    const r2 = r * r;
    const xMin = xs[0], xMax = xs[n - 1], xSpan = Math.max(1e-6, xMax - xMin);
    const gridN = 36;
    const gridXs = Array.from({ length: gridN }, (_, k) => xMin + (k / (gridN - 1)) * xSpan);

    const evalOls = x0 => {
      const fit = intercept + slope * x0;
      const se = n > 2 ? Math.sqrt(Math.max(0, syy - slope * sxy) / (n - 2)) : 0;
      const tCrit = n <= 3 ? 4.303 : n <= 5 ? 3.182 : 2.1;
      const half = tCrit * se * Math.sqrt(1 / n + (sxx > 1e-12 ? ((x0 - meanX) ** 2) / sxx : 0));
      return { x: x0, fit, low: fit - half, high: fit + half };
    };
    if (n <= 5) {
      return { mean: meanY, r, r2, olsStart: intercept + slope * xMin, olsEnd: intercept + slope * xMax, grid: gridXs.map(evalOls) };
    }
    const q = Math.max(5, Math.min(n, Math.ceil(0.65 * n)));
    const loessAt = x0 => {
      const dists = xs.map(x => Math.abs(x - x0)).sort((a, b) => a - b);
      const h = Math.max(dists[q - 1], xSpan * 0.06, 1e-6) * 1.0001;
      let sw = 0, swx = 0;
      const ws = xs.map(x => {
        const u = Math.abs(x - x0) / h;
        const w = u >= 1 ? 0 : (1 - u * u * u) ** 3;
        sw += w;
        swx += w * x;
        return w;
      });
      if (sw <= 1e-12) return { rawFit: intercept + slope * x0, hat: 1 / n };
      const mx = swx / sw;
      let sxxW = 0;
      for (let j = 0; j < n; j += 1) if (ws[j] > 0) sxxW += ws[j] * (xs[j] - mx) ** 2;
      const dx0 = x0 - mx;
      let fit = 0, hat = 0;
      for (let j = 0; j < n; j += 1) {
        if (ws[j] <= 0) continue;
        const lj = ws[j] / sw + (sxxW > 1e-12 ? (ws[j] * (xs[j] - mx) * dx0) / sxxW : 0);
        fit += lj * ys[j];
        hat += lj * lj;
      }
      return { rawFit: fit, hat };
    };
    const obsFits = xs.map(x => loessAt(x));
    let sse = 0, traceHat = 0;
    for (let i = 0; i < n; i += 1) {
      const res = ys[i] - obsFits[i].rawFit;
      sse += res * res;
      traceHat += Math.sqrt(Math.max(0, obsFits[i].hat));
    }
    const df = Math.max(1, n - Math.min(n - 1, Math.round(traceHat)));
    const sigma = Math.sqrt(sse / df);
    const grid = gridXs.map(gx => {
      const { rawFit, hat } = loessAt(gx);
      const half = 1.96 * sigma * Math.sqrt(Math.max(1 / n, hat));
      return { x: gx, fit: rawFit, low: rawFit - half, high: rawFit + half };
    });
    return { mean: meanY, r, r2, olsStart: intercept + slope * xMin, olsEnd: intercept + slope * xMax, grid };
  }

  function paintFitChart(svg, pts, fmtVal, brushOpts = null) {
    const fit = computeTrendFit(pts);
    if (!fit) { svg.replaceChildren(); svgBrushCfg.delete(svg); return null; }
    const W = 460, H = 118, leftX = 34, rightX = W - 6, topY = 12, baseY = H - 16;
    const allY = [...pts.map(p => p.y), ...fit.grid.map(g => g.low), ...fit.grid.map(g => g.high)];
    let yMin = Math.min(...allY), yMax = Math.max(...allY);
    const pad = Math.max(1e-4, (yMax - yMin) * 0.12);
    yMin = Math.max(0, yMin - pad);
    yMax += pad;
    const ySpan = Math.max(1e-6, yMax - yMin);
    const xMin = pts[0].x, xMax = pts[pts.length - 1].x, xSpan = Math.max(1e-6, xMax - xMin);
    const mapX = x => +(leftX + ((x - xMin) / xSpan) * (rightX - leftX)).toFixed(1);
    const mapY = y => +(baseY - ((y - yMin) / ySpan) * (baseY - topY)).toFixed(1);

    const els = [];
    for (const frac of [0, 0.33, 0.67, 1]) {
      const v = yMin + ySpan * (1 - frac);
      const gy = +(topY + frac * (baseY - topY)).toFixed(1);
      els.push(svgEl('line', { x1: leftX, y1: gy, x2: rightX, y2: gy, stroke: 'var(--ct-rule)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      const lbl = svgEl('text', { x: 2, y: +(gy + 3).toFixed(1), class: 'a-axis-txt' });
      lbl.textContent = fmtVal(v);
      els.push(lbl);
    }
    const tickCount = Math.min(5, pts.length);
    for (let i = 0; i < tickCount; i += 1) {
      const idx = tickCount === 1 ? 0 : Math.round((i * (pts.length - 1)) / (tickCount - 1));
      const tx = mapX(pts[idx].x);
      const anchor = i === 0 ? 'start' : i === tickCount - 1 ? 'end' : 'middle';
      const xl = svgEl('text', { x: tx, y: H - 3, 'text-anchor': anchor, class: 'a-axis-txt' });
      xl.textContent = pts[idx].label;
      els.push(xl);
    }
    const topPts = fit.grid.map(g => `${mapX(g.x)},${mapY(g.high)}`);
    const botPts = [...fit.grid].reverse().map(g => `${mapX(g.x)},${mapY(g.low)}`);
    els.push(svgEl('path', { d: `M ${topPts.join(' L ')} L ${botPts.join(' L ')} Z`, class: 'a-ci-band' }));
    els.push(svgEl('line', { x1: leftX, y1: mapY(fit.olsStart), x2: rightX, y2: mapY(fit.olsEnd), class: 'a-ols-line' }));
    els.push(svgEl('path', { d: `M ${fit.grid.map(g => `${mapX(g.x)},${mapY(g.fit)}`).join(' L ')}`, class: 'a-fit-line' }));
    for (const pt of pts) {
      const dot = svgEl('circle', { cx: mapX(pt.x), cy: mapY(pt.y), r: 2.5, class: 'a-dot' });
      const ttl = svgEl('title');
      ttl.textContent = `${pt.label}: ${fmtVal(pt.y)}`;
      dot.append(ttl);
      els.push(dot);
    }
    const brush = svgEl('rect', { class: 'chart-brush' });
    brush.style.display = 'none';
    els.push(brush);
    svg.replaceChildren(...els);
    if (brushOpts) {
      setSvgBrush(svg, {
        W, leftX, rightX, topPad: topY, baseY, brush,
        tip: brushOpts.tip ?? null,
        ptXs: pts.map(p => mapX(p.x)),
        labels: pts.map(p => p.label),
        onZoom: brushOpts.onZoom,
        onReset: brushOpts.onReset,
      });
    }
    return fit;
  }

  function paintBarRows(items, totalTokens, showSessions = false) {
    const sorted = [...(items ?? [])].sort((a, b) => (
      historySort === 'cost'
        ? (pickCost(b) ?? 0) - (pickCost(a) ?? 0)
        : historySort === 'sessions'
          ? (b.sessions ?? 0) - (a.sessions ?? 0)
          : (b.tokens ?? 0) - (a.tokens ?? 0)
    ));
    const denom = Math.max(1, sorted.reduce((acc, x) => acc + (x.tokens ?? 0), 0), totalTokens ?? 0);
    const maxVal = Math.max(1, ...sorted.map(x => (
      historySort === 'cost' ? (pickCost(x) ?? 0) : historySort === 'sessions' ? (x.sessions ?? 0) : (x.tokens ?? 0)
    )));
    query('[data-u-bars]').replaceChildren(...sorted.map(item => {
      const row = document.createElement('div');
      const head = document.createElement('div');
      head.className = 'session-bar-head';
      const name = document.createElement('span');
      name.className = 'session-bar-name';
      name.textContent = showSessions ? (item.title || item.id) : item.name;
      if (item.path || item.model) name.title = item.path || item.model;
      const val = document.createElement('span');
      val.className = 'session-bar-val';
      const pct = ((100 * (item.tokens ?? 0)) / denom).toFixed(1);
      const pctEl = document.createElement('span');
      pctEl.className = 'seg-pct';
      pctEl.textContent = `${pct}%`;
      const itemCost = pickCost(item);
      const costStr = Number.isFinite(itemCost) ? ` · ${usd(itemCost)}` : '';
      const metaText = showSessions
        ? `${compact(item.tokens)}${costStr}${item.model ? ` · ${item.model}` : ''}`
        : `${compact(item.tokens)}${costStr} · ${t(`${number(item.sessions)} 次`, `${number(item.sessions)}s`)}`;
      val.append(pctEl, document.createTextNode(metaText));
      head.append(name, val);
      const track = document.createElement('div');
      track.className = 'session-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      const curVal = historySort === 'cost' ? (itemCost ?? 0) : historySort === 'sessions' ? (item.sessions ?? 0) : (item.tokens ?? 0);
      fill.style.width = `${Math.min(100, Math.round((100 * curVal) / maxVal))}%`;
      track.append(fill);
      row.append(head, track);
      return row;
    }));
  }

  function paintUsageHeroSplit(bd, coverage) {
    const hasHit = bd && bd.input > 0;
    const showSplit = Boolean(hasHit && (coverage === undefined || coverage >= 0.75));
    if (hasHit) {
      const hitPct = ((100 * (bd.cached ?? 0)) / bd.input).toFixed(1);
      text('[data-u-hit]', `${hitPct}%`);
      text('[data-u-hit-sub]', coverage !== undefined && coverage < 0.75
        ? t(`样本 ${Math.round(coverage * 100)}%`, `${Math.round(coverage * 100)}% sampled`)
        : t(`命中 ${compact(bd.cached)}`, `Hit ${compact(bd.cached)}`));
    } else {
      text('[data-u-hit]', '—');
      text('[data-u-hit-sub]', '');
    }
    query('[data-u-split]').hidden = !showSplit;
    query('[data-u-stack]').hidden = !showSplit;
    if (!showSplit) return;
    const newIn = Math.max(0, (bd.input ?? 0) - (bd.cached ?? 0));
    const cached = Math.min(bd.input ?? 0, Math.max(0, bd.cached ?? 0));
    const out = bd.output ?? 0;
    const sum = Math.max(1, newIn + cached + out);
    text('[data-u-in]', compact(newIn));
    text('[data-u-in-pct]', `${((100 * newIn) / sum).toFixed(1)}%`);
    text('[data-u-ca]', compact(cached));
    text('[data-u-ca-pct]', `${((100 * cached) / sum).toFixed(1)}%`);
    text('[data-u-out]', compact(out));
    text('[data-u-out-pct]', `${((100 * out) / sum).toFixed(1)}%`);
    const stack = query('[data-u-stack]');
    stack.querySelector('.s-in').style.width = `${(100 * newIn) / sum}%`;
    stack.querySelector('.s-ca').style.width = `${(100 * cached) / sum}%`;
    stack.querySelector('.s-out').style.width = `${(100 * out) / sum}%`;
  }

  function paintUsage(detail, animateSwitch = false) {
    const history = detail.history;
    if (usageScope !== 'session' && !history) usageScope = 'session';
    const ranges = [['session', t('本会话', 'Session')]];
    if (history) {
      ranges.push(
        ['today', t('今日', 'Today')],
        ['h24', '24h'],
        ['d7', t('7天', '7d')],
        ['d14', t('14天', '14d')],
        ['d30', t('30天', '30d')],
        ['all', t('全部', 'All')],
        ['custom', t('自定义', 'Custom')],
      );
    }
    renderPillSwitch(query('[data-usage-ranges]'), ranges, usageScope, next => {
      usageScope = next;
      zoomRanges.usage = null;
      saveUiState({ usageScope });
      paintUsage(readings.detail ?? {}, true);
    });

    const tokPane = query('[data-u-pane-tokens]');
    const modPane = query('[data-u-pane-models]');
    const subPane = query('[data-u-pane-subagents]');
    const toolPane = query('[data-tool-chips]');
    const barsPane = query('[data-u-bars]');

    const dateBar = query('[data-date-bar]');
    const chRow = query('[data-u-channel-row]');
    if (usageScope === 'session') {
      dateBar.hidden = true;
      chRow.hidden = true;
      const totals = detail.totals;
      const hasTotals = Boolean(totals && Number.isFinite(totals.input));
      const hasHero = hasTotals || Boolean(history);
      query('[data-usage-hero]').hidden = !hasHero;
      text('[data-usage-span]', t('当前聊天', 'Current Chat'));
      const sessCost = pickCost(detail, detail);
      if (hasTotals) {
        text('[data-u-total]', compact((totals.input ?? 0) + (totals.output ?? 0)));
        text('[data-u-count]', detail.request_count ? t(`${number(detail.request_count)} 次请求`, `${number(detail.request_count)} calls`) : '');
        if (Number.isFinite(sessCost)) {
          text('[data-u-mid-lbl]', t('估算费用', 'Est. Cost'));
          text('[data-u-mid]', usd(sessCost, detail));
          text('[data-u-mid-sub]', Number.isFinite(totals.reasoning) && totals.reasoning > 0 ? t(`推理 ${compact(totals.reasoning)}`, `${compact(totals.reasoning)} reason`) : '');
        } else {
          text('[data-u-mid-lbl]', t('推理 Token', 'Reasoning'));
          text('[data-u-mid]', compact(totals.reasoning));
          text('[data-u-mid-sub]', '');
        }
        paintUsageHeroSplit(totals);
      } else {
        text('[data-u-mid-lbl]', t('估算费用', 'Est. Cost'));
        text('[data-u-total]', '—');
        text('[data-u-count]', '');
        text('[data-u-mid]', '—');
        text('[data-u-mid-sub]', '');
        paintUsageHeroSplit(null);
      }

      const reqPts = [...(detail.requests ?? [])].reverse().map((r, idx) => ({
        label: formatTime(r.ts) || `#${idx + 1}`,
        tokens: r.input ?? 0,
        model: r.model || '',
        sessions: 1,
      }));
      const reqPeak = reqPts.reduce((best, p) => (!best || p.tokens > best.tokens ? p : best), null);
      const compCount = detail.meta?.compactions ?? 0;
      const ctxTag = compCount > 0
        ? t(`本会话 · ${compCount} 次压缩`, `Session · ${compCount} compact`)
        : t('本会话', 'Session');
      paintTrendSvg(reqPts, t('上下文请求', 'Context'), ctxTag, reqPeak && reqPeak.tokens > 0 ? reqPeak : null, 'calls', t('上下文走势', 'Context Trend'), {
        onChanged: () => paintUsage(readings.detail ?? {}),
      });

      const modelEntries = Object.entries(detail.models ?? {}).sort(
        (a, b) => ((b[1].input ?? 0) + (b[1].output ?? 0)) - ((a[1].input ?? 0) + (a[1].output ?? 0)),
      );
      const sub = detail.subagents;
      const subItems = sub?.items ?? [];
      const hasSub = Boolean(sub && (sub.count > 0 || subItems.length > 0));
      const toolEntries = Object.entries(detail.tools ?? {}).sort((a, b) => b[1] - a[1]);

      const dims = [['tokens', 'Token']];
      if (modelEntries.length) dims.push(['models', t(`模型 (${modelEntries.length})`, `Models (${modelEntries.length})`)]);
      if (hasSub) dims.push(['subagents', t(`子代理 (${sub.count})`, `Subagents (${sub.count})`)]);
      if (toolEntries.length) dims.push(['tools', t(`工具 (${toolEntries.length})`, `Tools (${toolEntries.length})`)]);
      if (!dims.some(([k]) => k === sessionDim)) sessionDim = 'tokens';

      query('[data-u-seg-head]').hidden = !hasHero && dims.length <= 1;
      renderPillSwitch(query('[data-u-dims]'), dims.map(([k, lbl]) => [k, lbl]), sessionDim, next => {
        sessionDim = next;
        paintUsage(readings.detail ?? {});
      });
      query('[data-u-sorts]').hidden = true;

      tokPane.hidden = sessionDim !== 'tokens';
      modPane.hidden = sessionDim !== 'models';
      subPane.hidden = sessionDim !== 'subagents';
      toolPane.hidden = sessionDim !== 'tools';
      barsPane.hidden = true;

      const rows = [
        ['input', t('输入', 'Input')],
        ['cached', t('其中缓存', 'Cached')],
        ['output', t('输出', 'Output')],
        ['reasoning', t('推理', 'Reasoning')],
      ];
      fillRows('[data-usage-rows]', detail.latest || detail.totals ? rows.map(([key, label]) =>
        [label, number(detail.latest?.[key]), number(detail.totals?.[key])]) : [], t('暂无 token 用量记录', 'No token usage recorded'));

      fillRows('[data-model-rows]', modelEntries.map(([name, s]) => {
        const hit = s.input > 0 && s.cached > 0 ? Math.round((100 * s.cached) / s.input) : null;
        const inCell = hit !== null ? cellWithSub(compact(s.input), t(`缓存 ${hit}%`, `${hit}% cached`)) : compact(s.input);
        const outCell = s.reasoning > 0 ? cellWithSub(compact(s.output), t(`推理 ${compact(s.reasoning)}`, `${compact(s.reasoning)} reason`)) : compact(s.output);
        return [name, number(s.requests), inCell, outCell, usd(pickCost(s, detail), detail)];
      }), t('暂无模型记录', 'No model usage recorded'), 5);

      const statusLabels = { completed: t('已完成', 'Done'), closed: t('已关闭', 'Closed'), running: t('运行中', 'Running'), open: t('运行中', 'Open'), errored: t('失败', 'Failed') };
      fillRows('[data-subagent-rows]', subItems.map(item => [
        cellWithSub(item.title || (item.id ? item.id.slice(0, 8) : '—'), item.model || ''),
        statusLabels[item.status] ?? (item.status || '—'),
        compact(item.tokens),
      ]), t('暂无子代理详情', 'No subagent details'));

      fillToolChips(toolPane, toolEntries);
      return;
    }

    // Cross-session range view (Today / 24h / 7d / 14d / 30d / All / Custom)
    query('[data-usage-hero]').hidden = false;
    dateBar.hidden = usageScope !== 'custom';
    const channels = history.channels;
    const activeCh = resolveChannel(detail);
    const showChannels = Boolean(channels && channels.external && channels.external.all?.sessions > 0);
    chRow.hidden = !showChannels;
    if (showChannels) {
      const chOpts = [
        ['official', t('官方', 'Official')],
        ['external', t('第三方', '3rd-Party')],
        ['all', t('全部', 'All')],
      ];
      renderPillSwitch(query('[data-usage-channels]'), chOpts, activeCh, next => {
        usageChannel = next;
        zoomRanges.usage = null;
        render();
      });
    }
    const scopedHistory = showChannels
      ? (activeCh === 'official' ? (channels.official ?? history) : activeCh === 'external' ? (channels.external ?? history) : history)
      : history;
    let active;
    if (usageScope === 'custom') {
      const daily = Array.isArray(scopedHistory.daily) ? scopedHistory.daily : [];
      const fromInput = query('[data-date-from]');
      const toInput = query('[data-date-to]');
      const nowDt = new Date();
      const todayYmd = `${nowDt.getFullYear()}-${String(nowDt.getMonth() + 1).padStart(2, '0')}-${String(nowDt.getDate()).padStart(2, '0')}`;
      if (!customTo) customTo = daily.length ? daily[daily.length - 1].date : todayYmd;
      if (!customFrom) customFrom = daily.length ? daily[Math.max(0, daily.length - 7)].date : customTo;
      if (fromInput.value !== customFrom) fromInput.value = customFrom;
      if (toInput.value !== customTo) toInput.value = customTo;
      active = buildCustomBucket(daily, customFrom, customTo);
    } else {
      active = scopedHistory[usageScope] ?? scopedHistory.d30 ?? scopedHistory.all ?? { sessions: 0, tokens: 0 };
    }
    const rangeLabel = (ranges.find(([k]) => k === usageScope) ?? ranges[1])[1];
    text('[data-usage-span]', formatSpan(active.start_ts, active.end_ts));
    text('[data-u-total]', compact(active.tokens));
    text('[data-u-count]', t(`${number(active.sessions)} 会话`, `${number(active.sessions)} sessions`));
    const activeCost = pickCost(active.breakdown, detail);
    if (Number.isFinite(activeCost)) {
      text('[data-u-mid-lbl]', t('估算费用', 'Est. Cost'));
      text('[data-u-mid]', usd(activeCost, detail));
      const avgStr = active.sessions > 0 ? t(`均值 ${compact(Math.round((active.tokens ?? 0) / active.sessions))}`, `Avg ${compact(Math.round((active.tokens ?? 0) / active.sessions))}`) : '';
      const cov = active.breakdown?.coverage;
      text('[data-u-mid-sub]', Number.isFinite(cov) && cov < 0.75 ? (avgStr ? `${avgStr} · ${t('含估算', '~est.')}` : t('含估算', '~est.')) : avgStr);
    } else {
      text('[data-u-mid-lbl]', t('单会话均值', 'Avg / Session'));
      text('[data-u-mid]', active.sessions > 0 ? compact(Math.round((active.tokens ?? 0) / active.sessions)) : '—');
      text('[data-u-mid-sub]', '');
    }
    paintUsageHeroSplit(active.breakdown, active.breakdown?.coverage);
    if (animateSwitch) {
      const kpis = query('.hero-kpis');
      kpis.classList.remove('usage-morph');
      void kpis.offsetWidth;
      kpis.classList.add('usage-morph');
    }

    const kindLabel = active.trend_kind === 'hourly' ? t('小时', 'Hourly') : active.trend_kind === 'weekly' ? t('按周', 'Weekly') : t('按天', 'Daily');
    paintTrendSvg(active.trend ?? [], kindLabel, rangeLabel, active.peak, 'sessions', null, {
      onChanged: () => paintUsage(readings.detail ?? {}),
    });

    tokPane.hidden = true;
    modPane.hidden = true;
    subPane.hidden = true;
    toolPane.hidden = true;

    const models = active.top_models ?? (usageScope === 'd30' ? scopedHistory.top_models : []) ?? [];
    const projects = active.top_projects ?? (usageScope === 'd30' ? scopedHistory.top_projects : []) ?? [];
    const sessionsList = active.top_sessions ?? [];
    const dims = [
      ['models', t(`模型 (${models.length})`, `Models (${models.length})`), models, false],
      ['projects', t(`工作区 (${projects.length})`, `Workspaces (${projects.length})`), projects, false],
      ['sessions', t(`会话 (${sessionsList.length})`, `Sessions (${sessionsList.length})`), sessionsList, true],
    ];
    barsPane.hidden = models.length === 0 && projects.length === 0 && sessionsList.length === 0;
    query('[data-u-seg-head]').hidden = barsPane.hidden;
    if (!barsPane.hidden) {
      renderPillSwitch(query('[data-u-dims]'), dims.map(([k, lbl]) => [k, lbl]), historyDim, next => {
        historyDim = next;
        saveUiState({ historyDim });
        paintUsage(readings.detail ?? {}, true);
      });
      const hasCostSort = (dims.find(([k]) => k === historyDim)?.[2] ?? []).some(x => Number.isFinite(pickCost(x, detail)));
      const sortOpts = historyDim === 'sessions'
        ? []
        : hasCostSort
          ? [['tokens', 'Tokens'], ['cost', t('费用', 'Cost')], ['sessions', t('会话数', 'Sessions')]]
          : [['tokens', 'Tokens'], ['sessions', t('会话数', 'Sessions')]];
      if (!sortOpts.some(([k]) => k === historySort)) historySort = 'tokens';
      query('[data-u-sorts]').hidden = sortOpts.length === 0;
      if (sortOpts.length > 0) {
        renderPillSwitch(query('[data-u-sorts]'), sortOpts, historySort, next => {
          historySort = next;
          paintUsage(readings.detail ?? {}, true);
        });
      }
      const chosen = dims.find(([k]) => k === historyDim) ?? dims[0];
      paintBarRows(chosen[2], active.tokens, chosen[3]);
      if (animateSwitch) {
        barsPane.classList.remove('usage-morph');
        void barsPane.offsetWidth;
        barsPane.classList.add('usage-morph');
      }
    }
  }

  function paintAnalyticsPane(detail) {
    const reqs = detail.requests ?? [];
    const turns = detail.turns ?? [];
    const steps = detail.steps ?? [];
    const speeds = [...reqs.map(r => r.speed), ...(readings.speed_history ?? [])].filter(Number.isFinite);
    const fastest = speeds.length ? Math.max(...speeds) : null;
    const callTtfts = reqs.map(r => r.ttft_ms).filter(Number.isFinite);
    const turnTtfts = turns.map(turn => turn.ttft_ms).filter(Number.isFinite);
    const ttfts = (callTtfts.length ? callTtfts : turnTtfts).sort((a, b) => a - b);
    const medianTtft = ttfts.length
      ? (ttfts.length % 2 ? ttfts[(ttfts.length - 1) >> 1] : (ttfts[ttfts.length / 2 - 1] + ttfts[ttfts.length / 2]) / 2)
      : readings.ttft_ms;
    const spans = reqs.map(r => r.duration_ms).filter(Number.isFinite);
    const fallbackSpans = spans.length ? spans : turns.map(turn => turn.duration_ms).filter(Number.isFinite);
    const avgSpan = fallbackSpans.length ? fallbackSpans.reduce((a, b) => a + b, 0) / fallbackSpans.length : null;
    const kpiCards = [
      [t('平均速度', 'Avg Speed'), speed(detail.avg_speed)],
      [t('最快峰值', 'Fastest'), speed(fastest)],
      [t('中位延迟', 'Median TTFT'), duration(medianTtft)],
      [t('平均耗时', 'Avg Call Span'), duration(avgSpan)],
    ];
    query('[data-s-analytics-kpis]').replaceChildren(...kpiCards.map(([lbl, val]) => {
      const card = document.createElement('div');
      card.className = 'analytics-card';
      const sp = document.createElement('span');
      sp.textContent = lbl;
      const st = document.createElement('strong');
      st.textContent = val;
      card.append(sp, st);
      return card;
    }));

    // 1. Session Trend card (chronological calls)
    const chrono = [...reqs].reverse();
    let cumCost = 0;
    const linePts = chrono.map((r, i) => {
      const outTok = r.output ?? 0;
      const newIn = Number.isFinite(r.cached) ? Math.max(0, (r.input ?? 0) - r.cached) : (r.input ?? 0);
      const rCost = pickCost(r, detail);
      if (Number.isFinite(rCost)) cumCost += rCost;
      const hitPct = r.input > 0 && Number.isFinite(r.cached) ? (100 * r.cached) / r.input : null;
      return {
        x: i + 1,
        label: `#${r.seq ?? (i + 1)}`,
        model: r.model || '',
        net: newIn + outTok,
        newIn,
        output: outTok,
        reasoning: r.reasoning ?? 0,
        tps: Number.isFinite(r.speed) ? r.speed : null,
        ttft: Number.isFinite(r.ttft_ms) ? r.ttft_ms : null,
        span: Number.isFinite(r.duration_ms) ? r.duration_ms : null,
        cost: Number.isFinite(rCost) ? rCost : null,
        callCost: Number.isFinite(rCost) ? rCost : null,
        cache: hitPct,
      };
    });
    const lineMetrics = [
      ['net', t('净Token', 'New'), v => compact(v), v => compact(v)],
      ['output', t('输出', 'Output'), v => compact(v), v => compact(v)],
      ['tps', 'TPS', v => `${v.toFixed(1)} t/s`, v => `${Math.round(v)}`],
      ['ttft', 'TTFT', v => duration(v), v => duration(v)],
      ['span', t('耗时', 'Span'), v => duration(v), v => duration(v)],
      ['cost', t('费用', 'Cost'), v => usd(v), v => usd(v)],
    ];
    if (!lineMetrics.some(([k]) => k === aLineMetric)) aLineMetric = 'net';
    renderPillSwitch(query('[data-a-line-metrics]'), lineMetrics.map(([k, lbl]) => [k, lbl]), aLineMetric, next => {
      aLineMetric = next;
      zoomRanges.line = null;
      saveUiState({ aLineMetric });
      render();
    });
    const activeLineOpt = lineMetrics.find(([k]) => k === aLineMetric) ?? lineMetrics[0];
    const fullLineSeries = linePts.filter(p => Number.isFinite(p[aLineMetric])).map(p => ({ ...p, val: p[aLineMetric] }));
    const lineSlice = applyZoomSlice(fullLineSeries, zoomRanges.line);
    const lineSeries = lineSlice.pts;
    const linePeak = lineSeries.reduce((best, p) => (!best || p.val > best.val ? p : best), null);
    const fmtLine = activeLineOpt[2];
    const lineLastVal = lineSeries.length ? lineSeries[lineSeries.length - 1].val : null;
    const sliceCost = lineSeries.reduce((s, p) => s + (Number.isFinite(p.callCost) ? p.callCost : 0), 0);
    const badgeVal = aLineMetric === 'cost' ? ((lineSlice.zoomed ? sliceCost : cumCost) > 0 || lineSeries.length ? usd(lineSlice.zoomed ? sliceCost : cumCost) : null) : (lineLastVal !== null ? fmtLine(lineLastVal) : null);
    text('[data-a-line-badge]', lineSeries.length
      ? `${lineSeries.length} ${t('次', 'calls')}${badgeVal !== null ? ` · ${aLineMetric === 'cost' ? t('共 ', '') : ''}${badgeVal}` : ''}`
      : '—');
    const lineOk = renderAreaChart({
      svg: query('[data-a-line-svg]'),
      axis: query('[data-a-line-axis]'),
      tip: query('[data-a-line-tip]'),
      peakEl: query('[data-a-line-peak]'),
      metaEl: null,
      gradId: 'ct-a-line-grad',
      W: 460,
      H: 112,
      pts: lineSeries,
      valKey: 'val',
      peak: linePeak,
      adaptiveY: true,
      formatY: activeLineOpt[3],
      formatPeak: pk => t(`峰值 ${pk.label} · ${fmtLine(pk.val)}`, `Peak ${pk.label} · ${fmtLine(pk.val)}`),
      formatTip: pt => aLineMetric === 'net'
        ? `${pt.label} · ${fmtLine(pt.val)} (${t('新输入', 'In')} ${compact(pt.newIn)} + ${t('输出', 'Out')} ${compact(pt.output)})`
        : aLineMetric === 'output' && pt.reasoning > 0
          ? `${pt.label} · ${fmtLine(pt.val)} (${t('含思考', 'Think')} ${compact(pt.reasoning)})`
          : `${pt.label} · ${fmtLine(pt.val)}${pt.model ? ` (${pt.model})` : ''}`,
      onZoom: (lo, hi) => {
        zoomRanges.line = { lo: lineSlice.offset + lo, hi: lineSlice.offset + hi };
        render();
      },
      onReset: () => {
        if (!zoomRanges.line) return;
        zoomRanges.line = null;
        render();
      },
    });
    updateResetBtn(query('[data-a-line-reset]'), lineSlice, () => {
      zoomRanges.line = null;
      render();
    });
    query('[data-a-line-wrap]').hidden = !lineOk;
    query('[data-a-line-empty]').hidden = lineOk;

    // 2. Trend Fit card (LOESS + 95% CI + OLS)
    const fitMetrics = [
      ['tps', 'TPS', v => `${v.toFixed(0)}`, v => `${v.toFixed(1)} tok/s`],
      ['ttft', 'TTFT', v => duration(v), v => duration(v)],
      ['cache', t('缓存', 'Cache'), v => `${v.toFixed(0)}%`, v => `${v.toFixed(1)}%`],
      ['span', t('耗时', 'Span'), v => duration(v), v => duration(v)],
      ['cost', t('费用', 'Cost'), v => usd(v), v => usd(v)],
    ];
    if (!fitMetrics.some(([k]) => k === aFitMetric)) aFitMetric = 'tps';
    renderPillSwitch(query('[data-a-fit-metrics]'), fitMetrics.map(([k, lbl]) => [k, lbl]), aFitMetric, next => {
      aFitMetric = next;
      zoomRanges.fit = null;
      saveUiState({ aFitMetric });
      render();
    });
    const activeFitOpt = fitMetrics.find(([k]) => k === aFitMetric) ?? fitMetrics[0];
    let fullFitSamples;
    let fitUnitIsTurn = false;
    if (aFitMetric === 'ttft') {
      const perCallTtft = linePts.filter(p => Number.isFinite(p.ttft)).map(p => ({ x: p.x, y: p.ttft, label: p.label }));
      if (perCallTtft.length >= 2) {
        fullFitSamples = perCallTtft;
      } else {
        fitUnitIsTurn = true;
        const srcTurns = Array.isArray(detail.ttft_history) && detail.ttft_history.length
          ? detail.ttft_history
          : [...turns].reverse().map((turn, idx) => ({ seq: idx + 1, ttft_ms: turn.ttft_ms })).filter(x => Number.isFinite(x.ttft_ms));
        fullFitSamples = srcTurns.filter(x => Number.isFinite(x.ttft_ms)).map((x, idx) => ({
          x: idx + 1,
          y: x.ttft_ms,
          label: t(`轮#${x.seq ?? (idx + 1)}`, `T#${x.seq ?? (idx + 1)}`),
        }));
      }
    } else {
      const fitKey = aFitMetric === 'cost' ? 'callCost' : aFitMetric;
      fullFitSamples = linePts.filter(p => Number.isFinite(p[fitKey])).map(p => ({ x: p.x, y: p[fitKey], label: p.label }));
    }
    const fitSlice = applyZoomSlice(fullFitSamples, zoomRanges.fit);
    const fitSamples = fitSlice.pts;
    const fitResult = paintFitChart(query('[data-a-fit-svg]'), fitSamples, activeFitOpt[2], {
      tip: query('[data-a-fit-tip]'),
      onZoom: (lo, hi) => {
        zoomRanges.fit = { lo: fitSlice.offset + lo, hi: fitSlice.offset + hi };
        render();
      },
      onReset: () => {
        if (!zoomRanges.fit) return;
        zoomRanges.fit = null;
        render();
      },
    });
    const fitZoomed = updateResetBtn(query('[data-a-fit-reset]'), fitSlice, () => {
      zoomRanges.fit = null;
      render();
    });
    query('[data-a-fit-zoom-row]').hidden = !fitZoomed;
    query('[data-a-fit-wrap]').hidden = !fitResult;
    const fitEmptyEl = query('[data-a-fit-empty]');
    fitEmptyEl.hidden = Boolean(fitResult);
    if (!fitResult) {
      fitEmptyEl.textContent = aFitMetric === 'ttft'
        ? t('需至少 2 次带首字时间戳的推理/回复才可拟合', 'Needs at least 2 calls or turns with TTFT')
        : t('暂无足够采样点生成回归拟合', 'Not enough samples for regression fit');
    }
    if (fitResult) {
      const unitLbl = fitUnitIsTurn ? t('轮', 'turns') : t('步', 'pts');
      text('[data-a-fit-badge]', t(`${fitSamples.length} ${unitLbl} · 均 ${activeFitOpt[3](fitResult.mean)}`, `${fitSamples.length} ${unitLbl} · avg ${activeFitOpt[3](fitResult.mean)}`));
      const rSign = fitResult.r >= 0 ? '+' : '';
      text('[data-a-fit-stats]', `r = ${rSign}${fitResult.r.toFixed(2)} · R² = ${fitResult.r2.toFixed(2)}`);
    } else {
      text('[data-a-fit-badge]', '—');
      text('[data-a-fit-stats]', '');
    }

    // 3. Models Summary card (4-color segments + speed + unit cost)
    const speedByModel = new Map();
    for (const r of reqs) {
      if (!r.model || !Number.isFinite(r.speed)) continue;
      const b = speedByModel.get(r.model) ?? [0, 0];
      b[0] += r.speed;
      b[1] += 1;
      speedByModel.set(r.model, b);
    }
    const modelEntries = Object.entries(detail.models ?? {}).sort(
      (a, b) => ((b[1].input ?? 0) + (b[1].output ?? 0)) - ((a[1].input ?? 0) + (a[1].output ?? 0)),
    );
    const totalModTok = Math.max(1, modelEntries.reduce((acc, [, s]) => acc + (s.input ?? 0) + (s.output ?? 0), 0));
    const totalModCost = modelEntries.reduce((acc, [, s]) => {
      const mc = pickCost(s, detail);
      return acc + (Number.isFinite(mc) ? mc : 0);
    }, 0);
    const totalModCalls = modelEntries.reduce((acc, [, s]) => acc + (s.requests ?? 0), 0);
    query('[data-a-models-card]').hidden = modelEntries.length === 0;
    if (modelEntries.length > 0) {
      text('[data-a-models-meta]', `${modelEntries.length} ${t('模型', 'models')} · ${number(totalModCalls)} ${t('次', 'calls')} · ${compact(totalModTok)}${totalModCost > 0 ? ` · ${usd(totalModCost)}` : ''}`);
      query('[data-a-models-list]').replaceChildren(...modelEntries.map(([name, s]) => {
        const card = document.createElement('div');
        card.className = 'smodel-card';
        const modIn = s.input ?? 0;
        const modCa = Math.min(modIn, Math.max(0, s.cached ?? 0));
        const modNewIn = Math.max(0, modIn - modCa);
        const modOut = s.output ?? 0;
        const modReason = Math.min(modOut, Math.max(0, s.reasoning ?? 0));
        const modReply = Math.max(0, modOut - modReason);
        const modTot = Math.max(1, modIn + modOut);
        const sharePct = (100 * (modIn + modOut)) / totalModTok;

        const top = document.createElement('div');
        top.className = 'smodel-top';
        const nm = document.createElement('span');
        nm.className = 'smodel-name';
        nm.textContent = name;
        const right = document.createElement('span');
        right.className = 'smodel-right';
        const pctB = document.createElement('span');
        pctB.className = 'smodel-pct';
        pctB.textContent = `${sharePct.toFixed(1)}%`;
        const tokB = document.createElement('span');
        tokB.textContent = compact(modIn + modOut);
        right.append(pctB, tokB);
        const modCost = pickCost(s, detail);
        if (Number.isFinite(modCost)) {
          const costB = document.createElement('strong');
          costB.textContent = usd(modCost, detail);
          right.append(costB);
        }
        top.append(nm, right);

        const bar = document.createElement('div');
        bar.className = 'smodel-bar';
        const inner = document.createElement('div');
        inner.className = 'smodel-bar-inner';
        inner.style.width = `${Math.max(4, Math.min(100, sharePct)).toFixed(1)}%`;
        for (const [cls, val] of [['s-in', modNewIn], ['s-ca', modCa], ['s-reason', modReason], ['s-out', modReply]]) {
          if (val <= 0) continue;
          const seg = document.createElement('i');
          seg.className = cls;
          seg.style.width = `${((100 * val) / modTot).toFixed(2)}%`;
          inner.append(seg);
        }
        bar.append(inner);

        const mid = document.createElement('div');
        mid.className = 'smodel-meta';
        const dots = document.createElement('span');
        dots.className = 'smodel-dots';
        for (const [dotCls, lbl, val] of [
          ['dot-in', t('输入', 'In'), modNewIn],
          ['dot-ca', t('缓存', 'Cache'), modCa],
          ['dot-re', t('思考', 'Think'), modReason],
          ['dot-out', t('输出', 'Out'), modReply],
        ]) {
          if (val <= 0) continue;
          const item = document.createElement('span');
          const d = document.createElement('i');
          d.className = dotCls;
          item.append(d, document.createTextNode(`${lbl} ${compact(val)}`));
          dots.append(item);
        }
        const callsSpan = document.createElement('span');
        callsSpan.textContent = t(`调用 ${number(s.requests)}`, `${number(s.requests)} calls`);
        mid.append(dots, callsSpan);

        const foot = document.createElement('div');
        foot.className = 'smodel-meta';
        foot.style.marginTop = '3px';
        const sb = speedByModel.get(name);
        const modAvgSpd = sb ? sb[0] / sb[1] : (modelEntries.length === 1 ? detail.avg_speed : null);
        const hitPct = modIn > 0 ? ((100 * modCa) / modIn).toFixed(1) : null;
        const leftParts = [];
        if (Number.isFinite(modAvgSpd)) leftParts.push(t(`均速 ${modAvgSpd.toFixed(1)} tok/s`, `${modAvgSpd.toFixed(1)} tok/s`));
        if (hitPct !== null) leftParts.push(t(`缓存 ${hitPct}%`, `Cache ${hitPct}%`));
        const lSpan = document.createElement('span');
        lSpan.textContent = leftParts.join(' · ') || '—';
        const rSpan = document.createElement('span');
        const modUnitCost = pickCost(s, detail);
        rSpan.textContent = Number.isFinite(modUnitCost) && (modIn + modOut) > 0
          ? t(`均价 ${usd(modUnitCost / ((modIn + modOut) / 1e6), detail)}/1M`, `${usd(modUnitCost / ((modIn + modOut) / 1e6), detail)}/1M`)
          : '';
        foot.append(lSpan, rSpan);

        card.append(top, bar, mid, foot);
        return card;
      }));
    }

    // 4. Step Breakdown & Top Tools
    const kindsObj = detail.step_kinds && Object.keys(detail.step_kinds).length
      ? detail.step_kinds
      : steps.reduce((acc, s) => { acc[s.kind] = (acc[s.kind] || 0) + 1; return acc; }, {});
    const kindEntries = Object.entries(kindsObj).sort((a, b) => b[1] - a[1]);
    const kindTotal = Math.max(1, kindEntries.reduce((acc, [, c]) => acc + c, 0));
    const kindMax = Math.max(1, ...kindEntries.map(([, c]) => c));
    query('[data-s-mix-card]').hidden = kindEntries.length === 0;
    query('[data-s-mix-bars]').replaceChildren(...kindEntries.map(([kind, cnt]) => {
      const row = document.createElement('div');
      const head = document.createElement('div');
      head.className = 'session-bar-head';
      const name = document.createElement('span');
      name.className = 'session-bar-name';
      name.textContent = Object.hasOwn(stepNames, kind) ? stepNames[kind] : t('其他步骤', 'Other');
      const val = document.createElement('span');
      val.className = 'session-bar-val';
      const pctEl = document.createElement('span');
      pctEl.className = 'seg-pct';
      pctEl.textContent = `${((100 * cnt) / kindTotal).toFixed(1)}%`;
      val.append(pctEl, document.createTextNode(t(`${number(cnt)} 次`, `${number(cnt)}`)));
      head.append(name, val);
      const track = document.createElement('div');
      track.className = 'session-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      fill.style.width = `${Math.min(100, Math.round((100 * cnt) / kindMax))}%`;
      track.append(fill);
      row.append(head, track);
      return row;
    }));
    const toolEntries = Object.entries(detail.tools ?? {}).sort((a, b) => b[1] - a[1]);
    query('[data-s-tools-card]').hidden = toolEntries.length === 0;
    fillToolChips(query('[data-s-tools-chips]'), toolEntries);
  }

  function render() {
    const detail = readings.detail ?? {};
    paintMeta(detail.meta);
    const curBtn = query('[data-currency-toggle]');
    if (curBtn) {
      const curMode = resolveCurrency(detail);
      curBtn.textContent = curMode === 'cny' ? '¥ RMB' : '$ USD';
      curBtn.setAttribute('aria-pressed', String(curMode === 'cny'));
    }
    const totalTabCount = detail.request_count || detail.step_count || 0;
    text('[data-tab-steps-count]', totalTabCount ? `(${number(totalTabCount)})` : '');
    if (activeTab === 0) {
      text('[data-stat="speed"]', speed(readings.speed));
      paintSparkline(readings.speed_history);
      text('[data-stat="ttft"]', Number.isFinite(readings.ttft_ms) ? `${(readings.ttft_ms / 1000).toFixed(1)} s` : '—');
      text('[data-stat="average"]', speed(detail.avg_speed));
      const hasTotals = Boolean(detail.totals || detail.latest);
      const ovCost = pickCost(detail, detail);
      text('[data-stat="cost"]', Number.isFinite(ovCost) ? usd(ovCost, detail) : (hasTotals ? usd(0, detail) : '—'));
      text('[data-stat="requests"]', detail.request_count ? number(detail.request_count) : (hasTotals ? '0' : '—'));
      const hitSrc = (detail.totals?.input ?? 0) > 0 ? detail.totals : ((detail.context?.input ?? 0) > 0 ? detail.context : null);
      text('[data-stat="cache-hit"]', hitSrc && Number.isFinite(hitSrc.cached) ? `${Math.round((100 * hitSrc.cached) / hitSrc.input)}%` : '—');
      const sub = detail.subagents;
      text('[data-stat="subagents"]', sub && sub.count > 0
        ? (sub.tokens_used > 0 ? `${number(sub.count)} (${compact(sub.tokens_used)})` : number(sub.count))
        : (hasTotals ? '0' : '—'));
      paintContext(detail.context);
      paintQuota(detail.rate_limits);
    } else if (activeTab === 1) {
      paintUsage(detail);
    } else {
      const turns = detail.turns ?? [];
      const reqs = detail.requests ?? [];
      const steps = detail.steps ?? [];
      const totalCalls = detail.request_count || reqs.length;
      const totalSteps = detail.step_count || steps.length;
      const totalTurns = detail.turn_count || turns.length;

      const dims = [
        ['calls', t(`模型调用 (${number(totalCalls)})`, `Calls (${number(totalCalls)})`), totalCalls],
        ['steps', t(`步骤明细 (${number(totalSteps)})`, `Steps (${number(totalSteps)})`), totalSteps],
        ['turns', t(`轮次 (${number(totalTurns)})`, `Turns (${number(totalTurns)})`), totalTurns],
        ['analytics', t('分析', 'Analytics'), 0],
      ];
      const activeDim = stepsDim ?? (reqs.length > 0 ? 'calls' : 'steps');
      renderPillSwitch(query('[data-s-dims]'), dims.map(([k, lbl]) => [k, lbl]), activeDim, next => {
        stepsDim = next;
        saveUiState({ stepsDim });
        render();
      });

      query('[data-s-pane-calls]').hidden = activeDim !== 'calls';
      query('[data-s-pane-steps]').hidden = activeDim !== 'steps';
      query('[data-s-pane-turns]').hidden = activeDim !== 'turns';
      query('[data-s-pane-analytics]').hidden = activeDim !== 'analytics';

      const sortsPane = query('[data-s-sorts]');
      const showCallSorts = activeDim === 'calls' && reqs.length > 1;
      sortsPane.hidden = !showCallSorts;
      if (showCallSorts) {
        const sortOpts = [['latest', t('最新', 'Latest')], ['cost', t('费用', 'Cost')], ['slow', t('最慢', 'Slow')]];
        renderPillSwitch(sortsPane, sortOpts, callsSort, next => {
          callsSort = next;
          render();
        });
      }

      const sortedReqs = callsSort === 'cost'
        ? [...reqs].sort((a, b) => (pickCost(b, detail) ?? -1) - (pickCost(a, detail) ?? -1))
        : callsSort === 'slow'
          ? [...reqs].sort((a, b) => {
            const diff = (a.speed ?? Infinity) - (b.speed ?? Infinity);
            return diff !== 0 ? diff : (b.duration_ms ?? -1) - (a.duration_ms ?? -1);
          })
          : reqs;
      const displayReqs = sortedReqs.slice(0, 200);

      if (activeDim === 'calls') {
        text('[data-s-count]', totalCalls
          ? (displayReqs.length === totalCalls ? t(`共 ${number(totalCalls)} 次`, `${number(totalCalls)} calls`) : t(`近 ${displayReqs.length} / ${number(totalCalls)} 次`, `${displayReqs.length} of ${number(totalCalls)}`))
          : '');
      } else if (activeDim === 'steps') {
        text('[data-s-count]', detail.step_count ? t(`共 ${number(detail.step_count)} 条`, `${number(detail.step_count)} steps`) : '');
      } else if (activeDim === 'turns') {
        text('[data-s-count]', detail.turn_count ? t(`共 ${number(detail.turn_count)} 轮`, `${number(detail.turn_count)} turns`) : '');
      } else {
        text('[data-s-count]', totalCalls || totalSteps ? t(`${number(totalCalls)} 调用 · ${number(totalSteps)} 步`, `${number(totalCalls)} calls · ${number(totalSteps)} steps`) : '');
      }

      const reqTbody = query('[data-request-rows]');
      if (!displayReqs.length) {
        fillRows('[data-request-rows]', [], t('暂无模型调用记录', 'No model calls recorded'), 7);
      } else {
        reqTbody.replaceChildren(...displayReqs.map((req, idx) => {
          const tr = document.createElement('tr');
          const cSeq = document.createElement('td');
          cSeq.className = 'col-seq';
          cSeq.textContent = `#${req.seq ?? (totalCalls - idx)}`;
          if (req.ts) cSeq.title = formatTime(req.ts);

          const cModel = document.createElement('td');
          cModel.textContent = req.model || t('未知模型', 'Unknown');

          const cSpd = document.createElement('td');
          cSpd.className = 'col-spd';
          cSpd.textContent = Number.isFinite(req.speed) ? `${req.speed.toFixed(1)} tok/s` : '—';

          const cSpan = document.createElement('td');
          cSpan.textContent = Number.isFinite(req.duration_ms) ? duration(req.duration_ms) : '—';

          const cTok = document.createElement('td');
          const thinkStr = Number.isFinite(req.reasoning) && req.reasoning > 0 ? compact(req.reasoning) : '0';
          cTok.textContent = `${compact(req.input)} / ${thinkStr} / ${compact(req.output)}`;

          const cCache = document.createElement('td');
          cCache.className = 'col-cache';
          const hit = req.input > 0 && Number.isFinite(req.cached) ? ((100 * req.cached) / req.input).toFixed(1) : null;
          cCache.textContent = hit !== null ? `${hit}%` : '—';

          const cCost = document.createElement('td');
          cCost.className = 'col-cost';
          cCost.textContent = usd(pickCost(req, detail), detail);

          tr.append(cSeq, cModel, cSpd, cSpan, cTok, cCache, cCost);
          return tr;
        }));
      }
      fillRows('[data-step-rows]', steps.map(step => [stepTitle(step), duration(step.duration_ms), number(step.tokens)]), t('暂无步骤记录', 'No steps recorded'));
      fillRows('[data-turn-rows]', turns.map(turn => [turn.status === 'aborted' ? t('中止', 'Aborted') : t('完成', 'Done'), duration(turn.duration_ms), duration(turn.ttft_ms)]), t('暂无轮次记录', 'No turns recorded'));

      if (activeDim === 'analytics') paintAnalyticsPane(detail);
    }
  }

  function position() {
    if (!isOpen()) return;
    const bounds = trigger.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(bounds.right - panel.offsetWidth, innerWidth - panel.offsetWidth - 8))}px`;
    panel.style.top = `${bounds.bottom + 8}px`;
    panel.style.maxHeight = `${Math.max(140, innerHeight - bounds.bottom - 16)}px`;
  }

  function open(button) {
    invoker.setAttribute('aria-expanded', 'false');
    invoker = button;
    if (!isOpen()) panel.showPopover();
    trigger.setAttribute('aria-expanded', 'true');
    invoker.setAttribute('aria-expanded', 'true');
    select(activeTab, true, true);
    position();
  }

  function close(focus = false) {
    if (isOpen()) panel.hidePopover();
    trigger.setAttribute('aria-expanded', 'false');
    invoker.setAttribute('aria-expanded', 'false');
    if (focus) invoker.focus();
  }

  function select(index, focus = false, instant = false) {
    const prev = activeTab;
    activeTab = index;
    saveUiState({ activeTab });
    glider.style.transform = `translateX(calc(${index * 100}% + ${index * 4}px))`;
    for (let i = 0; i < tabs.length; i += 1) {
      tabs[i].setAttribute('aria-selected', String(i === index));
      tabs[i].tabIndex = i === index ? 0 : -1;
      pages[i].classList.remove('slide-right', 'slide-left');
      pages[i].hidden = i !== index;
    }
    if (!instant && index !== prev) {
      void pages[index].offsetWidth;
      pages[index].classList.add(index > prev ? 'slide-right' : 'slide-left');
    }
    render();
    panel.scrollTop = 0;
    if (focus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
  query('[data-currency-toggle]').addEventListener('click', () => {
    currencyPref = resolveCurrency(readings.detail ?? {}) === 'cny' ? 'usd' : 'cny';
    saveUiState({ currencyPref });
    render();
  });
  query('.session-close').addEventListener('click', () => close(true));
  query('[data-date-from]').addEventListener('change', event => {
    customFrom = event.target.value;
    zoomRanges.usage = null;
    if (usageScope === 'custom') paintUsage(readings.detail ?? {});
  });
  query('[data-date-to]').addEventListener('change', event => {
    customTo = event.target.value;
    zoomRanges.usage = null;
    if (usageScope === 'custom') paintUsage(readings.detail ?? {});
  });

  return {
    open, close, isOpen, position,
    update(data, thread) {
      readings = data;
      if (thread !== lastThread) {
        zoomRanges = { usage: null, line: null, fit: null };
        usageChannel = 'auto';
      }
      if (!isOpen()) { lastThread = thread; return; }
      if (thread !== lastThread) panel.querySelectorAll('.session-step-scroll').forEach(el => { el.scrollTop = 0; });
      lastThread = thread;
      render();
    },
  };
}
