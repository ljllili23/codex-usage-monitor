(() => {
  'use strict';

  const key = Symbol.for('local.codex.titlebar.metrics.v1');
  const version = 3;
  const previous = window[key];
  if (previous?.version === version) return previous.status();

  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const mainTitlebar = '[data-app-shell-main-titlebar]';
  const threadAttribute = 'data-app-action-sidebar-thread-id';
  const sidebarSelection = `[${threadAttribute}][data-app-action-sidebar-thread-active="true"], ` +
    '[data-app-action-sidebar-thread-row][aria-current="page"]';
  const composerAttribute = 'data-above-composer-conversation-id';
  const empty = { speed: null, ttft_ms: null, context_percent: null, speed_history: [] };
  const labels = { speed: '生成速度', ttft: '首 token 延迟', context: '上下文占用' };

  const host = document.createElement('span');
  host.dataset.codexTitlebarMetrics = '';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host {
        --ct-speed: light-dark(#087451, #65d6a3);
        --ct-context: light-dark(#315fa8, #91b5ff);
        --ct-muted: color-mix(in srgb, currentColor 67%, transparent);
        --ct-rule: color-mix(in srgb, currentColor 14%, transparent);
        --ct-hover: color-mix(in srgb, currentColor 9%, transparent);
        --ct-fill: color-mix(in srgb, currentColor 4%, transparent);
        display: inline-flex; align-items: center; flex: 0 0 auto; margin-inline: 3px;
        pointer-events: auto; -webkit-app-region: no-drag; user-select: none; color: var(--color-text-primary, CanvasText);
      }
      :host([data-narrow="hidden"]) { display: none }
      [hidden] { display: none !important }
      .strip { display: inline-flex; align-items: center; gap: 3px; height: 29px; box-sizing: border-box;
        padding: 2px; border: 1px solid var(--ct-rule); border-radius: 9px; background: var(--ct-fill); }
      .rule { width: 1px; height: 12px; background: var(--ct-rule); }
      .metric { display: inline-flex; align-items: center; gap: 5px; height: 23px; box-sizing: border-box;
        padding: 0 6px; margin: 0; border: 0; border-radius: 6px; background: transparent; color: inherit;
        white-space: nowrap; font-family: inherit; font-size: 12px; font-weight: 550; line-height: 1;
        font-variant-numeric: tabular-nums; cursor: pointer; -webkit-app-region: no-drag; }
      .metric[aria-expanded="true"], .metric:hover { background: var(--ct-hover); }
      .metric:focus-visible { outline: 1px solid var(--ct-context); outline-offset: -1px; }
      .metric b { font-weight: 630; }
      .metric[data-metric="speed"] b { color: var(--ct-speed); }
      .metric[data-empty] b { color: var(--ct-muted); }
      .unit-label { color: var(--ct-muted); font-size: 10px; font-weight: 500; }
      :host([data-narrow="compact"]) .unit-label { display: none; }
      :host([data-narrow="compact"]) .metric { padding-inline: 4px; }
      .ring { flex: 0 0 auto; width: 13px; height: 13px; border-radius: 50%;
        background: conic-gradient(var(--ct-context) var(--ct-used, 0%), var(--ct-rule) 0);
        mask: radial-gradient(farthest-side, transparent calc(100% - 2.4px), #000 calc(100% - 1.7px)); }
      .detail-trigger { width: 22px; padding: 0; justify-content: center; color: var(--ct-muted); }
      .detail-trigger::before { content: ''; width: 5px; height: 5px; border-right: 1.5px solid currentColor;
        border-bottom: 1.5px solid currentColor; transform: translateY(-1px) rotate(45deg); }
      .detail-trigger[aria-expanded="true"]::before { transform: translateY(2px) rotate(225deg); }
      aside { position: fixed; inset: auto; margin: 0; box-sizing: border-box; width: 236px;
        padding: 13px 14px; border: 1px solid var(--ct-rule); border-radius: 12px;
        background: var(--color-bg-surface, light-dark(#fff, #222327)); color: var(--color-text-primary, CanvasText);
        box-shadow: 0 7px 23px rgb(0 0 0 / .23); font-family: inherit; font-size: 11px;
        font-variant-numeric: tabular-nums; -webkit-app-region: no-drag; }
      .heading { display: block; color: var(--ct-muted); font-size: 11px; font-weight: 570; }
      .readout { display: flex; justify-content: space-between; align-items: center; gap: 7px; min-height: 41px; margin-block: 3px; }
      .value { color: inherit; white-space: nowrap; font-size: 22px; font-weight: 650; letter-spacing: -.6px; }
      .value small { color: var(--ct-muted); font-size: 12px; letter-spacing: 0; font-weight: 510; }
      [data-mode="speed"] .value { color: var(--ct-speed); }
      [data-mode="context"] .value { color: var(--ct-context); }
      canvas { display: block; width: 89px; height: 34px; color: var(--ct-speed); }
      .context-track { height: 4px; margin-block: 2px 11px; background: var(--ct-rule); border-radius: 4px; overflow: hidden; }
      .context-fill { height: 100%; width: var(--ct-used, 0%); background: var(--ct-context); border-radius: 4px; }
      .note { margin: 0; color: var(--ct-muted); font-size: 11px; line-height: 1.45; }
    </style>
    <div class="strip" role="group" aria-label="当前聊天的性能指标">
      <button class="metric" data-metric="speed" type="button" aria-controls="ct-detail" aria-expanded="false"><b data-value="speed">—</b></button>
      <span class="rule" aria-hidden="true"></span>
      <button class="metric" data-metric="ttft" type="button" aria-controls="ct-detail" aria-expanded="false"><span class="unit-label">首 token</span><b data-value="ttft">—</b></button>
      <span class="rule" aria-hidden="true"></span>
      <button class="metric" data-metric="context" type="button" aria-controls="ct-detail" aria-expanded="false"><span class="ring" aria-hidden="true"></span><b data-value="context">—</b></button>
      <button class="metric detail-trigger" type="button" aria-label="会话详情" aria-haspopup="dialog" aria-controls="ct-session-detail" aria-expanded="false"></button>
    </div>
    <aside id="ct-detail" popover="manual" role="region" aria-labelledby="ct-heading">
      <strong class="heading" id="ct-heading"></strong>
      <div class="readout"><strong class="value"><span></span><small></small></strong><canvas hidden aria-hidden="true"></canvas></div>
      <div class="context-track" aria-hidden="true" hidden><div class="context-fill"></div></div>
      <p class="note"></p>
    </aside>`;

  const strip = shadow.querySelector('.strip');
  const buttons = Array.from(strip.querySelectorAll('button[data-metric]'));
  const detailTrigger = strip.querySelector('.detail-trigger');
  const sessionDetails = createSessionDetails(shadow, detailTrigger);
  const card = shadow.querySelector('aside');
  const heading = card.querySelector('.heading');
  const readout = card.querySelector('.value span');
  const unit = card.querySelector('.value small');
  const canvas = card.querySelector('canvas');
  const progress = card.querySelector('.context-track');
  const note = shadow.querySelector('.note');
  let selected = null;
  let revision = 0;
  let titlebar = null;
  let refreshTimer = 0;
  let hideTimer = 0;
  let pinned = false;
  let activeButton = null;
  let lastMetrics = '';
  let currentMetrics = empty;

  function visible(element) {
    return element && !element.closest('[inert], [hidden], [aria-hidden="true"]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
  }

  function localId(raw) {
    const value = raw?.replace(/^local:/i, '');
    return value && uuid.test(value) ? value.toLowerCase() : null;
  }

  function selectedThread() {
    const rows = Array.from(document.querySelectorAll(sidebarSelection)).filter(visible);
    const sidebarIds = new Set(rows.map(row => localId(row.getAttribute(threadAttribute) ??
      row.querySelector(`[${threadAttribute}]`)?.getAttribute(threadAttribute))).filter(Boolean));
    const composers = Array.from(document.querySelectorAll(`[${composerAttribute}]`)).filter(visible);
    const composerIds = new Set(composers.map(element => localId(element.getAttribute(composerAttribute))).filter(Boolean));
    if (sidebarIds.size > 1 || composerIds.size > 1) return null;
    const sidebarId = sidebarIds.values().next().value;
    const composerId = composerIds.values().next().value;
    if (sidebarId && composerId && sidebarId !== composerId) return null;
    return composerId ?? sidebarId ?? null;
  }

  function render(metrics) {
    const serialized = JSON.stringify(metrics);
    if (serialized === lastMetrics) return;
    lastMetrics = serialized;
    currentMetrics = metrics;
    const readings = {
      speed: Number.isFinite(metrics.speed) ? `≈${metrics.speed.toFixed(1)} t/s` : '—',
      ttft: Number.isFinite(metrics.ttft_ms) ? `${(metrics.ttft_ms / 1000).toFixed(1)} s` : '—',
      context: Number.isFinite(metrics.context_percent) ? `${Math.round(metrics.context_percent)}%` : '—',
    };
    for (const button of buttons) {
      const metric = button.dataset.metric;
      const value = readings[metric];
      button.querySelector('[data-value]').textContent = value;
      button.toggleAttribute('data-empty', value === '—');
      button.setAttribute('aria-label', `${labels[metric]} ${value}`);
    }
    host.style.setProperty('--ct-used', `${Math.min(100, Math.max(0, metrics.context_percent ?? 0))}%`);
    if (activeButton) paintCard();
    sessionDetails.update(metrics, selected);
  }

  function paintTrend(samples) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    const accent = getComputedStyle(canvas).color;
    const min = Math.min(...samples), max = Math.max(...samples);
    const span = Math.max(max - min, max * .15);
    const points = samples.map((sample, index) => [
      3 + index * (width - 6) / (samples.length - 1),
      height - 5 - (sample - min) / span * (height - 10),
    ]);
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
    const last = points[points.length - 1];
    ctx.lineTo(last[0], height);
    ctx.lineTo(points[0][0], height);
    ctx.closePath();
    ctx.globalAlpha = .12;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(...last, 2.3, 0, 2 * Math.PI);
    ctx.fill();
  }

  function paintCard() {
    const metric = activeButton.dataset.metric;
    const value = activeButton.querySelector('[data-value]').textContent;
    const samples = currentMetrics.speed_history.slice(-18).filter(sample => Number.isFinite(sample) && sample > 0);
    const missing = value === '—';
    card.dataset.mode = metric;
    heading.textContent = labels[metric];
    const split = value.indexOf(' ');
    readout.textContent = split < 0 ? value : value.slice(0, split);
    unit.textContent = split < 0 ? '' : value.slice(split);
    canvas.hidden = metric !== 'speed' || missing || samples.length < 2;
    progress.hidden = metric !== 'context' || missing;
    if (!canvas.hidden) paintTrend(samples);

    if (missing) {
      note.textContent = selected ? '这条聊天暂无此项记录' : '打开聊天后查看读数';
    } else if (metric === 'speed') {
      note.textContent = '按最近完成的输出估算';
    } else if (metric === 'ttft') {
      note.textContent = '最近一次有记录的响应';
    } else {
      const remaining = Math.max(0, 100 - Math.round(currentMetrics.context_percent));
      note.textContent = `剩余 ${remaining}% 的上下文空间`;
    }
  }

  function closeCard() {
    pinned = false;
    if (card.matches(':popover-open')) card.hidePopover();
    activeButton?.setAttribute('aria-expanded', 'false');
    activeButton = null;
  }

  function showCard(button) {
    if (!host.isConnected || !visible(host) || sessionDetails.isOpen()) return;
    if (activeButton !== button) {
      activeButton?.setAttribute('aria-expanded', 'false');
      activeButton = button;
      pinned = false;
    }
    if (!card.matches(':popover-open')) card.showPopover();
    paintCard();
    const rect = button.getBoundingClientRect();
    const centered = (rect.left + rect.right - card.offsetWidth) / 2;
    card.style.left = `${Math.max(8, Math.min(centered, innerWidth - card.offsetWidth - 8))}px`;
    card.style.top = `${rect.bottom + 7}px`;
    button.setAttribute('aria-expanded', 'true');
  }

  function scheduleClose() {
    clearTimeout(hideTimer);
    if (!pinned) hideTimer = setTimeout(closeCard, 150);
  }

  for (const button of buttons) {
    button.addEventListener('pointerenter', () => { clearTimeout(hideTimer); showCard(button); });
    button.addEventListener('pointerleave', scheduleClose);
    button.addEventListener('blur', scheduleClose);
    button.addEventListener('click', () => {
      clearTimeout(hideTimer);
      if (pinned && activeButton === button) closeCard();
      else { showCard(button); pinned = true; }
    });
  }
  card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  card.addEventListener('pointerleave', scheduleClose);
  detailTrigger.addEventListener('click', () => {
    closeCard();
    if (sessionDetails.isOpen()) sessionDetails.close();
    else sessionDetails.open();
  });
  const dismiss = event => {
    if (!event.composedPath().includes(host)) {
      closeCard();
      sessionDetails.close();
    }
  };
  const escape = event => {
    if (event.key !== 'Escape' || (!activeButton && !sessionDetails.isOpen())) return;
    if (sessionDetails.isOpen()) sessionDetails.close(true);
    closeCard();
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener('pointerdown', dismiss, true);
  document.addEventListener('keydown', escape, true);

  const resize = new ResizeObserver(() => {
    if (!titlebar) return;
    const width = titlebar.clientWidth;
    host.dataset.narrow = width < 320 ? 'hidden' : width < 535 ? 'compact' : 'full';
    if (activeButton) {
      if (host.dataset.narrow === 'hidden') closeCard();
      else showCard(activeButton);
    }
    if (host.dataset.narrow === 'hidden') sessionDetails.close();
    else sessionDetails.position();
  });

  function refresh() {
    const nextTitlebar = Array.from(document.querySelectorAll(mainTitlebar)).find(visible) ?? null;
    if (nextTitlebar !== titlebar) {
      closeCard();
      sessionDetails.close();
      resize.disconnect();
      titlebar = nextTitlebar;
      if (titlebar) resize.observe(titlebar);
      else host.remove();
    }
    if (titlebar) {
      const actions = titlebar.querySelector(':scope > .ms-auto');
      const anchor = actions ?? titlebar;
      if (host.parentElement !== anchor) {
        if (actions) actions.prepend(host);
        else anchor.append(host);
      }
    }
    const next = titlebar ? selectedThread() : null;
    if (next !== selected || !lastMetrics) {
      selected = next;
      revision += 1;
      lastMetrics = '';
      render(empty);
    }
  }

  const observer = new MutationObserver(() => {
    if (refreshTimer) return;
    refreshTimer = setTimeout(() => { refreshTimer = 0; refresh(); }, 45);
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true,
    attributeFilter: ['data-app-action-sidebar-thread-active', 'aria-current', threadAttribute,
      composerAttribute, 'hidden', 'inert', 'aria-hidden'] });

  const controller = {
    version,
    status() {
      refresh();
      return { mounted: Boolean(titlebar && host.closest(mainTitlebar) === titlebar), thread: selected, revision, version };
    },
    update(thread, updateRevision, metrics) {
      refresh();
      if (!selected || thread !== selected || updateRevision !== revision) return null;
      render(metrics);
      const barBounds = host.getBoundingClientRect();
      const headerBounds = titlebar.getBoundingClientRect();
      const displayed = Object.fromEntries(Array.from(strip.querySelectorAll('[data-value]'),
        value => [value.dataset.value, value.textContent]));
      return {
        insideTitlebar: host.closest(mainTitlebar) === titlebar && Boolean(visible(host)) &&
          barBounds.left >= headerBounds.left - 1 && barBounds.right <= headerBounds.right + 1 &&
          barBounds.top >= headerBounds.top - 1 && barBounds.bottom <= headerBounds.bottom + 1,
        thread: selected,
        metrics: displayed,
        detail: {
          context: Boolean(metrics.detail?.context),
          tokenUsage: Boolean(metrics.detail?.totals),
          quotaWindows: metrics.detail?.rate_limits?.windows.length ?? 0,
          turns: metrics.detail?.turn_count ?? 0,
          steps: metrics.detail?.step_count ?? 0,
        },
        version,
      };
    },
    dispose() {
      closeCard();
      sessionDetails.close();
      observer.disconnect();
      resize.disconnect();
      clearTimeout(refreshTimer);
      clearTimeout(hideTimer);
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', escape, true);
      host.remove();
      delete window[key];
    },
  };
  const initial = controller.status();
  previous?.dispose();
  window[key] = controller;
  return initial;
})()
