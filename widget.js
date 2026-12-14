(() => {
  'use strict';

  const key = Symbol.for('local.codex.titlebar.metrics.v1');
  const version = 27;
  const previous = window[key];
  if (previous?.version === version) return previous.status();

  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const mainTitlebar = '[data-app-shell-main-titlebar]';
  const threadAttribute = 'data-app-action-sidebar-thread-id';
  const sidebarSelection = `[${threadAttribute}][data-app-action-sidebar-thread-active="true"], ` +
    '[data-app-action-sidebar-thread-row][aria-current="page"]';
  const composerAttribute = 'data-above-composer-conversation-id';
  const isZh = /^zh(?:[-_]|$)/i.test(
    globalThis.__CODEX_MONITOR_LANG__ || navigator.languages?.[0] || navigator.language || ''
  );
  const t = (zh, en) => (isZh ? zh : en);
  const empty = { speed: null, ttft_ms: null, context_percent: null, speed_history: [] };
  const labels = {
    speed: t('生成速度', 'Speed'),
    ttft: t('首 token 延迟', 'TTFT'),
    context: t('上下文占用', 'Context'),
  };
  const ringCircumference = +(2 * Math.PI * 5.2).toFixed(2);

  const host = document.createElement('span');
  host.dataset.codexTitlebarMetrics = '';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      :host {
        --ct-speed: light-dark(#087451, #65d6a3);
        --ct-context: light-dark(#315fa8, #7aa7ff);
        --ct-warn: light-dark(#b26a00, #f0b44c);
        --ct-danger: light-dark(#c63632, #f06c68);
        --ct-ctx-tone: var(--ct-context);
        --ct-muted: color-mix(in srgb, currentColor 65%, transparent);
        --ct-rule: color-mix(in srgb, currentColor 13%, transparent);
        --ct-hover: color-mix(in srgb, currentColor 8.5%, transparent);
        --ct-fill: color-mix(in srgb, currentColor 4%, transparent);
        --ct-card: var(--color-bg-surface, light-dark(#ffffff, #1e2025));
        --ct-elevated: color-mix(in srgb, currentColor 3.5%, var(--ct-card));
        display: inline-flex; align-items: center; flex: 0 0 auto; margin-inline: 3px;
        pointer-events: auto; -webkit-app-region: no-drag; user-select: none; color: var(--color-text-primary, CanvasText);
        -webkit-font-smoothing: antialiased;
      }
      :host([data-narrow="hidden"]) { display: none }
      [hidden] { display: none !important }
      .strip { display: inline-flex; align-items: center; gap: 2px; height: 28px; box-sizing: border-box;
        padding: 2px 3px; border: 1px solid var(--ct-rule); border-radius: 999px; background: var(--ct-fill);
        transition: border-color 140ms ease-out, background-color 140ms ease-out; }
      .strip:hover { border-color: color-mix(in srgb, currentColor 20%, transparent); }
      .rule { width: 1px; height: 11px; background: var(--ct-rule); flex-shrink: 0; }
      .metric { display: inline-flex; align-items: center; gap: 5px; height: 22px; box-sizing: border-box;
        padding: 0 7px; margin: 0; border: 0; border-radius: 999px; background: transparent; color: inherit;
        white-space: nowrap; font-family: inherit; font-size: 12px; font-weight: 520; line-height: 1;
        font-variant-numeric: tabular-nums; cursor: pointer; -webkit-app-region: no-drag;
        transition: background-color 120ms ease-out, color 120ms ease-out; }
      .metric[aria-expanded="true"], .metric:hover { background: var(--ct-hover); }
      .metric:focus-visible { outline: 1px solid var(--ct-context); outline-offset: -1px; }
      .metric b { font-weight: 620; letter-spacing: -.01em; }
      .metric[data-metric="speed"] b { color: var(--ct-speed); }
      .metric[data-metric="context"] b { color: var(--ct-ctx-tone); }
      .metric[data-empty] b { color: var(--ct-muted); }
      .unit-label { color: var(--ct-muted); font-size: 10.5px; font-weight: 500; }
      :host([data-narrow="compact"]) .unit-label { display: none; }
      :host([data-narrow="compact"]) .metric { padding-inline: 5px; }
      .ring-svg { flex: 0 0 auto; width: 14px; height: 14px; transform: rotate(-90deg); }
      .ring-track { fill: none; stroke: color-mix(in srgb, currentColor 20%, transparent); stroke-width: 2; }
      .ring-fill { fill: none; stroke: var(--ct-ctx-tone); stroke-width: 2; stroke-linecap: round;
        transition: stroke-dashoffset 220ms ease-out, stroke 140ms ease-out; }
      .detail-trigger { width: 22px; padding: 0; justify-content: center; color: var(--ct-muted); }
      .detail-trigger::before { content: ''; width: 5px; height: 5px; border-right: 1.5px solid currentColor;
        border-bottom: 1.5px solid currentColor; transform: translateY(-1px) rotate(45deg); transition: transform 140ms ease-out; }
      .detail-trigger[aria-expanded="true"]::before { transform: translateY(2px) rotate(225deg); }
      aside { position: fixed; inset: auto; margin: 0; box-sizing: border-box; width: 252px;
        padding: 12px 14px; border: 1px solid var(--ct-rule); border-radius: 12px;
        background: var(--ct-card); color: var(--color-text-primary, CanvasText);
        box-shadow: 0 10px 28px rgb(0 0 0 / .26); font-family: inherit; font-size: 11px;
        font-variant-numeric: tabular-nums; -webkit-app-region: no-drag; }
      .card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .heading { display: block; color: var(--ct-muted); font-size: 11px; font-weight: 580; }
      .card-pill { font-size: 10px; font-weight: 550; color: var(--ct-muted); padding: 1px 6px;
        border-radius: 999px; background: var(--ct-fill); border: 1px solid var(--ct-rule); }
      .readout { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 40px; margin-block: 4px 3px; }
      .value { color: inherit; white-space: nowrap; font-size: 22px; font-weight: 660; letter-spacing: -.5px; }
      .value small { color: var(--ct-muted); font-size: 12px; letter-spacing: 0; font-weight: 510; }
      [data-mode="speed"] .value { color: var(--ct-speed); }
      [data-mode="context"] .value { color: var(--ct-ctx-tone); }
      canvas { display: block; width: 92px; height: 34px; color: var(--ct-speed); }
      .context-track { display: flex; height: 5px; margin-block: 3px 9px; background: var(--ct-rule); border-radius: 999px; overflow: hidden; }
      .context-cached { height: 100%; width: 0%; background: var(--ct-ctx-tone); transition: width 200ms ease-out; }
      .context-uncached { height: 100%; width: 0%; background: color-mix(in srgb, var(--ct-ctx-tone) 48%, var(--ct-muted)); transition: width 200ms ease-out; }
      .note { margin: 0; color: var(--ct-muted); font-size: 11px; line-height: 1.45; }
    </style>
    <div class="strip" role="group" aria-label="${t('当前聊天的性能指标', 'Current chat performance metrics')}">
      <button class="metric" data-metric="speed" type="button" aria-haspopup="dialog" aria-controls="ct-session-detail" aria-expanded="false"><b data-value="speed">—</b></button>
      <span class="rule" aria-hidden="true"></span>
      <button class="metric" data-metric="ttft" type="button" aria-haspopup="dialog" aria-controls="ct-session-detail" aria-expanded="false"><span class="unit-label">${t('首 token', 'TTFT')}</span><b data-value="ttft">—</b></button>
      <span class="rule" aria-hidden="true"></span>
      <button class="metric" data-metric="context" type="button" aria-haspopup="dialog" aria-controls="ct-session-detail" aria-expanded="false"><svg class="ring-svg" viewBox="0 0 14 14" aria-hidden="true"><circle class="ring-track" cx="7" cy="7" r="5.2"/><circle class="ring-fill" cx="7" cy="7" r="5.2" stroke-dasharray="${ringCircumference}" stroke-dashoffset="${ringCircumference}"/></svg><b data-value="context">—</b></button>
      <button class="metric detail-trigger" type="button" aria-label="${t('会话详情', 'Session details')}" aria-haspopup="dialog" aria-controls="ct-session-detail" aria-expanded="false"></button>
    </div>
    <aside id="ct-detail" popover="manual" role="region" aria-labelledby="ct-heading">
      <div class="card-head"><strong class="heading" id="ct-heading"></strong><span class="card-pill" hidden></span></div>
      <div class="readout"><strong class="value"><span></span><small></small></strong><canvas hidden aria-hidden="true"></canvas></div>
      <div class="context-track" aria-hidden="true" hidden><div class="context-cached"></div><div class="context-uncached"></div></div>
      <p class="note"></p>
    </aside>`;

  const strip = shadow.querySelector('.strip');
  const buttons = Array.from(strip.querySelectorAll('button[data-metric]'));
  const detailTrigger = strip.querySelector('.detail-trigger');
  const sessionDetails = createSessionDetails(shadow, detailTrigger, isZh);
  const card = shadow.querySelector('aside');
  const heading = card.querySelector('.heading');
  const cardPill = card.querySelector('.card-pill');
  const readout = card.querySelector('.value span');
  const unit = card.querySelector('.value small');
  const canvas = card.querySelector('canvas');
  const progress = card.querySelector('.context-track');
  const progressCached = card.querySelector('.context-cached');
  const progressUncached = card.querySelector('.context-uncached');
  const ringFill = strip.querySelector('.ring-fill');
  const note = shadow.querySelector('.note');
  let selected = null;
  let revision = 0;
  let titlebar = null;
  let refreshTimer = 0;
  let hideTimer = 0;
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

  function composerVisible(element) {
    return visible(element) || Boolean(element && !element.closest('[inert], [hidden], [aria-hidden="true"]') &&
      element.matches(':empty') && visible(element.parentElement));
  }

  function selectedThread() {
    const rows = Array.from(document.querySelectorAll(sidebarSelection)).filter(visible);
    const sidebarIds = new Set(rows.map(row => localId(row.getAttribute(threadAttribute) ??
      row.querySelector(`[${threadAttribute}]`)?.getAttribute(threadAttribute))).filter(Boolean));
    const composers = Array.from(document.querySelectorAll(`[${composerAttribute}]`)).filter(composerVisible);
    const composerIds = new Set(composers.map(element => localId(element.getAttribute(composerAttribute))).filter(Boolean));
    const responses = Array.from(document.querySelectorAll('[data-response-update-thread], [data-response-annotation-conversation]')).filter(visible);
    const responseIds = new Set(responses.map(element => localId(
      element.getAttribute('data-response-update-thread') ?? element.getAttribute('data-response-annotation-conversation'),
    )).filter(Boolean));
    const bodyIds = composerIds.size ? composerIds : responseIds;
    if (sidebarIds.size > 1 || bodyIds.size > 1) return null;
    const sidebarId = sidebarIds.values().next().value;
    const bodyId = bodyIds.values().next().value;
    if (sidebarId && bodyId && sidebarId !== bodyId) return null;
    return bodyId ?? sidebarId ?? null;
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
    const pct = Math.min(100, Math.max(0, metrics.context_percent ?? 0));
    const offset = +(ringCircumference * (1 - pct / 100)).toFixed(2);
    ringFill.style.strokeDashoffset = String(offset);
    host.style.setProperty('--ct-ctx-tone', pct >= 90 ? 'var(--ct-danger)' : pct >= 75 ? 'var(--ct-warn)' : 'var(--ct-context)');
    host.style.setProperty('--ct-used', `${pct}%`);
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
      cardPill.hidden = true;
      note.textContent = selected
        ? t('这条聊天暂无此项记录', 'No data for this chat yet')
        : t('打开聊天后查看读数', 'Open a chat to view metrics');
    } else if (metric === 'speed') {
      const avg = currentMetrics.detail?.avg_speed;
      cardPill.hidden = !Number.isFinite(avg);
      if (!cardPill.hidden) cardPill.textContent = t(`均值 ≈${avg.toFixed(1)}`, `Avg ≈${avg.toFixed(1)}`);
      note.textContent = t('按最近完成的输出估算', 'Estimated from recent completed output');
    } else if (metric === 'ttft') {
      const turns = currentMetrics.detail?.turn_count;
      cardPill.hidden = !turns;
      if (!cardPill.hidden) cardPill.textContent = t(`${turns} 轮`, `${turns} turns`);
      note.textContent = t('最近一次有记录的响应', 'Most recent recorded response');
    } else {
      const ctx = currentMetrics.detail?.context;
      const pct = Math.min(100, Math.max(0, currentMetrics.context_percent));
      const remaining = Math.max(0, 100 - Math.round(pct));
      const hasSplit = ctx && Number.isFinite(ctx.input) && ctx.window > 0;
      const cached = hasSplit && Number.isFinite(ctx.cached) ? Math.min(ctx.input, Math.max(0, ctx.cached)) : 0;
      const cachedPct = hasSplit ? Math.min(pct, 100 * cached / ctx.window) : 0;
      progressCached.style.width = `${cachedPct}%`;
      progressUncached.style.width = `${Math.max(0, pct - cachedPct)}%`;
      cardPill.hidden = !(hasSplit && Number.isFinite(ctx.cached) && ctx.input > 0);
      if (!cardPill.hidden) {
        const hit = Math.round((cached / ctx.input) * 100);
        cardPill.textContent = t(`缓存 ${hit}%`, `Cache ${hit}%`);
      }
      note.textContent = t(`剩余 ${remaining}% 的上下文空间`, `${remaining}% context remaining`);
    }
  }

  function closeCard() {
    if (card.matches(':popover-open')) card.hidePopover();
    activeButton = null;
  }

  function showCard(button) {
    if (!host.isConnected || !visible(host) || sessionDetails.isOpen()) return;
    activeButton = button;
    if (!card.matches(':popover-open')) card.showPopover();
    paintCard();
    const rect = button.getBoundingClientRect();
    const centered = (rect.left + rect.right - card.offsetWidth) / 2;
    card.style.left = `${Math.max(8, Math.min(centered, innerWidth - card.offsetWidth - 8))}px`;
    card.style.top = `${rect.bottom + 7}px`;
  }

  function scheduleClose() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(closeCard, 150);
  }

  function openDetails(button) {
    clearTimeout(hideTimer);
    closeCard();
    sessionDetails.open(button);
  }

  for (const button of buttons) {
    button.addEventListener('pointerenter', () => { clearTimeout(hideTimer); showCard(button); });
    button.addEventListener('pointerleave', scheduleClose);
    button.addEventListener('blur', scheduleClose);
    button.addEventListener('click', () => openDetails(button));
  }
  card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
  card.addEventListener('pointerleave', scheduleClose);
  detailTrigger.addEventListener('click', () => {
    if (sessionDetails.isOpen()) sessionDetails.close();
    else openDetails(detailTrigger);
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
      const actions = titlebar.querySelector(':scope > .ms-auto')
        ?? Array.from(titlebar.querySelectorAll('.ms-auto')).find(visible)
        ?? null;
      host.style.marginInlineStart = actions ? '' : 'auto';
      if (actions) {
        if (host.parentElement !== actions) actions.prepend(host);
      } else if (host.parentElement !== titlebar || host.nextElementSibling) {
        titlebar.append(host);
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
