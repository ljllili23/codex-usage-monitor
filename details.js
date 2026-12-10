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
        <div class="session-history-grid" data-history-grid></div>
        <section class="session-section" data-history-models-section hidden>
          <div class="session-section-head"><h3 data-history-models-title>${t('近 30 天常用模型', 'Top Models (30d)')}</h3></div>
          <div class="session-bars" data-history-models></div>
        </section>
        <section class="session-section" data-history-projects-section hidden>
          <div class="session-section-head"><h3 data-history-projects-title>${t('近 30 天活跃工作区', 'Top Workspaces (30d)')}</h3></div>
          <div class="session-bars" data-history-projects></div>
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

  function paintBars(containerSelector, sectionSelector, items, labelFn, tooltipFn) {
    const section = query(sectionSelector);
    const list = items ?? [];
    section.hidden = list.length === 0;
    if (!list.length) return;
    const maxTokens = Math.max(1, ...list.map(item => item.tokens ?? 0));
    query(containerSelector).replaceChildren(...list.map(item => {
      const row = document.createElement('div');
      const head = document.createElement('div');
      head.className = 'session-bar-head';
      const name = document.createElement('span');
      name.className = 'session-bar-name';
      name.textContent = labelFn(item);
      if (tooltipFn) name.title = tooltipFn(item);
      const val = document.createElement('span');
      val.className = 'session-bar-val';
      val.textContent = `${compact(item.tokens)} · ${t(`${number(item.sessions)} 次`, `${number(item.sessions)}s`)}`;
      head.append(name, val);
      const track = document.createElement('div');
      track.className = 'session-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('i');
      fill.style.width = `${Math.min(100, Math.round((100 * (item.tokens ?? 0)) / maxTokens))}%`;
      track.append(fill);
      row.append(head, track);
      return row;
    }));
  }

  function paintHistory(history) {
    const grid = query('[data-history-grid]');
    const empty = query('[data-history-empty]');
    empty.hidden = Boolean(history);
    if (!history) {
      grid.replaceChildren();
      query('[data-history-models-section]').hidden = true;
      query('[data-history-projects-section]').hidden = true;
      return;
    }
    const buckets = [
      ['today', t('今日', 'Today'), t('今日常用模型', 'Top Models (Today)'), t('今日活跃工作区', 'Top Workspaces (Today)')],
      ['d7', t('近 7 天', '7 Days'), t('近 7 天常用模型', 'Top Models (7d)'), t('近 7 天活跃工作区', 'Top Workspaces (7d)')],
      ['d30', t('近 30 天', '30 Days'), t('近 30 天常用模型', 'Top Models (30d)'), t('近 30 天活跃工作区', 'Top Workspaces (30d)')],
      ['all', t('全部历史', 'All Time'), t('全部常用模型', 'Top Models (All Time)'), t('全部活跃工作区', 'Top Workspaces (All Time)')],
    ];
    grid.replaceChildren(...buckets.map(([key, title]) => {
      const bucket = history[key] ?? { sessions: 0, tokens: 0 };
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'session-history-card';
      card.setAttribute('aria-pressed', String(historyRange === key));
      card.addEventListener('click', () => {
        if (historyRange === key) return;
        historyRange = key;
        paintHistory(readings.detail?.history);
      });
      const label = document.createElement('span');
      label.textContent = title;
      const tokensEl = document.createElement('strong');
      tokensEl.textContent = compact(bucket.tokens);
      const sessionsEl = document.createElement('em');
      sessionsEl.textContent = t(`${number(bucket.sessions)} 个会话`, `${number(bucket.sessions)} sessions`);
      card.append(label, tokensEl, sessionsEl);
      return card;
    }));
    const activeMeta = buckets.find(([key]) => key === historyRange) ?? buckets[2];
    const activeBucket = history[activeMeta[0]] ?? {};
    const topModels = activeBucket.top_models ?? (activeMeta[0] === 'd30' ? history.top_models : []);
    const topProjects = activeBucket.top_projects ?? (activeMeta[0] === 'd30' ? history.top_projects : []);
    text('[data-history-models-title]', activeMeta[2]);
    text('[data-history-projects-title]', activeMeta[3]);
    paintBars('[data-history-models]', '[data-history-models-section]', topModels, item => item.name);
    paintBars('[data-history-projects]', '[data-history-projects-section]', topProjects, item => item.name, item => item.path);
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
