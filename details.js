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
        transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1); }
      .session-tab { position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        padding: 5px 8px; border-radius: 999px; white-space: nowrap; color: var(--ct-muted); font-size: 12px; font-weight: 520;
        transition: color 180ms ease-out; }
      .session-tab svg { flex-shrink: 0; opacity: .82; transition: opacity 180ms ease-out; }
      .session-tab:hover { color: inherit; }
      .session-tab[aria-selected="true"] { color: light-dark(#1d4ed8, #93c5fd); font-weight: 620; }
      .session-tab[aria-selected="true"] svg { opacity: 1; }
      .tab-badge { font-size: 11px; opacity: .85; font-weight: 540; }
      .session-page { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; }
      .session-page[hidden] { display: none; }
      @keyframes ct-slide-right { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }
      @keyframes ct-slide-left { from { opacity: 0; transform: translateX(-16px); } to { opacity: 1; transform: translateX(0); } }
      .session-page.slide-right { animation: ct-slide-right 220ms cubic-bezier(0.22, 1, 0.36, 1); }
      .session-page.slide-left { animation: ct-slide-left 220ms cubic-bezier(0.22, 1, 0.36, 1); }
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
      .session-meter i { flex-shrink: 0; width: 0%; transition: width 200ms ease-out; }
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
      .pill-switch { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 999px;
        background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .pill-switch button { margin: 0; border: 0; padding: 3px 8px; border-radius: 999px; background: transparent;
        color: var(--ct-muted); font: inherit; font-size: 10.5px; font-weight: 540; cursor: pointer;
        transition: background-color 180ms ease-out, color 180ms ease-out, box-shadow 180ms ease-out; }
      .pill-switch button:hover { color: inherit; }
      .pill-switch button[aria-pressed="true"] {
        background: light-dark(color-mix(in srgb, #2563eb 13%, #ffffff), color-mix(in srgb, #3b82f6 24%, #1d2638));
        color: light-dark(#1d4ed8, #93c5fd); font-weight: 620;
        box-shadow: inset 0 0 0 1px light-dark(color-mix(in srgb, #2563eb 28%, transparent), color-mix(in srgb, #60a5fa 32%, transparent)); }
      .pill-switch.subtle button[aria-pressed="true"] { background: var(--ct-elevated); color: inherit;
        box-shadow: light-dark(0 1px 3px rgb(0 0 0 / .12), 0 1px 2px rgb(0 0 0 / .24)); }
      .session-summary-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
      .session-summary-4 .session-stat { padding: 8px 9px; }
      .session-summary-4 .session-stat strong { margin-top: 3px; font-size: 13px; letter-spacing: -.15px; }
      .session-stat strong[data-stat="cost"] { color: var(--ct-context); }
      .session-stat strong[data-stat="cache-hit"] { color: var(--ct-speed); }
      .stat-row { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-top: 5px; }
      .stat-row strong { margin-top: 0; }
      .ov-spark { width: 54px; height: 20px; flex-shrink: 0; overflow: visible; }
      .date-range-bar { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
      .date-range-bar[hidden] { display: none; }
      .date-input { padding: 3px 7px; border-radius: 7px; border: 1px solid var(--ct-rule); background: var(--ct-fill);
        color: inherit; font: inherit; font-size: 11px; color-scheme: light dark; }
      .date-sep { color: var(--ct-muted); font-size: 11px; }
      .analytics-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
      .analytics-card { padding: 8px 10px; border-radius: 9px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .analytics-card span { display: block; color: var(--ct-muted); font-size: 10px; }
      .analytics-card strong { display: block; margin-top: 3px; font-size: 14px; font-weight: 660; }
      .analytics-sub-head { margin: 12px 0 4px; font-size: 11px; font-weight: 600; color: var(--ct-muted); }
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
      .hero-stack i { height: 100%; transition: width 220ms ease-out; }
      .hero-stack .s-in { background: light-dark(#d97706, #fb923c); }
      .hero-stack .s-ca { background: light-dark(#2563eb, #4f8ff7); }
      .hero-stack .s-out { background: light-dark(#0d9488, #2dd4bf); }
      .dot-in { background: light-dark(#d97706, #fb923c); }
      .dot-ca { background: light-dark(#2563eb, #4f8ff7); }
      .dot-out { background: light-dark(#0d9488, #2dd4bf); }
      .trend-wrap { position: relative; margin-top: 8px; }
      .trend-peak-row { display: flex; justify-content: center; margin-bottom: 2px; min-height: 18px; }
      .trend-peak { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 10px; font-weight: 600;
        background: color-mix(in srgb, var(--ct-context) 14%, var(--ct-fill)); border: 1px solid color-mix(in srgb, var(--ct-context) 34%, var(--ct-rule)); }
      .trend-svg { display: block; width: 100%; height: 124px; overflow: visible; cursor: crosshair; }
      .trend-x { display: flex; justify-content: space-between; margin-top: 4px; color: var(--ct-muted); font-size: 10px; }
      .trend-tip { position: absolute; top: 6px; left: 8px; padding: 4px 8px; border-radius: 7px; font-size: 10.5px;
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
      .session-bar-track i { display: block; height: 100%; border-radius: 999px; background: var(--ct-context); transition: width 200ms ease-out; }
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
        <button class="session-close" type="button" aria-label="${t('关闭详情', 'Close details')}">×</button>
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
            <div class="hero-kpi-lbl"><strong style="font-size:12px;color:inherit">${t('用量趋势', 'Usage Trend')}</strong><span class="session-badge" data-u-trend-tag></span></div>
            <span class="session-note" data-u-trend-meta></span>
          </div>
          <div class="trend-wrap">
            <div class="trend-peak-row"><span class="trend-peak" data-u-peak hidden></span></div>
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
            <table class="session-table calls-table"><thead><tr><th scope="col">#</th><th scope="col">${t('模型', 'Model')}</th><th scope="col">${t('速度', 'Speed')}</th><th scope="col">${t('上下文 / 思考 / 回复', 'Ctx / Think / Reply')}</th><th scope="col">${t('缓存', 'Cache')}</th><th scope="col">${t('费用', 'Cost')}</th></tr></thead><tbody data-request-rows></tbody></table>
          </div>
          <div class="session-step-scroll tall" data-s-pane-steps hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('类型', 'Type')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('记录 token', 'Tokens')}</th></tr></thead><tbody data-step-rows></tbody></table>
          </div>
          <div class="session-step-scroll tall" data-s-pane-turns hidden>
            <table class="session-table"><thead><tr><th scope="col">${t('状态', 'Status')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('首 token', 'TTFT')}</th></tr></thead><tbody data-turn-rows></tbody></table>
          </div>
          <div data-s-pane-analytics hidden>
            <div class="analytics-grid" data-s-analytics-kpis></div>
            <div class="analytics-sub-head" data-s-mix-head hidden>${t('步骤类型分布', 'Step Breakdown')}</div>
            <div class="session-bars" data-s-mix-bars></div>
            <div class="analytics-sub-head" data-s-tools-head hidden>${t('工具调用频次', 'Top Tools')}</div>
            <div class="session-tools" data-s-tools-chips></div>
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
  let readings = {};
  let activeTab = 0;
  let usageScope = 'session';
  let customFrom = '';
  let customTo = '';
  let sessionDim = 'tokens';
  let historyDim = 'models';
  let historySort = 'tokens';
  let stepsDim = null;
  let callsSort = 'latest';
  let lastThread = null;
  let invoker = trigger;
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

  function usd(value) {
    if (!Number.isFinite(value)) return '—';
    if (value === 0) return '$0.00';
    if (value < 1) return `$${value.toFixed(3)}`;
    return `$${value.toFixed(2)}`;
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
      const parts = String(meta.cwd).split('/').filter(Boolean);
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
    let tokens = 0, sessions = 0, input = 0, cached = 0, output = 0, cost = 0, cov = 0, hasCost = false;
    const modelsMap = new Map();
    const projectsMap = new Map();
    const mergeEntries = (dest, list, keyFn) => {
      for (const item of list ?? []) {
        const key = keyFn(item);
        if (!key) continue;
        const prev = dest.get(key) ?? { ...item, sessions: 0, tokens: 0, cost: null };
        prev.sessions += item.sessions ?? 0;
        prev.tokens += item.tokens ?? 0;
        if (Number.isFinite(item.cost)) prev.cost = +((prev.cost ?? 0) + item.cost).toFixed(4);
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
      breakdown: cov > 0 ? { input, cached, output, cost: hasCost ? +cost.toFixed(4) : null, coverage: tokens > 0 ? Math.min(1, cov / tokens) : 0 } : null,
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

  function paintTrendSvg(pts, kindLabel, tagText, peak, countUnit) {
    const section = query('[data-usage-trend-section]');
    section.hidden = !pts || pts.length < 2;
    if (section.hidden) return;
    text('[data-u-trend-tag]', tagText);
    const svg = query('[data-u-svg]');
    const tip = query('[data-u-tip]');
    tip.hidden = true;
    text('[data-u-trend-meta]', t(`${kindLabel} (${pts.length} 点) · 悬停查看详情`, `${kindLabel} (${pts.length} pts) · Hover for details`));
    const peakEl = query('[data-u-peak]');
    peakEl.hidden = !peak;
    if (peak) peakEl.textContent = t(`峰值 ${peak.label} · ${compact(peak.tokens)}`, `Peak ${peak.label} · ${compact(peak.tokens)}`);

    const W = 480;
    const H = 124;
    const topPad = 10;
    const baseY = H - 8;
    const maxVal = Math.max(1, ...pts.map(p => p.tokens ?? 0));
    const coords = pts.map((p, idx) => ({
      x: pts.length === 1 ? W / 2 : +((idx * (W - 12)) / (pts.length - 1) + 6).toFixed(1),
      y: +(baseY - ((p.tokens ?? 0) / maxVal) * (baseY - topPad)).toFixed(1),
      ...p,
    }));

    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: 'ct-trend-grad', x1: '0', y1: '0', x2: '0', y2: '1' });
    grad.append(
      svgEl('stop', { offset: '0%', 'stop-color': 'light-dark(#2563eb, #4f8ff7)', 'stop-opacity': '0.34' }),
      svgEl('stop', { offset: '100%', 'stop-color': 'light-dark(#2563eb, #4f8ff7)', 'stop-opacity': '0.02' }),
    );
    defs.append(grad);

    const children = [defs];
    for (const frac of [0.25, 0.5, 0.75]) {
      const gy = (topPad + (baseY - topPad) * frac).toFixed(1);
      children.push(svgEl('line', {
        x1: 0, y1: gy, x2: W, y2: gy, stroke: 'var(--ct-rule)', 'stroke-width': 1, 'stroke-dasharray': '3 3',
      }));
    }

    let dLine = `M ${coords[0].x},${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i += 1) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];
      const cp1x = +(p1.x + (p2.x - p0.x) / 6).toFixed(1);
      const cp1y = +Math.min(baseY, Math.max(topPad, p1.y + (p2.y - p0.y) / 6)).toFixed(1);
      const cp2x = +(p2.x - (p3.x - p1.x) / 6).toFixed(1);
      const cp2y = +Math.min(baseY, Math.max(topPad, p2.y - (p3.y - p1.y) / 6)).toFixed(1);
      dLine += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
    }
    const dArea = `${dLine} L ${coords[coords.length - 1].x},${baseY} L ${coords[0].x},${baseY} Z`;
    children.push(svgEl('path', { d: dArea, fill: 'url(#ct-trend-grad)' }));
    children.push(svgEl('path', { d: dLine, fill: 'none', stroke: 'light-dark(#2563eb, #4f8ff7)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));

    const cross = svgEl('line', { x1: 0, y1: topPad, x2: 0, y2: baseY, stroke: 'var(--ct-muted)', 'stroke-width': 1, 'stroke-dasharray': '2 2' });
    const dot = svgEl('circle', { r: 4, fill: 'light-dark(#2563eb, #4f8ff7)', stroke: 'var(--ct-card)', 'stroke-width': 1.5 });
    cross.style.display = 'none';
    dot.style.display = 'none';
    const hit = svgEl('rect', { x: 0, y: 0, width: W, height: H, fill: 'transparent' });
    hit.addEventListener('pointermove', ev => {
      const rect = svg.getBoundingClientRect();
      const rel = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
      const idx = Math.round(rel * (coords.length - 1));
      const pt = coords[idx];
      cross.setAttribute('x1', pt.x);
      cross.setAttribute('x2', pt.x);
      dot.setAttribute('cx', pt.x);
      dot.setAttribute('cy', pt.y);
      cross.style.display = '';
      dot.style.display = '';
      tip.textContent = countUnit === 'calls'
        ? `${pt.label} · ${compact(pt.tokens)}${pt.model ? ` (${pt.model})` : ''}`
        : `${pt.label} · ${compact(pt.tokens)} (${t(`${number(pt.sessions)} 会话`, `${number(pt.sessions)}s`)})`;
      tip.hidden = false;
      const pctX = (pt.x / W) * 100;
      tip.style.left = pctX > 60 ? 'auto' : `${Math.max(2, pctX - 6)}%`;
      tip.style.right = pctX > 60 ? `${Math.max(2, 100 - pctX - 6)}%` : 'auto';
    });
    hit.addEventListener('pointerleave', () => {
      cross.style.display = 'none';
      dot.style.display = 'none';
      tip.hidden = true;
    });
    children.push(cross, dot, hit);
    svg.replaceChildren(...children);

    const axis = query('[data-u-axis]');
    const tickCount = Math.min(5, pts.length);
    const ticks = [];
    for (let i = 0; i < tickCount; i += 1) {
      const idx = tickCount === 1 ? 0 : Math.round((i * (pts.length - 1)) / (tickCount - 1));
      const span = document.createElement('span');
      span.textContent = pts[idx].label;
      ticks.push(span);
    }
    axis.replaceChildren(...ticks);
  }

  function paintBarRows(items, totalTokens, showSessions = false) {
    const sorted = [...(items ?? [])].sort((a, b) => (
      historySort === 'cost'
        ? (b.cost ?? 0) - (a.cost ?? 0)
        : historySort === 'sessions'
          ? (b.sessions ?? 0) - (a.sessions ?? 0)
          : (b.tokens ?? 0) - (a.tokens ?? 0)
    ));
    const denom = Math.max(1, sorted.reduce((acc, x) => acc + (x.tokens ?? 0), 0), totalTokens ?? 0);
    const maxVal = Math.max(1, ...sorted.map(x => (
      historySort === 'cost' ? (x.cost ?? 0) : historySort === 'sessions' ? (x.sessions ?? 0) : (x.tokens ?? 0)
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
      const costStr = Number.isFinite(item.cost) ? ` · ${usd(item.cost)}` : '';
      const metaText = showSessions
        ? `${compact(item.tokens)}${costStr}${item.model ? ` · ${item.model}` : ''}`
        : `${compact(item.tokens)}${costStr} · ${t(`${number(item.sessions)} 次`, `${number(item.sessions)}s`)}`;
      val.append(pctEl, document.createTextNode(metaText));
      head.append(name, val);
      const track = document.createElement('div');
      track.className = 'session-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      const curVal = historySort === 'cost' ? (item.cost ?? 0) : historySort === 'sessions' ? (item.sessions ?? 0) : (item.tokens ?? 0);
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

  function paintUsage(detail) {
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
    query('[data-usage-ranges]').replaceChildren(...ranges.map(([key, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.setAttribute('aria-pressed', String(usageScope === key));
      btn.addEventListener('click', () => {
        if (usageScope === key) return;
        usageScope = key;
        paintUsage(readings.detail ?? {});
      });
      return btn;
    }));

    const tokPane = query('[data-u-pane-tokens]');
    const modPane = query('[data-u-pane-models]');
    const subPane = query('[data-u-pane-subagents]');
    const toolPane = query('[data-tool-chips]');
    const barsPane = query('[data-u-bars]');

    const dateBar = query('[data-date-bar]');
    if (usageScope === 'session') {
      dateBar.hidden = true;
      const totals = detail.totals;
      const hasTotals = Boolean(totals && Number.isFinite(totals.input));
      const hasHero = hasTotals || Boolean(history);
      query('[data-usage-hero]').hidden = !hasHero;
      text('[data-usage-span]', t('当前聊天', 'Current Chat'));
      if (hasTotals) {
        text('[data-u-total]', compact((totals.input ?? 0) + (totals.output ?? 0)));
        text('[data-u-count]', detail.request_count ? t(`${number(detail.request_count)} 次请求`, `${number(detail.request_count)} calls`) : '');
        if (Number.isFinite(detail.cost)) {
          text('[data-u-mid-lbl]', t('估算费用', 'Est. Cost'));
          text('[data-u-mid]', usd(detail.cost));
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
        tokens: (r.input ?? 0) + (r.output ?? 0),
        model: r.model || '',
        sessions: 1,
      }));
      const reqPeak = reqPts.reduce((best, p) => (!best || p.tokens > best.tokens ? p : best), null);
      paintTrendSvg(reqPts, t('每次请求', 'Calls'), t('本会话', 'Session'), reqPeak && reqPeak.tokens > 0 ? reqPeak : null, 'calls');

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
      query('[data-u-dims]').replaceChildren(...dims.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(sessionDim === k));
        btn.addEventListener('click', () => {
          if (sessionDim === k) return;
          sessionDim = k;
          paintUsage(readings.detail ?? {});
        });
        return btn;
      }));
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
        return [name, number(s.requests), inCell, outCell, usd(s.cost)];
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
    let active;
    if (usageScope === 'custom') {
      const daily = Array.isArray(history.daily) ? history.daily : [];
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
      active = history[usageScope] ?? history.d30 ?? history.all ?? { sessions: 0, tokens: 0 };
    }
    const rangeLabel = (ranges.find(([k]) => k === usageScope) ?? ranges[1])[1];
    text('[data-usage-span]', formatSpan(active.start_ts, active.end_ts));
    text('[data-u-total]', compact(active.tokens));
    text('[data-u-count]', t(`${number(active.sessions)} 会话`, `${number(active.sessions)} sessions`));
    if (Number.isFinite(active.breakdown?.cost)) {
      text('[data-u-mid-lbl]', t('估算费用', 'Est. Cost'));
      text('[data-u-mid]', usd(active.breakdown.cost));
      text('[data-u-mid-sub]', active.sessions > 0 ? t(`均值 ${compact(Math.round((active.tokens ?? 0) / active.sessions))}`, `Avg ${compact(Math.round((active.tokens ?? 0) / active.sessions))}`) : '');
    } else {
      text('[data-u-mid-lbl]', t('单会话均值', 'Avg / Session'));
      text('[data-u-mid]', active.sessions > 0 ? compact(Math.round((active.tokens ?? 0) / active.sessions)) : '—');
      text('[data-u-mid-sub]', '');
    }
    paintUsageHeroSplit(active.breakdown, active.breakdown?.coverage);

    const kindLabel = active.trend_kind === 'hourly' ? t('小时', 'Hourly') : active.trend_kind === 'weekly' ? t('按周', 'Weekly') : t('按天', 'Daily');
    paintTrendSvg(active.trend ?? [], kindLabel, rangeLabel, active.peak, 'sessions');

    tokPane.hidden = true;
    modPane.hidden = true;
    subPane.hidden = true;
    toolPane.hidden = true;

    const models = active.top_models ?? (usageScope === 'd30' ? history.top_models : []) ?? [];
    const projects = active.top_projects ?? (usageScope === 'd30' ? history.top_projects : []) ?? [];
    const sessionsList = active.top_sessions ?? [];
    const dims = [
      ['models', t(`模型 (${models.length})`, `Models (${models.length})`), models, false],
      ['projects', t(`工作区 (${projects.length})`, `Workspaces (${projects.length})`), projects, false],
      ['sessions', t(`会话 (${sessionsList.length})`, `Sessions (${sessionsList.length})`), sessionsList, true],
    ];
    barsPane.hidden = models.length === 0 && projects.length === 0 && sessionsList.length === 0;
    query('[data-u-seg-head]').hidden = barsPane.hidden;
    if (!barsPane.hidden) {
      query('[data-u-dims]').replaceChildren(...dims.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(historyDim === k));
        btn.addEventListener('click', () => {
          if (historyDim === k) return;
          historyDim = k;
          paintUsage(readings.detail ?? {});
        });
        return btn;
      }));
      const hasCostSort = (dims.find(([k]) => k === historyDim)?.[2] ?? []).some(x => Number.isFinite(x.cost));
      const sortOpts = historyDim === 'sessions'
        ? []
        : hasCostSort
          ? [['tokens', 'Tokens'], ['cost', t('费用', 'Cost')], ['sessions', t('会话数', 'Sessions')]]
          : [['tokens', 'Tokens'], ['sessions', t('会话数', 'Sessions')]];
      if (!sortOpts.some(([k]) => k === historySort)) historySort = 'tokens';
      query('[data-u-sorts]').hidden = sortOpts.length === 0;
      query('[data-u-sorts]').replaceChildren(...sortOpts.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(historySort === k));
        btn.addEventListener('click', () => {
          if (historySort === k) return;
          historySort = k;
          paintUsage(readings.detail ?? {});
        });
        return btn;
      }));
      const chosen = dims.find(([k]) => k === historyDim) ?? dims[0];
      paintBarRows(chosen[2], active.tokens, chosen[3]);
    }
  }

  function render() {
    const detail = readings.detail ?? {};
    paintMeta(detail.meta);
    const totalTabCount = detail.request_count || detail.step_count || 0;
    text('[data-tab-steps-count]', totalTabCount ? `(${number(totalTabCount)})` : '');
    if (activeTab === 0) {
      text('[data-stat="speed"]', speed(readings.speed));
      paintSparkline(readings.speed_history);
      text('[data-stat="ttft"]', Number.isFinite(readings.ttft_ms) ? `${(readings.ttft_ms / 1000).toFixed(1)} s` : '—');
      text('[data-stat="average"]', speed(detail.avg_speed));
      const hasTotals = Boolean(detail.totals || detail.latest);
      text('[data-stat="cost"]', Number.isFinite(detail.cost) ? usd(detail.cost) : (hasTotals ? '$0.00' : '—'));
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
      query('[data-s-dims]').replaceChildren(...dims.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(activeDim === k));
        btn.addEventListener('click', () => {
          if (activeDim === k && stepsDim !== null) return;
          stepsDim = k;
          render();
        });
        return btn;
      }));

      query('[data-s-pane-calls]').hidden = activeDim !== 'calls';
      query('[data-s-pane-steps]').hidden = activeDim !== 'steps';
      query('[data-s-pane-turns]').hidden = activeDim !== 'turns';
      query('[data-s-pane-analytics]').hidden = activeDim !== 'analytics';

      const sortsPane = query('[data-s-sorts]');
      const showCallSorts = activeDim === 'calls' && reqs.length > 1;
      sortsPane.hidden = !showCallSorts;
      if (showCallSorts) {
        const sortOpts = [['latest', t('最新', 'Latest')], ['cost', t('费用', 'Cost')], ['slow', t('最慢', 'Slow')]];
        sortsPane.replaceChildren(...sortOpts.map(([k, lbl]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = lbl;
          btn.setAttribute('aria-pressed', String(callsSort === k));
          btn.addEventListener('click', () => {
            if (callsSort === k) return;
            callsSort = k;
            render();
          });
          return btn;
        }));
      }

      if (activeDim === 'calls') {
        text('[data-s-count]', totalCalls ? t(`近 ${reqs.length} / ${number(totalCalls)} 次`, `${reqs.length} of ${number(totalCalls)}`) : '');
      } else if (activeDim === 'steps') {
        text('[data-s-count]', detail.step_count ? t(`共 ${number(detail.step_count)} 条`, `${number(detail.step_count)} steps`) : '');
      } else if (activeDim === 'turns') {
        text('[data-s-count]', detail.turn_count ? t(`共 ${number(detail.turn_count)} 轮`, `${number(detail.turn_count)} turns`) : '');
      } else {
        text('[data-s-count]', totalCalls || totalSteps ? t(`${number(totalCalls)} 调用 · ${number(totalSteps)} 步`, `${number(totalCalls)} calls · ${number(totalSteps)} steps`) : '');
      }

      const sortedReqs = callsSort === 'cost'
        ? [...reqs].sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1))
        : callsSort === 'slow'
          ? [...reqs].sort((a, b) => {
            const diff = (a.speed ?? Infinity) - (b.speed ?? Infinity);
            return diff !== 0 ? diff : (b.duration_ms ?? -1) - (a.duration_ms ?? -1);
          })
          : reqs;

      const reqTbody = query('[data-request-rows]');
      if (!sortedReqs.length) {
        fillRows('[data-request-rows]', [], t('暂无模型调用记录', 'No model calls recorded'), 6);
      } else {
        reqTbody.replaceChildren(...sortedReqs.map((req, idx) => {
          const tr = document.createElement('tr');
          const cSeq = document.createElement('td');
          cSeq.className = 'col-seq';
          cSeq.textContent = `#${req.seq ?? (totalCalls - idx)}`;
          if (req.ts) cSeq.title = formatTime(req.ts);

          const cModel = document.createElement('td');
          cModel.textContent = req.model || t('未知模型', 'Unknown');

          const cSpd = document.createElement('td');
          cSpd.className = 'col-spd';
          cSpd.textContent = Number.isFinite(req.speed)
            ? `${req.speed.toFixed(1)} tok/s`
            : (Number.isFinite(req.duration_ms) ? duration(req.duration_ms) : formatTime(req.ts) || '—');

          const cTok = document.createElement('td');
          const thinkStr = Number.isFinite(req.reasoning) && req.reasoning > 0 ? compact(req.reasoning) : '0';
          cTok.textContent = `${compact(req.input)} / ${thinkStr} / ${compact(req.output)}`;

          const cCache = document.createElement('td');
          cCache.className = 'col-cache';
          const hit = req.input > 0 && Number.isFinite(req.cached) ? ((100 * req.cached) / req.input).toFixed(1) : null;
          cCache.textContent = hit !== null ? `${hit}%` : '—';

          const cCost = document.createElement('td');
          cCost.className = 'col-cost';
          cCost.textContent = usd(req.cost);

          tr.append(cSeq, cModel, cSpd, cTok, cCache, cCost);
          return tr;
        }));
      }
      fillRows('[data-step-rows]', steps.map(step => [stepTitle(step), duration(step.duration_ms), number(step.tokens)]), t('暂无步骤记录', 'No steps recorded'));
      fillRows('[data-turn-rows]', turns.map(turn => [turn.status === 'aborted' ? t('中止', 'Aborted') : t('完成', 'Done'), duration(turn.duration_ms), duration(turn.ttft_ms)]), t('暂无轮次记录', 'No turns recorded'));

      if (activeDim === 'analytics') {
        const speeds = [...reqs.map(r => r.speed), ...(readings.speed_history ?? [])].filter(Number.isFinite);
        const fastest = speeds.length ? Math.max(...speeds) : null;
        const ttfts = turns.map(turn => turn.ttft_ms).filter(Number.isFinite).sort((a, b) => a - b);
        const medianTtft = ttfts.length
          ? (ttfts.length % 2 ? ttfts[(ttfts.length - 1) >> 1] : (ttfts[ttfts.length / 2 - 1] + ttfts[ttfts.length / 2]) / 2)
          : readings.ttft_ms;
        const spans = reqs.map(r => r.duration_ms).filter(Number.isFinite);
        const fallbackSpans = spans.length ? spans : turns.map(turn => turn.duration_ms).filter(Number.isFinite);
        const avgSpan = fallbackSpans.length ? fallbackSpans.reduce((a, b) => a + b, 0) / fallbackSpans.length : null;
        const cards = [
          [t('平均速度', 'Avg Speed'), speed(detail.avg_speed)],
          [t('最快峰值', 'Fastest'), speed(fastest)],
          [t('中位首字延迟', 'Median TTFT'), duration(medianTtft)],
          [t('单次平均耗时', 'Avg Call Span'), duration(avgSpan)],
        ];
        query('[data-s-analytics-kpis]').replaceChildren(...cards.map(([lbl, val]) => {
          const card = document.createElement('div');
          card.className = 'analytics-card';
          const sp = document.createElement('span');
          sp.textContent = lbl;
          const st = document.createElement('strong');
          st.textContent = val;
          card.append(sp, st);
          return card;
        }));
        const kindsObj = detail.step_kinds && Object.keys(detail.step_kinds).length
          ? detail.step_kinds
          : steps.reduce((acc, s) => { acc[s.kind] = (acc[s.kind] || 0) + 1; return acc; }, {});
        const kindEntries = Object.entries(kindsObj).sort((a, b) => b[1] - a[1]);
        const kindTotal = Math.max(1, kindEntries.reduce((acc, [, c]) => acc + c, 0));
        const kindMax = Math.max(1, ...kindEntries.map(([, c]) => c));
        query('[data-s-mix-head]').hidden = kindEntries.length === 0;
        query('[data-s-mix-bars]').hidden = kindEntries.length === 0;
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
        query('[data-s-tools-head]').hidden = toolEntries.length === 0;
        query('[data-s-tools-chips]').hidden = toolEntries.length === 0;
        fillToolChips(query('[data-s-tools-chips]'), toolEntries);
      }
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
    select(invoker === trigger ? activeTab : 0, true);
    position();
  }

  function close(focus = false) {
    if (isOpen()) panel.hidePopover();
    trigger.setAttribute('aria-expanded', 'false');
    invoker.setAttribute('aria-expanded', 'false');
    if (focus) invoker.focus();
  }

  function select(index, focus = false) {
    const prev = activeTab;
    activeTab = index;
    glider.style.transform = `translateX(calc(${index * 100}% + ${index * 4}px))`;
    for (let i = 0; i < tabs.length; i += 1) {
      tabs[i].setAttribute('aria-selected', String(i === index));
      tabs[i].tabIndex = i === index ? 0 : -1;
      pages[i].classList.remove('slide-right', 'slide-left');
      pages[i].hidden = i !== index;
    }
    if (index !== prev) {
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
  query('.session-close').addEventListener('click', () => close(true));
  query('[data-date-from]').addEventListener('change', event => {
    customFrom = event.target.value;
    if (usageScope === 'custom') paintUsage(readings.detail ?? {});
  });
  query('[data-date-to]').addEventListener('change', event => {
    customTo = event.target.value;
    if (usageScope === 'custom') paintUsage(readings.detail ?? {});
  });

  return {
    open, close, isOpen, position,
    update(data, thread) {
      readings = data;
      if (!isOpen()) { lastThread = thread; return; }
      if (thread !== lastThread) panel.querySelectorAll('.session-step-scroll').forEach(el => { el.scrollTop = 0; });
      lastThread = thread;
      render();
    },
  };
}
