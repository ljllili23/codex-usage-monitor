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
        box-shadow: 0 16px 40px rgb(0 0 0 / .28); font-variant-numeric: tabular-nums; -webkit-app-region: no-drag; }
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
      .session-tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px;
        margin: 0 14px; padding: 3px; border-radius: 10px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .session-tab { position: relative; padding: 5px 8px; border-radius: 7px; white-space: nowrap;
        color: var(--ct-muted); font-size: 12px; font-weight: 500; text-align: center;
        transition: background-color 120ms ease-out, color 120ms ease-out; }
      .session-tab:hover { color: inherit; background: var(--ct-hover); }
      .session-tab[aria-selected="true"] { color: inherit; font-weight: 620; background: var(--ct-elevated);
        box-shadow: 0 1px 3px rgb(0 0 0 / .14); }
      .session-page { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; }
      .session-page[hidden] { display: none; }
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
      .pill-switch { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border-radius: 8px;
        background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .pill-switch button { margin: 0; border: 0; padding: 3px 7px; border-radius: 6px; background: transparent;
        color: var(--ct-muted); font: inherit; font-size: 10.5px; font-weight: 540; cursor: pointer;
        transition: background-color 120ms ease-out, color 120ms ease-out; }
      .pill-switch button:hover { color: inherit; background: var(--ct-hover); }
      .pill-switch button[aria-pressed="true"] { background: var(--ct-context); color: #fff; font-weight: 620; }
      .pill-switch.subtle button[aria-pressed="true"] { background: var(--ct-elevated); color: inherit;
        box-shadow: 0 1px 2px rgb(0 0 0 / .22); }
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
      .hero-stack .s-in { background: #fb923c; }
      .hero-stack .s-ca { background: #4f8ff7; }
      .hero-stack .s-out { background: #2dd4bf; }
      .dot-in { background: #fb923c; }
      .dot-ca { background: #4f8ff7; }
      .dot-out { background: #2dd4bf; }
      .trend-wrap { position: relative; margin-top: 8px; }
      .trend-peak-row { display: flex; justify-content: center; margin-bottom: 2px; min-height: 18px; }
      .trend-peak { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 10px; font-weight: 600;
        background: color-mix(in srgb, var(--ct-context) 14%, var(--ct-fill)); border: 1px solid color-mix(in srgb, var(--ct-context) 34%, var(--ct-rule)); }
      .trend-svg { display: block; width: 100%; height: 124px; overflow: visible; cursor: crosshair; }
      .trend-x { display: flex; justify-content: space-between; margin-top: 4px; color: var(--ct-muted); font-size: 10px; }
      .trend-tip { position: absolute; top: 6px; left: 8px; padding: 4px 8px; border-radius: 7px; font-size: 10.5px;
        background: var(--ct-card); border: 1px solid var(--ct-rule); box-shadow: 0 6px 18px rgb(0 0 0 / .32); pointer-events: none; white-space: nowrap; z-index: 2; }
      .seg-pct { color: #34d399; font-weight: 600; margin-right: 6px; }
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
        <button class="session-tab" id="ct-tab-overview" type="button" role="tab" aria-controls="ct-page-overview" aria-selected="true">${t('概览', 'Overview')}</button>
        <button class="session-tab" id="ct-tab-usage" type="button" role="tab" aria-controls="ct-page-usage" aria-selected="false" tabindex="-1">${t('用量', 'Usage')}</button>
        <button class="session-tab" id="ct-tab-steps" type="button" role="tab" aria-controls="ct-page-steps" aria-selected="false" tabindex="-1">${t('步骤', 'Steps')}</button>
        <button class="session-tab" id="ct-tab-history" type="button" role="tab" aria-controls="ct-page-history" aria-selected="false" tabindex="-1">${t('历史', 'History')}</button>
      </div>
      <div class="session-page" id="ct-page-overview" role="tabpanel" aria-labelledby="ct-tab-overview">
        <div class="session-summary">
          <div class="session-stat"><span>${t('最近生成', 'Latest speed')}</span><strong data-stat="speed">—</strong></div>
          <div class="session-stat"><span>${t('首 token 延迟', 'Time to first token')}</span><strong data-stat="ttft">—</strong></div>
          <div class="session-stat"><span>${t('平均生成速度', 'Average speed')}</span><strong data-stat="average">—</strong></div>
        </div>
        <div class="session-summary session-summary-sub">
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
        <section class="session-section" data-sess-hero hidden>
          <div class="hero-kpis">
            <div><div class="hero-kpi-lbl">${t('会话总 Token', 'Total Tokens')}</div><div class="hero-kpi-val"><span data-sh-total>—</span><small data-sh-calls></small></div></div>
            <div><div class="hero-kpi-lbl">${t('推理 Token', 'Reasoning')}</div><div class="hero-kpi-val"><span data-sh-reason>—</span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中率', 'Cache Hit Rate')}</div><div class="hero-kpi-val accent"><span data-sh-hit>—</span><small data-sh-hit-sub></small></div></div>
          </div>
          <div class="hero-split" data-sh-split>
            <div><div class="hero-kpi-lbl"><i class="dot-in" aria-hidden="true"></i>${t('新增输入', 'New Input')}</div><div class="hero-split-val"><b data-sh-in>—</b><span data-sh-in-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中', 'Cache Read')}</div><div class="hero-split-val"><b data-sh-ca>—</b><span data-sh-ca-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-out" aria-hidden="true"></i>${t('模型输出', 'Output')}</div><div class="hero-split-val"><b data-sh-out>—</b><span data-sh-out-pct></span></div></div>
          </div>
          <div class="hero-stack" data-sh-stack aria-hidden="true"><i class="s-in"></i><i class="s-ca"></i><i class="s-out"></i></div>
        </section>
        <section class="session-section">
          <h3>${t('Token 用量', 'Token Usage')}</h3>
          <table class="session-table"><thead><tr><th scope="col">${t('类别', 'Category')}</th><th scope="col">${t('最新请求', 'Latest')}</th><th scope="col">${t('会话累计', 'Session')}</th></tr></thead>
            <tbody data-usage-rows></tbody></table>
        </section>
        <section class="session-section" data-model-section hidden>
          <div class="session-section-head"><h3>${t('按模型统计', 'By Model')}</h3><span class="session-note" data-model-count></span></div>
          <table class="session-table"><thead><tr><th scope="col">${t('模型', 'Model')}</th><th scope="col">${t('请求', 'Calls')}</th><th scope="col">${t('输入', 'Input')}</th><th scope="col">${t('输出', 'Output')}</th></tr></thead>
            <tbody data-model-rows></tbody></table>
        </section>
        <section class="session-section" data-subagent-section hidden>
          <div class="session-section-head"><h3>${t('子代理', 'Subagents')}</h3><span class="session-note" data-subagent-summary></span></div>
          <table class="session-table"><thead><tr><th scope="col">${t('任务 / 角色', 'Task')}</th><th scope="col">${t('状态', 'Status')}</th><th scope="col">${t('Token', 'Tokens')}</th></tr></thead>
            <tbody data-subagent-rows></tbody></table>
        </section>
        <section class="session-section" data-tool-section hidden>
          <div class="session-section-head"><h3>${t('高频工具', 'Top Tools')}</h3><span class="session-note" data-tool-total></span></div>
          <div class="session-tools" data-tool-chips></div>
        </section>
      </div>
      <div class="session-page" id="ct-page-steps" role="tabpanel" aria-labelledby="ct-tab-steps" hidden>
        <section class="session-section">
          <div class="session-section-head"><h3>${t('最近轮次', 'Recent Turns')}</h3><span class="session-note" data-turn-count></span></div>
          <table class="session-table"><thead><tr><th scope="col">${t('状态', 'Status')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('首 token', 'TTFT')}</th></tr></thead><tbody data-turn-rows></tbody></table>
        </section>
        <section class="session-section" data-request-section hidden>
          <div class="session-section-head"><h3>${t('最近模型调用', 'Recent Model Calls')}</h3><span class="session-note" data-request-count></span></div>
          <div class="session-step-scroll"><table class="session-table"><thead><tr><th scope="col">${t('模型', 'Model')}</th><th scope="col">${t('输入 (缓存)', 'Input (Cached)')}</th><th scope="col">${t('输出', 'Output')}</th></tr></thead><tbody data-request-rows></tbody></table></div>
        </section>
        <section class="session-section">
          <div class="session-section-head"><h3>${t('最近步骤', 'Recent Steps')}</h3><span class="session-note" data-step-count></span></div>
          <div class="session-step-scroll"><table class="session-table"><thead><tr><th scope="col">${t('类型', 'Type')}</th><th scope="col">${t('耗时', 'Duration')}</th><th scope="col">${t('记录 token', 'Tokens')}</th></tr></thead><tbody data-step-rows></tbody></table></div>
        </section>
      </div>
      <div class="session-page" id="ct-page-history" role="tabpanel" aria-labelledby="ct-tab-history" hidden>
        <section class="session-section" data-history-hero hidden>
          <div class="hero-head">
            <span class="hero-span" data-history-span>—</span>
            <div class="pill-switch" role="group" aria-label="${t('日期范围', 'Date range')}" data-history-ranges></div>
          </div>
          <div class="hero-kpis">
            <div><div class="hero-kpi-lbl">${t('总 Token', 'Total Tokens')}</div><div class="hero-kpi-val"><span data-h-total>—</span><small data-h-sessions></small></div></div>
            <div><div class="hero-kpi-lbl">${t('单会话均值', 'Avg / Session')}</div><div class="hero-kpi-val"><span data-h-avg>—</span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中率', 'Cache Hit Rate')}</div><div class="hero-kpi-val accent"><span data-h-hit>—</span><small data-h-hit-sub></small></div></div>
          </div>
          <div class="hero-split" data-h-split hidden>
            <div><div class="hero-kpi-lbl"><i class="dot-in" aria-hidden="true"></i>${t('新增输入', 'New Input')}</div><div class="hero-split-val"><b data-h-in>—</b><span data-h-in-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-ca" aria-hidden="true"></i>${t('缓存命中', 'Cache Read')}</div><div class="hero-split-val"><b data-h-ca>—</b><span data-h-ca-pct></span></div></div>
            <div><div class="hero-kpi-lbl"><i class="dot-out" aria-hidden="true"></i>${t('模型输出', 'Output')}</div><div class="hero-split-val"><b data-h-out>—</b><span data-h-out-pct></span></div></div>
          </div>
          <div class="hero-stack" data-h-stack hidden aria-hidden="true"><i class="s-in"></i><i class="s-ca"></i><i class="s-out"></i></div>
        </section>
        <section class="session-section" data-history-trend-section hidden>
          <div class="session-section-head">
            <div class="hero-kpi-lbl"><strong style="font-size:12px;color:inherit">${t('用量趋势', 'Usage Trend')}</strong><span class="session-badge" data-h-trend-tag>30d</span></div>
            <span class="session-note" data-h-trend-meta></span>
          </div>
          <div class="trend-wrap">
            <div class="trend-peak-row"><span class="trend-peak" data-h-peak hidden></span></div>
            <svg class="trend-svg" viewBox="0 0 480 124" preserveAspectRatio="none" data-h-svg></svg>
            <div class="trend-x" data-h-axis></div>
            <div class="trend-tip" data-h-tip hidden></div>
          </div>
        </section>
        <section class="session-section" data-history-list-section hidden>
          <div class="hero-head">
            <div class="pill-switch subtle" role="group" aria-label="${t('维度', 'Dimension')}" data-h-dims></div>
            <div class="pill-switch subtle" role="group" aria-label="${t('排序', 'Sort')}" data-h-sorts></div>
          </div>
          <div class="session-bars" data-h-list></div>
        </section>
        <p class="session-note" data-history-empty hidden>${t('暂无历史会话汇总数据', 'No cross-session history recorded yet')}</p>
      </div>
    </section>`;
  shadow.append(template.content);

  const panel = shadow.querySelector('.session-detail');
  const tabs = Array.from(panel.querySelectorAll('.session-tab'));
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
  let historyRange = 'd30';
  let historyDim = 'models';
  let historySort = 'tokens';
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

  function paintTrendSvg(bucket) {
    const pts = bucket?.trend ?? [];
    const section = query('[data-history-trend-section]');
    section.hidden = pts.length === 0;
    if (!pts.length) return;
    const svg = query('[data-h-svg]');
    const tip = query('[data-h-tip]');
    tip.hidden = true;
    const kindLabel = bucket.trend_kind === 'hourly' ? t('小时', 'Hourly') : bucket.trend_kind === 'weekly' ? t('按周', 'Weekly') : t('按天', 'Daily');
    text('[data-h-trend-meta]', t(`${kindLabel} (${pts.length} 点) · 悬停查看详情`, `${kindLabel} (${pts.length} pts) · Hover for details`));
    const peak = bucket.peak;
    const peakEl = query('[data-h-peak]');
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
      svgEl('stop', { offset: '0%', 'stop-color': '#4f8ff7', 'stop-opacity': '0.38' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#4f8ff7', 'stop-opacity': '0.02' }),
    );
    defs.append(grad);

    const children = [defs];
    for (const frac of [0.25, 0.5, 0.75]) {
      const gy = (topPad + (baseY - topPad) * frac).toFixed(1);
      children.push(svgEl('line', {
        x1: 0, y1: gy, x2: W, y2: gy, stroke: 'var(--ct-rule)', 'stroke-width': 1, 'stroke-dasharray': '3 3',
      }));
    }

    let dLine = '';
    if (coords.length === 1) {
      dLine = `M 6,${coords[0].y} L ${W - 6},${coords[0].y}`;
    } else {
      dLine = `M ${coords[0].x},${coords[0].y}`;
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
    }
    const dArea = `${dLine} L ${coords[coords.length - 1].x},${baseY} L ${coords[0].x},${baseY} Z`;
    children.push(svgEl('path', { d: dArea, fill: 'url(#ct-trend-grad)' }));
    children.push(svgEl('path', { d: dLine, fill: 'none', stroke: '#4f8ff7', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));

    const cross = svgEl('line', { x1: 0, y1: topPad, x2: 0, y2: baseY, stroke: 'var(--ct-muted)', 'stroke-width': 1, 'stroke-dasharray': '2 2' });
    const dot = svgEl('circle', { r: 4, fill: '#4f8ff7', stroke: '#fff', 'stroke-width': 1.5 });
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
      tip.textContent = `${pt.label} · ${compact(pt.tokens)} (${t(`${number(pt.sessions)} 会话`, `${number(pt.sessions)}s`)})`;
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

    const axis = query('[data-h-axis]');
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

  function paintHistoryBars(items, totalTokens, showSessions = false) {
    const sorted = [...(items ?? [])].sort((a, b) => (
      historySort === 'sessions' ? (b.sessions ?? 0) - (a.sessions ?? 0) : (b.tokens ?? 0) - (a.tokens ?? 0)
    ));
    const denom = Math.max(1, sorted.reduce((acc, x) => acc + (x.tokens ?? 0), 0), totalTokens ?? 0);
    const maxVal = Math.max(1, ...sorted.map(x => historySort === 'sessions' ? (x.sessions ?? 0) : (x.tokens ?? 0)));
    query('[data-h-list]').replaceChildren(...sorted.map(item => {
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
      const metaText = showSessions
        ? `${compact(item.tokens)}${item.model ? ` · ${item.model}` : ''}`
        : `${compact(item.tokens)} · ${t(`${number(item.sessions)} 次`, `${number(item.sessions)}s`)}`;
      val.append(pctEl, document.createTextNode(metaText));
      head.append(name, val);
      const track = document.createElement('div');
      track.className = 'session-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      const curVal = historySort === 'sessions' ? (item.sessions ?? 0) : (item.tokens ?? 0);
      fill.style.width = `${Math.min(100, Math.round((100 * curVal) / maxVal))}%`;
      track.append(fill);
      row.append(head, track);
      return row;
    }));
  }

  function paintHistory(history) {
    const hero = query('[data-history-hero]');
    const trendSec = query('[data-history-trend-section]');
    const listSec = query('[data-history-list-section]');
    const empty = query('[data-history-empty]');
    empty.hidden = Boolean(history);
    hero.hidden = !history;
    if (!history) {
      trendSec.hidden = true;
      listSec.hidden = true;
      return;
    }
    const ranges = [
      ['today', t('今日', 'Today')],
      ['h24', '24h'],
      ['d7', t('7天', '7d')],
      ['d14', t('14天', '14d')],
      ['d30', t('30天', '30d')],
      ['all', t('全部', 'All')],
    ];
    query('[data-history-ranges]').replaceChildren(...ranges.map(([key, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.setAttribute('aria-pressed', String(historyRange === key));
      btn.addEventListener('click', () => {
        if (historyRange === key) return;
        historyRange = key;
        paintHistory(readings.detail?.history);
      });
      return btn;
    }));

    const active = history[historyRange] ?? history.d30 ?? history.all ?? { sessions: 0, tokens: 0 };
    const rangeLabel = (ranges.find(([k]) => k === historyRange) ?? ranges[4])[1];
    text('[data-history-span]', formatSpan(active.start_ts, active.end_ts));
    text('[data-h-total]', compact(active.tokens));
    text('[data-h-sessions]', t(`${number(active.sessions)} 会话`, `${number(active.sessions)} sessions`));
    text('[data-h-avg]', active.sessions > 0 ? compact(Math.round((active.tokens ?? 0) / active.sessions)) : '—');

    const bd = active.breakdown;
    const hasHit = bd && bd.input > 0;
    const showSplit = Boolean(hasHit && (bd.coverage === undefined || bd.coverage >= 0.75));
    if (hasHit) {
      const hitPct = ((100 * (bd.cached ?? 0)) / bd.input).toFixed(1);
      text('[data-h-hit]', `${hitPct}%`);
      text('[data-h-hit-sub]', bd.coverage !== undefined && bd.coverage < 0.75
        ? t(`样本 ${Math.round(bd.coverage * 100)}%`, `${Math.round(bd.coverage * 100)}% sampled`)
        : t(`命中 ${compact(bd.cached)}`, `Hit ${compact(bd.cached)}`));
    } else {
      text('[data-h-hit]', '—');
      text('[data-h-hit-sub]', '');
    }
    query('[data-h-split]').hidden = !showSplit;
    query('[data-h-stack]').hidden = !showSplit;
    if (showSplit) {
      const newIn = Math.max(0, (bd.input ?? 0) - (bd.cached ?? 0));
      const cached = bd.cached ?? 0;
      const out = bd.output ?? 0;
      const sum = Math.max(1, newIn + cached + out);
      text('[data-h-in]', compact(newIn));
      text('[data-h-in-pct]', `${((100 * newIn) / sum).toFixed(1)}%`);
      text('[data-h-ca]', compact(cached));
      text('[data-h-ca-pct]', `${((100 * cached) / sum).toFixed(1)}%`);
      text('[data-h-out]', compact(out));
      text('[data-h-out-pct]', `${((100 * out) / sum).toFixed(1)}%`);
      const stack = query('[data-h-stack]');
      stack.querySelector('.s-in').style.width = `${(100 * newIn) / sum}%`;
      stack.querySelector('.s-ca').style.width = `${(100 * cached) / sum}%`;
      stack.querySelector('.s-out').style.width = `${(100 * out) / sum}%`;
    }

    text('[data-h-trend-tag]', rangeLabel);
    paintTrendSvg(active);

    const models = active.top_models ?? (historyRange === 'd30' ? history.top_models : []) ?? [];
    const projects = active.top_projects ?? (historyRange === 'd30' ? history.top_projects : []) ?? [];
    const sessionsList = active.top_sessions ?? [];
    const dims = [
      ['models', t(`模型 (${models.length})`, `Models (${models.length})`), models, false],
      ['projects', t(`工作区 (${projects.length})`, `Workspaces (${projects.length})`), projects, false],
      ['sessions', t(`会话 (${sessionsList.length})`, `Sessions (${sessionsList.length})`), sessionsList, true],
    ];
    listSec.hidden = models.length === 0 && projects.length === 0 && sessionsList.length === 0;
    if (!listSec.hidden) {
      query('[data-h-dims]').replaceChildren(...dims.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(historyDim === k));
        btn.addEventListener('click', () => {
          if (historyDim === k) return;
          historyDim = k;
          paintHistory(readings.detail?.history);
        });
        return btn;
      }));
      const sortOpts = historyDim === 'sessions' ? [] : [['tokens', 'Tokens'], ['sessions', t('会话数', 'Sessions')]];
      query('[data-h-sorts]').hidden = sortOpts.length === 0;
      query('[data-h-sorts]').replaceChildren(...sortOpts.map(([k, lbl]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = lbl;
        btn.setAttribute('aria-pressed', String(historySort === k));
        btn.addEventListener('click', () => {
          if (historySort === k) return;
          historySort = k;
          paintHistory(readings.detail?.history);
        });
        return btn;
      }));
      const chosen = dims.find(([k]) => k === historyDim) ?? dims[0];
      paintHistoryBars(chosen[2], active.tokens, chosen[3]);
    }
  }

  function render() {
    const detail = readings.detail ?? {};
    paintMeta(detail.meta);
    if (activeTab === 0) {
      text('[data-stat="speed"]', speed(readings.speed));
      text('[data-stat="ttft"]', Number.isFinite(readings.ttft_ms) ? `${(readings.ttft_ms / 1000).toFixed(1)} s` : '—');
      text('[data-stat="average"]', speed(detail.avg_speed));
      const hasTotals = Boolean(detail.totals || detail.latest);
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
      const totals = detail.totals;
      const hasTotals = Boolean(totals && Number.isFinite(totals.input));
      query('[data-sess-hero]').hidden = !hasTotals;
      if (hasTotals) {
        const cached = Math.min(totals.input ?? 0, Math.max(0, totals.cached ?? 0));
        const newIn = Math.max(0, (totals.input ?? 0) - cached);
        const out = totals.output ?? 0;
        const totSum = Math.max(1, (totals.input ?? 0) + out);
        text('[data-sh-total]', compact((totals.input ?? 0) + out));
        text('[data-sh-calls]', detail.request_count ? t(`${number(detail.request_count)} 次请求`, `${number(detail.request_count)} calls`) : '');
        text('[data-sh-reason]', compact(totals.reasoning));
        const hitPct = (totals.input ?? 0) > 0 ? ((100 * cached) / totals.input).toFixed(1) : null;
        text('[data-sh-hit]', hitPct !== null ? `${hitPct}%` : '—');
        text('[data-sh-hit-sub]', hitPct !== null ? t(`命中 ${compact(cached)}`, `Hit ${compact(cached)}`) : '');
        text('[data-sh-in]', compact(newIn));
        text('[data-sh-in-pct]', `${((100 * newIn) / totSum).toFixed(1)}%`);
        text('[data-sh-ca]', compact(cached));
        text('[data-sh-ca-pct]', `${((100 * cached) / totSum).toFixed(1)}%`);
        text('[data-sh-out]', compact(out));
        text('[data-sh-out-pct]', `${((100 * out) / totSum).toFixed(1)}%`);
        const stack = query('[data-sh-stack]');
        stack.querySelector('.s-in').style.width = `${(100 * newIn) / totSum}%`;
        stack.querySelector('.s-ca').style.width = `${(100 * cached) / totSum}%`;
        stack.querySelector('.s-out').style.width = `${(100 * out) / totSum}%`;
      }
      const rows = [
        ['input', t('输入', 'Input')],
        ['cached', t('其中缓存', 'Cached')],
        ['output', t('输出', 'Output')],
        ['reasoning', t('推理', 'Reasoning')],
      ];
      fillRows('[data-usage-rows]', detail.latest || detail.totals ? rows.map(([key, label]) =>
        [label, number(detail.latest?.[key]), number(detail.totals?.[key])]) : [], t('暂无 token 用量记录', 'No token usage recorded'));
      const modelEntries = Object.entries(detail.models ?? {}).sort(
        (a, b) => ((b[1].input ?? 0) + (b[1].output ?? 0)) - ((a[1].input ?? 0) + (a[1].output ?? 0)),
      );
      query('[data-model-section]').hidden = modelEntries.length === 0;
      if (modelEntries.length) {
        text('[data-model-count]', t(`${modelEntries.length} 个模型`, `${modelEntries.length} models`));
        fillRows('[data-model-rows]', modelEntries.map(([name, s]) => {
          const hit = s.input > 0 && s.cached > 0 ? Math.round((100 * s.cached) / s.input) : null;
          const inCell = hit !== null ? cellWithSub(compact(s.input), t(`缓存 ${hit}%`, `${hit}% cached`)) : compact(s.input);
          const outCell = s.reasoning > 0 ? cellWithSub(compact(s.output), t(`推理 ${compact(s.reasoning)}`, `${compact(s.reasoning)} reason`)) : compact(s.output);
          return [name, number(s.requests), inCell, outCell];
        }), t('暂无模型记录', 'No model usage recorded'), 4);
      }
      const sub = detail.subagents;
      const subItems = sub?.items ?? [];
      query('[data-subagent-section]').hidden = !(sub && (sub.count > 0 || subItems.length > 0));
      if (!query('[data-subagent-section]').hidden) {
        text('[data-subagent-summary]', t(`${number(sub.count)} 个 · ${compact(sub.tokens_used)} tok`, `${number(sub.count)} · ${compact(sub.tokens_used)} tok`));
        const statusLabels = { completed: t('已完成', 'Done'), closed: t('已关闭', 'Closed'), running: t('运行中', 'Running'), open: t('运行中', 'Open'), errored: t('失败', 'Failed') };
        fillRows('[data-subagent-rows]', subItems.map(item => [
          cellWithSub(item.title || (item.id ? item.id.slice(0, 8) : '—'), item.model || ''),
          statusLabels[item.status] ?? (item.status || '—'),
          compact(item.tokens),
        ]), t('暂无子代理详情', 'No subagent details'));
      }
      const toolEntries = Object.entries(detail.tools ?? {}).sort((a, b) => b[1] - a[1]);
      query('[data-tool-section]').hidden = toolEntries.length === 0;
      if (toolEntries.length) {
        const totalCalls = toolEntries.reduce((sum, [, count]) => sum + count, 0);
        text('[data-tool-total]', t(`共 ${number(totalCalls)} 次`, `${number(totalCalls)} calls`));
        query('[data-tool-chips]').replaceChildren(...toolEntries.slice(0, 14).map(([name, count]) => {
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
    } else if (activeTab === 2) {
      const turns = detail.turns ?? [];
      const reqs = detail.requests ?? [];
      const steps = detail.steps ?? [];
      text('[data-turn-count]', detail.turn_count ? t(`共 ${number(detail.turn_count)} 轮`, `${number(detail.turn_count)} turns`) : '');
      text('[data-step-count]', detail.step_count ? t(`共 ${number(detail.step_count)} 条`, `${number(detail.step_count)} steps`) : '');
      fillRows('[data-turn-rows]', turns.map(turn => [turn.status === 'aborted' ? t('中止', 'Aborted') : t('完成', 'Done'), duration(turn.duration_ms), duration(turn.ttft_ms)]), t('暂无轮次记录', 'No turns recorded'));
      query('[data-request-section]').hidden = reqs.length === 0 && !detail.request_count;
      if (!query('[data-request-section]').hidden) {
        text('[data-request-count]', detail.request_count ? t(`最近 ${reqs.length} / ${number(detail.request_count)} 次`, `${reqs.length} of ${number(detail.request_count)}`) : '');
        fillRows('[data-request-rows]', reqs.map(req => {
          const hit = req.input > 0 && Number.isFinite(req.cached) ? ` (${Math.round((100 * req.cached) / req.input)}%)` : '';
          const outCell = req.reasoning > 0 ? cellWithSub(compact(req.output), t(`推理 ${compact(req.reasoning)}`, `+${compact(req.reasoning)} reason`)) : compact(req.output);
          return [cellWithSub(req.model || t('未知模型', 'Unknown'), formatTime(req.ts)), `${compact(req.input)}${hit}`, outCell];
        }), t('暂无模型调用记录', 'No model calls recorded'));
      }
      fillRows('[data-step-rows]', steps.map(step => [stepTitle(step), duration(step.duration_ms), number(step.tokens)]), t('暂无步骤记录', 'No steps recorded'));
    } else {
      paintHistory(detail.history);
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
    activeTab = index;
    for (let i = 0; i < tabs.length; i += 1) {
      tabs[i].setAttribute('aria-selected', String(i === index));
      tabs[i].tabIndex = i === index ? 0 : -1;
      pages[i].hidden = i !== index;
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
