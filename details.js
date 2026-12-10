function createSessionDetails(shadow, trigger) {
  const template = document.createElement('template');
  template.innerHTML = `
    <style>
      .session-detail { display: none; position: fixed; inset: auto; margin: 0; box-sizing: border-box;
        width: min(474px, calc(100vw - 16px)); padding: 0; overflow: auto; overscroll-behavior: contain;
        border: 1px solid var(--ct-rule); border-radius: 14px; font-size: 12px;
        background: var(--color-bg-surface, light-dark(#fff, #202125)); color: var(--color-text-primary, CanvasText);
        box-shadow: 0 14px 36px rgb(0 0 0 / .25); font-variant-numeric: tabular-nums; -webkit-app-region: no-drag; }
      .session-detail:popover-open { display: block; }
      .session-detail-header { display: flex; align-items: center; justify-content: space-between; padding: 13px 15px 10px; }
      .session-detail h2, .session-detail h3, .session-detail p { margin: 0; }
      .session-detail h2 { font-size: 14px; font-weight: 650; }
      .session-close, .session-tab { margin: 0; border: 0; cursor: pointer; background: transparent; color: inherit; font: inherit; }
      .session-close { width: 23px; height: 23px; border-radius: 6px; color: var(--ct-muted); font-size: 17px; line-height: 1; }
      .session-close:hover, .session-tab:hover { background: var(--ct-hover); }
      .session-detail :focus-visible { outline: 1px solid var(--ct-context); outline-offset: -1px; }
      .session-tabs { display: flex; margin: 0 14px; border-bottom: 1px solid var(--ct-rule); gap: 18px; }
      .session-tab { position: relative; padding: 6px 4px 9px; white-space: nowrap; color: var(--ct-muted); }
      .session-tab[aria-selected="true"] { color: inherit; font-weight: 630; }
      .session-tab[aria-selected="true"]::after { content: ''; position: absolute; height: 2px;
        inset-inline: 4px; bottom: -1px; background: var(--ct-context); border-radius: 3px; }
      .session-page { padding: 13px 14px 15px; }
      .session-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
      .session-stat { min-width: 0; padding: 9px 8px; background: var(--ct-fill); border-radius: 8px; }
      .session-stat span { display: block; color: var(--ct-muted); font-size: 10px; line-height: 1.3; }
      .session-stat strong { display: block; margin-top: 5px; font-size: clamp(12px, 1.8vw, 16px);
        font-weight: 650; line-height: 1.2; white-space: nowrap; letter-spacing: -.24px; }
      .session-stat strong[data-stat="speed"], .session-stat strong[data-stat="average"] { color: var(--ct-speed); }
      .session-section { margin-top: 13px; padding: 11px 0 0; border-top: 1px solid var(--ct-rule); }
      .session-page > .session-section:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
      .session-section-head, .session-quota-label { display: flex; align-items: baseline; justify-content: space-between;
        gap: 5px 10px; flex-wrap: wrap; }
      .session-detail h3 { font-size: 12px; font-weight: 640; }
      .session-note { color: var(--ct-muted); font-size: 10.5px; line-height: 1.5; }
      .session-section > .session-note { margin-top: 6px; }
      .session-meter { display: flex; width: 100%; height: 5px; margin: 9px 0 7px;
        background: var(--ct-rule); border-radius: 6px; overflow: hidden; }
      .session-meter i { flex-shrink: 0; width: 0%; }
      .session-meter .cached { background: var(--ct-context); }
      .session-meter .uncached { background: light-dark(#54659b, #687ca8); }
      .session-legend { display: flex; gap: 5px 13px; flex-wrap: wrap; color: var(--ct-muted); font-size: 10.5px; }
      .session-legend-key { display: inline-flex; align-items: center; gap: 5px; }
      .session-legend-key i { width: 6px; height: 6px; border-radius: 2px; background: var(--ct-context); }
      .session-legend-key.uncached i { background: light-dark(#54659b, #687ca8); }
      .session-legend-key b { color: var(--color-text-primary, CanvasText); font-weight: 620; }
      .session-quota-row { margin-top: 9px; }
      .session-quota-row .session-meter { margin: 5px 0 0; }
      .session-quota-row .session-meter i { background: var(--ct-context); }
      .session-quota-row[data-expired] .session-meter i { background: var(--ct-muted); }
      .session-table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 5px; }
      .session-table th, .session-table td { text-align: right; padding: 6px 0 6px 8px; border-bottom: 1px solid var(--ct-rule); }
      .session-table tbody tr:last-child > * { border-bottom: 0; }
      .session-table th:first-child, .session-table td:first-child { padding-inline-start: 0; text-align: left; }
      .session-table th { color: var(--ct-muted); font-size: 10px; font-weight: 500; }
      .session-table td { white-space: nowrap; }
      .session-table td:first-child { white-space: normal; }
      .session-table .session-empty { height: 34px; text-align: center; color: var(--ct-muted); }
      .session-step-scroll { max-height: 192px; overflow: auto; }
      .session-step-scroll th { position: sticky; top: 0;
        background: var(--color-bg-surface, light-dark(#fff, #202125)); }
      @media (max-width: 360px) {
        .session-tabs { gap: 12px; }
        .session-summary { gap: 5px; }
        .session-stat { padding: 8px 5px; }
      }
    </style>
    <section class="session-detail" id="ct-session-detail" popover="manual" role="dialog" aria-labelledby="ct-session-heading">
      <header class="session-detail-header"><h2 id="ct-session-heading">当前聊天</h2><button class="session-close" type="button" aria-label="关闭详情">×</button></header>
      <div class="session-tabs" role="tablist" aria-label="会话详情">
        <button class="session-tab" id="ct-tab-overview" type="button" role="tab" aria-controls="ct-page-overview" aria-selected="true">概览</button>
        <button class="session-tab" id="ct-tab-usage" type="button" role="tab" aria-controls="ct-page-usage" aria-selected="false" tabindex="-1">用量</button>
        <button class="session-tab" id="ct-tab-steps" type="button" role="tab" aria-controls="ct-page-steps" aria-selected="false" tabindex="-1">步骤</button>
      </div>
      <div class="session-page" id="ct-page-overview" role="tabpanel" aria-labelledby="ct-tab-overview">
        <div class="session-summary">
          <div class="session-stat"><span>最近生成</span><strong data-stat="speed">—</strong></div>
          <div class="session-stat"><span>首 token 延迟</span><strong data-stat="ttft">—</strong></div>
          <div class="session-stat"><span>平均生成速度</span><strong data-stat="average">—</strong></div>
        </div>
        <section class="session-section">
          <div class="session-section-head"><h3>上下文窗口</h3><span class="session-note" data-context-summary>—</span></div>
          <div class="session-meter" data-context-meter aria-hidden="true" hidden><i class="cached"></i><i class="uncached"></i></div>
          <div class="session-legend" data-context-legend hidden>
            <span class="session-legend-key"><i aria-hidden="true"></i>缓存输入 <b data-context-cached>—</b></span>
            <span class="session-legend-key uncached"><i aria-hidden="true"></i>未缓存输入 <b data-context-uncached>—</b></span>
          </div>
        </section>
        <section class="session-section">
          <div class="session-section-head"><h3>账户额度快照</h3><span class="session-note" data-quota-time></span></div>
          <div data-quota-rows></div><p class="session-note" data-quota-empty>当前聊天暂无额度记录</p>
        </section>
      </div>
      <div class="session-page" id="ct-page-usage" role="tabpanel" aria-labelledby="ct-tab-usage" hidden>
        <section class="session-section">
          <h3>Token 用量</h3>
          <table class="session-table"><thead><tr><th scope="col">类别</th><th scope="col">最新请求</th><th scope="col">会话累计</th></tr></thead>
            <tbody data-usage-rows></tbody></table>
        </section>
      </div>
      <div class="session-page" id="ct-page-steps" role="tabpanel" aria-labelledby="ct-tab-steps" hidden>
        <section class="session-section">
          <div class="session-section-head"><h3>最近轮次</h3><span class="session-note" data-turn-count></span></div>
          <table class="session-table"><thead><tr><th scope="col">状态</th><th scope="col">耗时</th><th scope="col">首 token</th></tr></thead><tbody data-turn-rows></tbody></table>
        </section>
        <section class="session-section">
          <div class="session-section-head"><h3>最近步骤</h3><span class="session-note" data-step-count></span></div>
          <div class="session-step-scroll"><table class="session-table"><thead><tr><th scope="col">类型</th><th scope="col">耗时</th><th scope="col">记录 token</th></tr></thead><tbody data-step-rows></tbody></table></div>
        </section>
      </div>
    </section>`;
  shadow.append(template.content);

  const panel = shadow.querySelector('.session-detail');
  const tabs = Array.from(panel.querySelectorAll('.session-tab'));
  const pages = Array.from(panel.querySelectorAll('.session-page'));
  const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
  const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const stepNames = {
    AgentMessage: '助手输出', Reasoning: '模型推理', CommandExecution: '执行命令',
    McpToolCall: 'MCP 工具', FileChange: '文件修改', UserMessage: '用户输入',
    Extension: '扩展', SubAgentActivity: '子代理', ImageView: '查看图片', ContextCompaction: '压缩上下文',
  };
  let readings = {};
  let activeTab = 0;
  let lastThread = null;
  let invoker = trigger;
  const query = selector => panel.querySelector(selector);
  const isOpen = () => panel.matches(':popover-open');
  const number = value => Number.isFinite(value) ? format.format(value) : '—';
  const speed = value => Number.isFinite(value) ? `≈${value.toFixed(1)} t/s` : '—';

  function compact(value) {
    if (!Number.isFinite(value)) return '—';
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

  function text(selector, value) { query(selector).textContent = value; }

  function fillRows(selector, rows, missing) {
    const target = query(selector);
    if (!rows.length) {
      const cell = document.createElement('td');
      cell.className = 'session-empty';
      cell.colSpan = 3;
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
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }));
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
    }
  }

  function paintQuota(snapshot) {
    const windows = snapshot?.windows ?? [];
    const captured = snapshot?.observed_at;
    text('[data-quota-time]', Number.isFinite(captured) ? `记录于 ${dateFormat.format(captured * 1000)}` : '');
    query('[data-quota-empty]').hidden = windows.length > 0;
    query('[data-quota-rows]').replaceChildren(...windows.map(window => {
      const row = document.createElement('div');
      row.className = 'session-quota-row';
      const label = document.createElement('div');
      label.className = 'session-quota-label';
      const title = document.createElement('span');
      const length = window.minutes === 10080 ? '每周' : window.minutes > 0 && window.minutes % 60 === 0 ?
        `${window.minutes / 60} 小时` : `${window.minutes} 分钟`;
      title.textContent = `${length} · 已用 ${window.used_percent.toFixed(1)}%`;
      const time = document.createElement('span');
      time.className = 'session-note';
      const reset = window.resets_at;
      if (Number.isFinite(reset)) {
        const expired = reset * 1000 < Date.now();
        row.toggleAttribute('data-expired', expired);
        time.textContent = expired ? '该快照已过重置时间' : `${dateFormat.format(reset * 1000)} 重置`;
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

  function render() {
    const detail = readings.detail ?? {};
    if (activeTab === 0) {
      text('[data-stat="speed"]', speed(readings.speed));
      text('[data-stat="ttft"]', Number.isFinite(readings.ttft_ms) ? `${(readings.ttft_ms / 1000).toFixed(1)} s` : '—');
      text('[data-stat="average"]', speed(detail.avg_speed));
      paintContext(detail.context);
      paintQuota(detail.rate_limits);
    } else if (activeTab === 1) {
      const rows = [['input', '输入'], ['cached', '其中缓存'], ['output', '输出'], ['reasoning', '推理']];
      fillRows('[data-usage-rows]', detail.latest || detail.totals ? rows.map(([key, label]) =>
        [label, number(detail.latest?.[key]), number(detail.totals?.[key])]) : [], '暂无 token 用量记录');
    } else {
      const turns = detail.turns ?? [];
      const steps = detail.steps ?? [];
      text('[data-turn-count]', detail.turn_count ? `共 ${number(detail.turn_count)} 轮` : '');
      text('[data-step-count]', detail.step_count ? `共 ${number(detail.step_count)} 条` : '');
      fillRows('[data-turn-rows]', turns.map(turn => [turn.status === 'aborted' ? '中止' : '完成', duration(turn.duration_ms), duration(turn.ttft_ms)]), '暂无轮次记录');
      fillRows('[data-step-rows]', steps.map(step => [Object.hasOwn(stepNames, step.kind) ? stepNames[step.kind] : '其他步骤', duration(step.duration_ms), number(step.tokens)]), '暂无步骤记录');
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
      if (thread !== lastThread) query('.session-step-scroll').scrollTop = 0;
      lastThread = thread;
      render();
    },
  };
}
