(function () {
  'use strict';

  const API_PREFIX = '/sub-manager';
  const SESSION_KEY = 'cpa_ext_mgmt_key';
  let capturedKey = '';
  try { capturedKey = sessionStorage.getItem(SESSION_KEY) || ''; } catch (_) {}

  function rememberKey(token) {
    if (!token || typeof token !== 'string') return;
    const clean = token.trim();
    if (clean && clean !== capturedKey) {
      capturedKey = clean;
      try { sessionStorage.setItem(SESSION_KEY, clean); } catch (_) {}
    }
  }

  // Non-invasively capture CLIProxyAPI's logged-in management key from its own requests
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (typeof name === 'string' && name.toLowerCase() === 'authorization' && typeof value === 'string') {
      const m = value.match(/^Bearer\s+(.+)$/i);
      if (m) rememberKey(m[1]);
    }
    return origSetHeader.apply(this, arguments);
  };

  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if (url.includes('/management/') && init && init.headers) {
          let auth = '';
          if (init.headers instanceof Headers) {
            auth = init.headers.get('authorization') || '';
          } else if (Array.isArray(init.headers)) {
            const pair = init.headers.find(([k]) => String(k).toLowerCase() === 'authorization');
            if (pair) auth = pair[1];
          } else {
            for (const k of Object.keys(init.headers)) {
              if (k.toLowerCase() === 'authorization') auth = init.headers[k];
            }
          }
          const m = String(auth).match(/^Bearer\s+(.+)$/i);
          if (m) rememberKey(m[1]);
        }
      } catch (_) {}
      return origFetch.apply(this, arguments);
    };
  }

  const STYLES = `
    .cpa-ext-nav-btn {
      width: 100%;
      border: 0;
      background: transparent;
      text-align: left;
      font: inherit;
      cursor: pointer;
    }
    body.cpa-ext-view-open .sidebar .nav-item:not([data-cpa-ext-item]) {
      background: transparent !important;
      color: var(--text-secondary) !important;
      box-shadow: none !important;
    }
    body.cpa-ext-view-open .sidebar .nav-item:not([data-cpa-ext-item]):hover {
      background: var(--bg-hover) !important;
      color: var(--text-primary) !important;
    }
    body.cpa-ext-view-open .sidebar .nav-item[data-cpa-ext-item].active {
      background: var(--primary-10, rgba(59,130,246,0.12)) !important;
      color: var(--primary-color) !important;
    }
    body.cpa-ext-view-open main.main-content > :not(#cpa-ext-panel-root) {
      display: none !important;
    }
    #cpa-ext-panel-root {
      width: 100%;
      max-width: 1220px;
      margin: 0 auto;
      padding: 4px 0 44px;
      color: var(--text-primary);
    }
    .cpa-ext-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .cpa-ext-title {
      font-size: 22px;
      font-weight: 700;
      margin: 0 0 4px;
      color: var(--text-primary);
    }
    .cpa-ext-subtitle {
      font-size: 13px;
      color: var(--text-secondary);
      margin: 0;
    }
    .cpa-ext-actions, .cpa-ext-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .cpa-ext-seg {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      border-radius: 10px;
      background: var(--bg-tertiary, var(--bg-primary));
      border: 1px solid var(--border-secondary, var(--border-color));
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .cpa-ext-seg-btn {
      padding: 7px 14px;
      border-radius: 7px;
      border: 0;
      background: transparent;
      color: var(--text-secondary);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s;
    }
    .cpa-ext-seg-btn:hover { color: var(--text-primary); }
    .cpa-ext-seg-btn.active {
      background: var(--bg-secondary);
      color: var(--primary-color);
      font-weight: 600;
      box-shadow: var(--shadow, 0 1px 2px rgba(0,0,0,0.08));
    }
    .cpa-ext-btn, a.cpa-ext-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 13px;
      border-radius: var(--radius-md, 8px);
      border: 1px solid var(--border-color, var(--border-primary));
      background: var(--bg-secondary);
      color: var(--text-primary);
      font-size: 13px;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
    }
    .cpa-ext-btn:hover, a.cpa-ext-btn:hover {
      background: var(--bg-hover);
      border-color: var(--border-hover, var(--primary-color));
    }
    .cpa-ext-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .cpa-ext-btn-primary, a.cpa-ext-btn-primary {
      background: var(--primary-color);
      border-color: var(--primary-color);
      color: var(--primary-contrast, #fff);
    }
    .cpa-ext-btn-primary:hover, a.cpa-ext-btn-primary:hover {
      background: var(--primary-hover, var(--primary-color));
      border-color: var(--primary-hover, var(--primary-color));
      color: var(--primary-contrast, #fff);
    }
    .cpa-ext-btn-danger { color: var(--danger-color); border-color: var(--border-color); }
    .cpa-ext-btn-danger:hover { background: var(--bg-error-light, rgba(239,68,68,0.1)); border-color: var(--danger-color); }
    .cpa-ext-btn-sm { padding: 4px 10px; font-size: 12px; }
    .cpa-ext-card {
      background: var(--bg-secondary);
      border: 1px solid var(--border-color, var(--border-primary));
      border-radius: 12px;
      padding: 16px 18px;
      margin-bottom: 16px;
      box-shadow: var(--shadow, none);
    }
    .cpa-ext-card-title {
      font-size: 15px;
      font-weight: 600;
      margin: 0 0 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .cpa-ext-stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .cpa-ext-stat {
      background: var(--bg-secondary);
      border: 1px solid var(--border-color, var(--border-primary));
      border-radius: 10px;
      padding: 12px 14px;
    }
    .cpa-ext-stat-k { font-size: 12px; color: var(--text-secondary); }
    .cpa-ext-stat-v {
      font-size: 16px;
      font-weight: 700;
      margin-top: 4px;
      color: var(--text-primary);
      word-break: break-word;
    }
    .cpa-ext-group-bar, .cpa-ext-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
    .cpa-ext-chip {
      padding: 6px 12px;
      border-radius: 8px;
      border: 1px solid var(--border-color);
      background: var(--bg-tertiary, var(--bg-primary));
      color: var(--text-primary);
      font-size: 12.5px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .cpa-ext-chip:hover { border-color: var(--primary-color); }
    .cpa-ext-chip.active {
      background: var(--primary-10, rgba(59,130,246,0.12));
      border-color: var(--primary-color);
      color: var(--primary-color);
      font-weight: 600;
    }
    .cpa-ext-table-wrap { overflow-x: auto; }
    .cpa-ext-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .cpa-ext-table th, .cpa-ext-table td {
      text-align: left;
      padding: 10px 8px;
      border-bottom: 1px solid var(--border-secondary, var(--border-color));
      vertical-align: middle;
    }
    .cpa-ext-table th {
      color: var(--text-secondary);
      font-weight: 500;
      font-size: 12px;
      white-space: nowrap;
    }
    .cpa-ext-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 500;
      border: 1px solid var(--border-color);
      background: var(--bg-tertiary, var(--bg-primary));
      color: var(--text-secondary);
      white-space: nowrap;
    }
    .cpa-ext-badge-ok {
      background: var(--success-badge-bg, rgba(34,197,94,0.12));
      border-color: var(--success-badge-border, rgba(34,197,94,0.35));
      color: var(--success-badge-text, var(--success-color));
    }
    .cpa-ext-badge-warn {
      background: var(--warning-bg, rgba(245,158,11,0.12));
      border-color: var(--warning-border, rgba(245,158,11,0.35));
      color: var(--warning-text, var(--warning-color));
    }
    .cpa-ext-badge-err {
      background: var(--bg-error-light, rgba(239,68,68,0.12));
      border-color: var(--danger-color);
      color: var(--danger-color);
    }
    .cpa-ext-badge-primary {
      background: var(--primary-10, rgba(59,130,246,0.12));
      border-color: var(--primary-30, rgba(59,130,246,0.35));
      color: var(--primary-color);
    }
    .cpa-ext-input, .cpa-ext-select {
      background: var(--bg-primary);
      border: 1px solid var(--border-color);
      color: var(--text-primary);
      padding: 6px 10px;
      border-radius: var(--radius-md, 8px);
      font-size: 13px;
      min-width: 150px;
    }
    .cpa-ext-input:focus, .cpa-ext-select:focus { outline: none; border-color: var(--primary-color); }
    .cpa-ext-toast {
      padding: 10px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-size: 13px;
      display: none;
    }
    .cpa-ext-toast.ok {
      display: block;
      background: var(--success-badge-bg, rgba(34,197,94,0.12));
      border: 1px solid var(--success-badge-border, var(--success-color));
      color: var(--success-badge-text, var(--success-color));
    }
    .cpa-ext-toast.err {
      display: block;
      background: var(--bg-error-light, rgba(239,68,68,0.12));
      border: 1px solid var(--danger-color);
      color: var(--danger-color);
    }
    .cpa-ext-nodes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: 8px;
    }
    .cpa-ext-node {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border-secondary, var(--border-color));
      background: var(--bg-tertiary, var(--bg-primary));
      text-align: left;
      color: var(--text-primary);
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .cpa-ext-node:hover { border-color: var(--primary-color); background: var(--bg-hover); }
    .cpa-ext-node.selected {
      border-color: var(--primary-color);
      background: var(--primary-10, rgba(59,130,246,0.12));
    }
    .cpa-ext-node-name { font-size: 12.5px; font-weight: 600; word-break: break-word; }
    .cpa-ext-node-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: var(--text-secondary);
    }
    .cpa-ext-muted { font-size: 12px; color: var(--text-secondary); }
    .cpa-ext-codebox {
      position: relative;
      background: var(--bg-primary);
      border: 1px solid var(--border-secondary, var(--border-color));
      border-radius: 10px;
      padding: 12px 14px;
      margin-top: 8px;
      overflow-x: auto;
    }
    .cpa-ext-codebox pre {
      margin: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
      line-height: 1.55;
      color: var(--text-primary);
      white-space: pre-wrap;
      word-break: break-all;
    }
    .cpa-ext-code-copy { position: absolute; top: 8px; right: 8px; }
    .cpa-ext-subbox {
      margin-top: 10px;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--bg-tertiary, var(--bg-primary));
      border: 1px solid var(--border-secondary, var(--border-color));
    }
    .cpa-ext-kv {
      display: grid;
      grid-template-columns: 190px 1fr auto;
      gap: 8px 12px;
      align-items: center;
      font-size: 13px;
    }
    @media (max-width: 680px) { .cpa-ext-kv { grid-template-columns: 1fr; } }
    .cpa-ext-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      word-break: break-all;
    }
    .cpa-ext-model-pill {
      display: inline-flex;
      align-items: center;
      padding: 4px 9px;
      border-radius: 7px;
      border: 1px solid var(--border-color);
      background: var(--bg-tertiary, var(--bg-primary));
      color: var(--text-primary);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11.5px;
      cursor: pointer;
    }
    .cpa-ext-model-pill:hover { border-color: var(--primary-color); color: var(--primary-color); }
    .cpa-ext-method {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 6px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
    }
    .cpa-ext-method-post { background: rgba(16,185,129,0.15); color: #10b981; }
    .cpa-ext-method-get { background: rgba(59,130,246,0.15); color: #3b82f6; }
    .cpa-ext-bind-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 8px;
      margin: 10px 0;
    }
    .cpa-ext-bind-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 9px 11px;
      border-radius: 9px;
      border: 1px solid var(--border-color);
      background: var(--bg-secondary);
      cursor: pointer;
      font-size: 12.5px;
    }
    .cpa-ext-bind-item:hover { border-color: var(--primary-color); }
  `;

  let activeTab = null; // 'ext-accounts' | 'ext-proxies' | 'ext-docs' | null
  let proxySubTab = 'pool'; // 'pool' | 'subs' | 'nodes'
  let connTimer = null;

  function injectStyles() {
    if (document.getElementById('cpa-ext-styles')) return;
    const style = document.createElement('style');
    style.id = 'cpa-ext-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function fmtBytes(n) {
    const v = Number(n || 0);
    if (v < 1024) return v + ' B';
    if (v < 1048576) return (v / 1024).toFixed(1) + ' KB';
    return (v / 1048576).toFixed(2) + ' MB';
  }

  function maskKey(k) {
    const s = String(k || '');
    if (s.length <= 12) return s;
    return s.slice(0, 8) + '••••••••' + s.slice(-4);
  }

  function providerBadge(p) {
    const low = String(p || '').toLowerCase();
    if (low.includes('antigravity') || low.includes('gemini')) return `<span class="cpa-ext-badge cpa-ext-badge-primary">${esc(p)}</span>`;
    if (low.includes('codex') || low.includes('openai')) return `<span class="cpa-ext-badge cpa-ext-badge-ok">${esc(p)}</span>`;
    if (low.includes('claude')) return `<span class="cpa-ext-badge cpa-ext-badge-warn">${esc(p)}</span>`;
    return `<span class="cpa-ext-badge">${esc(p || 'unknown')}</span>`;
  }

  function delayBadge(d) {
    if (d == null) return '<span class="cpa-ext-badge">未测</span>';
    if (d === 0) return '<span class="cpa-ext-badge cpa-ext-badge-err">超时</span>';
    if (d < 300) return `<span class="cpa-ext-badge cpa-ext-badge-ok">${d} ms</span>`;
    if (d < 800) return `<span class="cpa-ext-badge cpa-ext-badge-warn">${d} ms</span>`;
    return `<span class="cpa-ext-badge cpa-ext-badge-err">${d} ms</span>`;
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制' + (label ? '：' + label : ''), true);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('已复制' + (label ? '：' + label : ''), true);
    }
  }

  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ 'X-Management-Key': capturedKey }, opts.headers || {});
    let body = opts.body;
    if (body && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const r = await fetch(API_PREFIX + path, Object.assign({}, opts, { headers, body }));
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error(data.error || ('HTTP ' + r.status));
      err.status = r.status;
      throw err;
    }
    return data;
  }

  async function cpaMgmtApi(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ Authorization: 'Bearer ' + capturedKey }, opts.headers || {});
    let body = opts.body;
    if (body && typeof body !== 'string') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const r = await fetch(path, Object.assign({}, opts, { headers, body }));
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error(data.error || data.message || ('HTTP ' + r.status));
      err.status = r.status;
      throw err;
    }
    return data;
  }

  function showToast(msg, ok) {
    const el = document.getElementById('cpa-ext-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'cpa-ext-toast ' + (ok === false ? 'err' : 'ok');
  }

  function stopConnPolling() {
    if (connTimer) { clearInterval(connTimer); connTimer = null; }
  }

  function closeExtView() {
    activeTab = null;
    stopConnPolling();
    document.body.classList.remove('cpa-ext-view-open');
    document.querySelectorAll('[data-cpa-ext-item]').forEach((el) => el.classList.remove('active'));
    const root = document.getElementById('cpa-ext-panel-root');
    if (root) root.remove();
  }

  function openExtView(tab) {
    activeTab = tab;
    stopConnPolling();
    document.body.classList.add('cpa-ext-view-open');
    const aside = document.querySelector('aside.sidebar.open');
    if (aside) {
      const backdrop = document.querySelector('.sidebar-backdrop, [class*="backdrop"]');
      if (backdrop && typeof backdrop.click === 'function') backdrop.click();
    }
    updateSidebarActive();
    renderPanel();
  }

  function updateSidebarActive() {
    document.querySelectorAll('[data-cpa-ext-item]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-cpa-ext-item') === activeTab);
    });
  }

  function renderAuthFallback(root) {
    root.innerHTML = `
      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">需要确认管理密钥</div>
        <p class="cpa-ext-muted" style="margin:0 0 12px">首次打开若未自动捕获当前会话密钥，请输入与本后台相同的管理密钥（或先点击一次左侧「仪表盘」再切回即可自动同步）。</p>
        <div class="cpa-ext-row">
          <input type="password" id="cpa-ext-key-input" class="cpa-ext-input" style="flex:1" placeholder="输入 CLIProxyAPI 管理密钥">
          <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-ext-key-save">确认解锁</button>
        </div>
      </div>
    `;
    const btn = document.getElementById('cpa-ext-key-save');
    if (btn) {
      btn.onclick = () => {
        const v = (document.getElementById('cpa-ext-key-input').value || '').trim();
        if (!v) return;
        rememberKey(v);
        renderPanel();
      };
    }
  }

  /* ========================== 1. 账号管理（支持直接下拉分配不同代理） ========================== */
  async function renderAccountsTab(root) {
    root.innerHTML = `
      <div class="cpa-ext-header">
        <div>
          <h1 class="cpa-ext-title">账号管理</h1>
          <p class="cpa-ext-subtitle">管理多渠道 OAuth 账号、为不同账号直接下拉分配独立代理出口，并一键实测模型连通性</p>
        </div>
        <div class="cpa-ext-actions">
          <button class="cpa-ext-btn" id="cpa-acc-goto-proxies">前往代理管理</button>
          <button class="cpa-ext-btn" id="cpa-acc-refresh">刷新列表</button>
          <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-acc-toggle-oauth">+ OAuth 添加账号</button>
        </div>
      </div>
      <div id="cpa-ext-toast" class="cpa-ext-toast"></div>

      <div class="cpa-ext-card" id="cpa-acc-oauth-box" style="display:none">
        <div class="cpa-ext-card-title">
          <span>OAuth 授权添加新账号</span>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-acc-oauth-close">收起</button>
        </div>
        <div class="cpa-ext-row" style="margin-bottom:10px">
          <select id="cpa-oauth-provider" class="cpa-ext-select">
            <option value="antigravity">Antigravity (Google / Gemini & Claude)</option>
            <option value="gemini-cli">Gemini CLI (Google OAuth)</option>
            <option value="codex">Codex (OpenAI ChatGPT)</option>
            <option value="claude">Claude (Anthropic)</option>
            <option value="copilot">GitHub Copilot</option>
          </select>
          <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-oauth-start">1. 生成授权链接</button>
          <a class="cpa-ext-btn" id="cpa-oauth-open" href="#" target="_blank" style="display:none">2. 打开浏览器授权</a>
          <button class="cpa-ext-btn" id="cpa-oauth-copy" style="display:none">复制授权链接</button>
        </div>
        <div id="cpa-oauth-cb-area" style="display:none">
          <div class="cpa-ext-muted" style="margin-bottom:6px">浏览器完成登录后，即使页面提示无法访问 <code>127.0.0.1</code>，也请复制地址栏完整回调 URL 粘贴到下方：</div>
          <div class="cpa-ext-row">
            <input type="text" id="cpa-oauth-cb-url" class="cpa-ext-input" style="flex:1" placeholder="粘贴完整回调 URL（如 http://127.0.0.1:.../callback?code=...&state=...）">
            <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-oauth-submit">3. 提交回调并添加</button>
          </div>
        </div>
      </div>

      <div class="cpa-ext-stats">
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">账号总数</div><div class="cpa-ext-stat-v" id="cpa-acc-total">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">活跃可用</div><div class="cpa-ext-stat-v" id="cpa-acc-active" style="color:var(--success-color)">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">已指定独立代理</div><div class="cpa-ext-stat-v" id="cpa-acc-dedicated">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">全局默认出站节点</div><div class="cpa-ext-stat-v" id="cpa-acc-leaf" style="font-size:13px">-</div></div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-row" style="justify-content:space-between;margin-bottom:12px">
          <div class="cpa-ext-tabs" id="cpa-acc-filters"></div>
          <input type="text" id="cpa-acc-search" class="cpa-ext-input" placeholder="搜索邮箱 / 渠道 / 项目 ID..." style="max-width:260px">
        </div>
        <div class="cpa-ext-table-wrap">
          <table class="cpa-ext-table">
            <thead>
              <tr>
                <th>账号 / 渠道</th>
                <th>状态与请求</th>
                <th>专属代理出口（下拉直接分配）</th>
                <th>可用模型</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="cpa-acc-rows"><tr><td colspan="5" class="cpa-ext-muted">加载中...</td></tr></tbody>
          </table>
        </div>
      </div>
    `;

    let allAccounts = [];
    let proxyChoices = [];
    let currentFilter = 'all';
    let currentLeaf = '';
    let globalProxy = '';
    let expandedModels = new Set();
    let activeTestRow = null;
    let activeCustomProxyRow = null;
    let lastOAuthUrl = '';

    document.getElementById('cpa-acc-goto-proxies').onclick = () => { proxySubTab = 'pool'; openExtView('ext-proxies'); };
    const oauthBox = document.getElementById('cpa-acc-oauth-box');
    document.getElementById('cpa-acc-toggle-oauth').onclick = () => {
      oauthBox.style.display = oauthBox.style.display === 'none' ? 'block' : 'none';
    };
    document.getElementById('cpa-acc-oauth-close').onclick = () => { oauthBox.style.display = 'none'; };

    document.getElementById('cpa-oauth-start').onclick = async () => {
      const prov = document.getElementById('cpa-oauth-provider').value;
      try {
        const res = await cpaMgmtApi('/v8/management/oauth/auth-url?provider=' + encodeURIComponent(prov) + '&is_webui=true');
        const url = res.url || res.auth_url || '';
        if (!url) throw new Error('未返回授权链接');
        lastOAuthUrl = url;
        const a = document.getElementById('cpa-oauth-open');
        a.href = url;
        a.style.display = 'inline-flex';
        document.getElementById('cpa-oauth-copy').style.display = 'inline-flex';
        document.getElementById('cpa-oauth-cb-area').style.display = 'block';
        showToast('已生成 ' + prov + ' 授权链接，请在新窗口完成登录并粘贴回调 URL', true);
      } catch (e) { showToast('生成授权链接失败：' + e.message, false); }
    };
    document.getElementById('cpa-oauth-copy').onclick = () => copyText(lastOAuthUrl, '授权链接');
    document.getElementById('cpa-oauth-submit').onclick = async () => {
      const prov = document.getElementById('cpa-oauth-provider').value;
      const cb = (document.getElementById('cpa-oauth-cb-url').value || '').trim();
      if (!cb) return showToast('请先粘贴完整回调 URL', false);
      try {
        await cpaMgmtApi('/v8/management/oauth/callback', {
          method: 'POST',
          body: { provider: prov, redirect_url: cb },
        });
        document.getElementById('cpa-oauth-cb-url').value = '';
        showToast('回调已提交，正在刷新账号列表...', true);
        setTimeout(() => load(true), 1200);
      } catch (e) { showToast('提交回调失败：' + e.message, false); }
    };

    function defaultProtocolFor(model) {
      const m = String(model || '').toLowerCase();
      if (m.includes('gemini')) return 'gemini';
      if (m.includes('claude')) return 'claude';
      return 'openai';
    }

    function proxyLabelFor(url) {
      if (!url) return '继承全局';
      const hit = proxyChoices.find((p) => p.url === url);
      return hit ? hit.label : url;
    }

    function renderTable() {
      const q = (document.getElementById('cpa-acc-search').value || '').trim().toLowerCase();
      const filtered = allAccounts.filter((a) => {
        if (currentFilter !== 'all' && a.provider !== currentFilter) return false;
        if (q) {
          const hay = `${a.account} ${a.email} ${a.label} ${a.provider} ${a.project_id} ${a.name}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const tb = document.getElementById('cpa-acc-rows');
      if (!filtered.length) {
        tb.innerHTML = '<tr><td colspan="5" class="cpa-ext-muted">无匹配账号</td></tr>';
        return;
      }
      tb.innerHTML = '';

      filtered.forEach((a) => {
        const statusBadge = a.disabled
          ? '<span class="cpa-ext-badge">已禁用</span>'
          : (a.unavailable
            ? '<span class="cpa-ext-badge cpa-ext-badge-err">不可用</span>'
            : (a.cooldowns && a.cooldowns.length
              ? `<span class="cpa-ext-badge cpa-ext-badge-warn">冷却(${a.cooldowns.length})</span>`
              : '<span class="cpa-ext-badge cpa-ext-badge-ok">活跃</span>'));

        const curPx = (a.proxy_url || '').trim();
        const isKnown = !curPx || proxyChoices.some((p) => p.url === curPx);
        const optionsHtml = [
          `<option value="" ${!curPx ? 'selected' : ''}>🌐 继承全局（默认 ${esc(currentLeaf || globalProxy || 'jp-proxy')}）</option>`,
          ...proxyChoices.map((p) => {
            const loc = p.test && p.test.ok && p.test.country ? ` [${p.test.country}]` : '';
            const sel = curPx === p.url ? 'selected' : '';
            return `<option value="${esc(p.url)}" ${sel}>${esc(p.label)}${esc(loc)}</option>`;
          }),
          ...(!isKnown ? [`<option value="${esc(curPx)}" selected>自定义：${esc(curPx)}</option>`] : []),
        ].join('');

        const matchedChoice = proxyChoices.find((p) => p.url === curPx);
        const subHint = curPx
          ? (matchedChoice && matchedChoice.leaf ? `出站：${matchedChoice.leaf}` : curPx)
          : `跟随全局：${currentLeaf || globalProxy || 'jp-proxy'}`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              ${providerBadge(a.provider)}
              <strong>${esc(a.account)}</strong>
            </div>
            <div class="cpa-ext-muted cpa-ext-mono" style="margin-top:3px">${esc(a.project_id ? 'Project: ' + a.project_id : a.name)}</div>
          </td>
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              ${statusBadge}
              <span class="cpa-ext-badge">成功 ${a.success} / 失败 ${a.failed}</span>
            </div>
          </td>
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              <select class="cpa-ext-select" data-px-sel="1" style="max-width:270px;min-width:210px">${optionsHtml}</select>
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="custom-px" title="手动输入自定义代理地址">手填</button>
            </div>
            <div class="cpa-ext-muted" style="margin-top:3px">${esc(subHint)}</div>
          </td>
          <td>
            <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="models">${a.models.length} 个模型 ${expandedModels.has(a.name) ? '▲' : '▼'}</button>
          </td>
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              <button class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-btn-primary" data-act="test">测试</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="toggle">${a.disabled ? '启用' : '禁用'}</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-btn-danger" data-act="delete">删除</button>
            </div>
          </td>
        `;

        tr.querySelector('[data-px-sel]').onchange = async (ev) => {
          const nextUrl = ev.target.value;
          try {
            await cpaMgmtApi('/v0/management/auth-files/fields', {
              method: 'PATCH',
              body: { name: a.name, proxy_url: nextUrl },
            });
            showToast(`已将「${a.account}」代理切换为：${proxyLabelFor(nextUrl)}`, true);
            await load(false);
          } catch (e) {
            showToast('切换代理失败：' + e.message, false);
            await load(false);
          }
        };
        tr.querySelector('[data-act="custom-px"]').onclick = () => {
          activeCustomProxyRow = activeCustomProxyRow === a.name ? null : a.name;
          renderTable();
        };
        tr.querySelector('[data-act="models"]').onclick = () => {
          if (expandedModels.has(a.name)) expandedModels.delete(a.name);
          else expandedModels.add(a.name);
          renderTable();
        };
        tr.querySelector('[data-act="test"]').onclick = () => {
          activeTestRow = activeTestRow === a.name ? null : a.name;
          renderTable();
        };
        tr.querySelector('[data-act="toggle"]').onclick = async () => {
          try {
            await cpaMgmtApi('/v0/management/auth-files/status', {
              method: 'PATCH',
              body: { name: a.name, auth_index: a.auth_index, disabled: !a.disabled },
            });
            showToast((a.disabled ? '已启用账号：' : '已禁用账号：') + a.account, true);
            await load(false);
          } catch (e) { showToast(e.message, false); }
        };
        tr.querySelector('[data-act="delete"]').onclick = async () => {
          if (!confirm('确认删除账号凭据「' + a.account + '」？此操作不可撤销。')) return;
          try {
            await cpaMgmtApi('/v0/management/auth-files?name=' + encodeURIComponent(a.name), { method: 'DELETE' });
            showToast('已删除账号：' + a.account, true);
            await load(false);
          } catch (e) { showToast(e.message, false); }
        };
        tb.appendChild(tr);

        if (expandedModels.has(a.name) || activeTestRow === a.name || activeCustomProxyRow === a.name) {
          const dtr = document.createElement('tr');
          const dtd = document.createElement('td');
          dtd.colSpan = 5;
          dtd.style.paddingTop = '0';

          if (activeTestRow === a.name) {
            const preferred = a.models.find((m) => m.includes('gemini-3.5-flash-lite')) || a.models.find((m) => m.includes('gemini')) || a.models[0] || 'gemini-3.5-flash-lite';
            const testBox = document.createElement('div');
            testBox.className = 'cpa-ext-subbox';
            testBox.innerHTML = `
              <div class="cpa-ext-row" style="margin-bottom:8px">
                <strong>在线连通性测试（${esc(a.account)}）</strong>
                <select class="cpa-ext-select" data-sel="model" style="max-width:260px">
                  ${(a.models.length ? a.models : ['gemini-3.5-flash-lite']).map((m) => `<option value="${esc(m)}" ${m === preferred ? 'selected' : ''}>${esc(m)}</option>`).join('')}
                </select>
                <span class="cpa-ext-badge">仅验证此账号</span>
                <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" data-run="test">发送真实请求</button>
              </div>
              <div class="cpa-ext-muted" data-out="res">使用此账号及其代理发送最小推理请求，显示验证结果、耗时和出口节点。</div>
            `;
            const selM = testBox.querySelector('[data-sel="model"]');
            testBox.querySelector('[data-run="test"]').onclick = async (ev) => {
              const btn = ev.currentTarget;
              const out = testBox.querySelector('[data-out="res"]');
              btn.disabled = true;
              btn.textContent = '测试中...';
              out.textContent = '正在发送请求，请稍候...';
              try {
                const res = await api('/api/test-model', {
                  method: 'POST',
                  body: { model: selM.value, name: a.name, auth_index: a.auth_index },
                });
                if (res.ok) {
                  out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-ok">HTTP ${res.status}</span> 耗时 <strong>${res.latency_ms} ms</strong> · 回复：<strong>${esc(res.reply || '(空)')}</strong>`;
                } else {
                  out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-err">HTTP ${res.status}</span> 耗时 ${res.latency_ms} ms · 错误：${esc(res.error)}`;
                }
                const route = res.egress_node || res.proxy_url || '直连';
                out.innerHTML += `<div class="cpa-ext-muted" style="margin-top:6px">代理出口：${esc(route)}</div>`;
              } catch (e) {
                out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-err">异常</span> ${esc(e.message)}`;
              } finally {
                btn.disabled = false;
                btn.textContent = '发送真实请求';
              }
            };
            dtd.appendChild(testBox);
          }

          if (activeCustomProxyRow === a.name) {
            const pbox = document.createElement('div');
            pbox.className = 'cpa-ext-subbox';
            pbox.innerHTML = `
              <div class="cpa-ext-row">
                <strong>手动输入自定义代理 URL</strong>
                <input type="text" class="cpa-ext-input" data-inp="px" value="${esc(curPx)}" placeholder="例如 http://192.168.0.x:7890 或 socks5://user:pass@host:port（留空继承全局）" style="flex:1">
                <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" data-save="px">保存</button>
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-clear="px">恢复继承全局</button>
              </div>
            `;
            pbox.querySelector('[data-save="px"]').onclick = async () => {
              const v = (pbox.querySelector('[data-inp="px"]').value || '').trim();
              try {
                await cpaMgmtApi('/v0/management/auth-files/fields', { method: 'PATCH', body: { name: a.name, proxy_url: v } });
                showToast('已更新代理：' + a.account, true);
                activeCustomProxyRow = null;
                await load(false);
              } catch (e) { showToast(e.message, false); }
            };
            pbox.querySelector('[data-clear="px"]').onclick = async () => {
              try {
                await cpaMgmtApi('/v0/management/auth-files/fields', { method: 'PATCH', body: { name: a.name, proxy_url: '' } });
                showToast('已恢复继承全局代理：' + a.account, true);
                activeCustomProxyRow = null;
                await load(false);
              } catch (e) { showToast(e.message, false); }
            };
            dtd.appendChild(pbox);
          }

          if (expandedModels.has(a.name)) {
            const mbox = document.createElement('div');
            mbox.className = 'cpa-ext-subbox';
            mbox.innerHTML = `
              <div class="cpa-ext-muted" style="margin-bottom:8px">点击任意模型 ID 一键复制（共 ${a.models.length} 个）：</div>
              <div class="cpa-ext-row" style="gap:6px">
                ${a.models.map((m) => `<button type="button" class="cpa-ext-model-pill" data-copy-m="${esc(m)}">${esc(m)}</button>`).join('') || '<span class="cpa-ext-muted">无模型</span>'}
              </div>
            `;
            mbox.querySelectorAll('[data-copy-m]').forEach((b) => {
              b.onclick = () => copyText(b.getAttribute('data-copy-m'), b.getAttribute('data-copy-m'));
            });
            dtd.appendChild(mbox);
          }

          dtr.appendChild(dtd);
          tb.appendChild(dtr);
        }
      });
    }

    async function load(triggerRefresh) {
      if (triggerRefresh) {
        try { await cpaMgmtApi('/v0/management/auth-files/refresh', { method: 'POST' }); } catch (_) {}
      }
      const d = await api('/api/accounts-summary');
      allAccounts = d.accounts || [];
      proxyChoices = d.proxy_choices || [];
      currentLeaf = d.current_leaf || '';
      globalProxy = d.global_proxy || '';

      const activeCnt = allAccounts.filter((a) => !a.disabled && !a.unavailable).length;
      const dedicatedCnt = allAccounts.filter((a) => (a.proxy_url || '').trim() !== '').length;
      document.getElementById('cpa-acc-total').textContent = String(allAccounts.length);
      document.getElementById('cpa-acc-active').textContent = String(activeCnt);
      document.getElementById('cpa-acc-dedicated').textContent = `${dedicatedCnt} / ${allAccounts.length}`;
      document.getElementById('cpa-acc-leaf').textContent = currentLeaf || globalProxy || '-';

      const providers = Array.from(new Set(allAccounts.map((a) => a.provider).filter(Boolean)));
      const fbar = document.getElementById('cpa-acc-filters');
      fbar.innerHTML = '';
      [['all', '全部 (' + allAccounts.length + ')'], ...providers.map((p) => [p, p + ' (' + allAccounts.filter((a) => a.provider === p).length + ')'])].forEach(([val, lbl]) => {
        const b = document.createElement('button');
        b.className = 'cpa-ext-chip' + (currentFilter === val ? ' active' : '');
        b.textContent = lbl;
        b.onclick = () => {
          currentFilter = val;
          fbar.querySelectorAll('.cpa-ext-chip').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          renderTable();
        };
        fbar.appendChild(b);
      });

      renderTable();
    }

    document.getElementById('cpa-acc-search').oninput = renderTable;
    document.getElementById('cpa-acc-refresh').onclick = () => load(true).then(() => showToast('账号列表已刷新', true)).catch((e) => showToast(e.message, false));

    try {
      await load(false);
    } catch (e) {
      if (e.status === 401) return renderAuthFallback(root);
      showToast(e.message, false);
    }
  }

  /* ========================== 2. 代理管理（整合：代理池与账号绑定 | 订阅导入与分组 | 节点测速与实时连接） ========================== */
  async function renderProxiesHub(root) {
    stopConnPolling();
    root.innerHTML = `
      <div class="cpa-ext-header">
        <div>
          <h1 class="cpa-ext-title">代理管理</h1>
          <p class="cpa-ext-subtitle">参考 Codex2API 代理池：每个订阅分组自动生成专属代理入口，支持添加外部代理、检测真实出口 IP 与按账号独立绑定</p>
        </div>
      </div>
      <div class="cpa-ext-seg" id="cpa-px-seg">
        <button class="cpa-ext-seg-btn ${proxySubTab === 'pool' ? 'active' : ''}" data-stab="pool">代理池与账号绑定</button>
        <button class="cpa-ext-seg-btn ${proxySubTab === 'subs' ? 'active' : ''}" data-stab="subs">订阅导入与分组</button>
        <button class="cpa-ext-seg-btn ${proxySubTab === 'nodes' ? 'active' : ''}" data-stab="nodes">节点测速与实时连接</button>
      </div>
      <div id="cpa-ext-toast" class="cpa-ext-toast"></div>
      <div id="cpa-px-body"></div>
    `;

    root.querySelectorAll('[data-stab]').forEach((b) => {
      b.onclick = () => {
        proxySubTab = b.getAttribute('data-stab');
        renderProxiesHub(root);
      };
    });

    const body = document.getElementById('cpa-px-body');
    if (proxySubTab === 'pool') await renderProxyPoolSubtab(body, root);
    else if (proxySubTab === 'subs') await renderSubsSubtab(body, root);
    else await renderNodesSubtab(body, root);
  }

  async function renderProxyPoolSubtab(container, root) {
    container.innerHTML = `
      <div class="cpa-ext-stats">
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">托管代理入口</div><div class="cpa-ext-stat-v" id="px-stat-total">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">已测通入口</div><div class="cpa-ext-stat-v" id="px-stat-ok" style="color:var(--success-color)">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">独立绑定账号数</div><div class="cpa-ext-stat-v" id="px-stat-bound">-</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">当前全局默认代理</div><div class="cpa-ext-stat-v" id="px-stat-global" style="font-size:13px">-</div></div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>代理列表（订阅分组专属入口 + 自定义外部代理）</span>
          <div class="cpa-ext-actions">
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="px-refresh">刷新</button>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="px-test-all">一键检测全部出口</button>
            <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" id="px-toggle-add">+ 添加外部代理</button>
          </div>
        </div>

        <div id="px-add-box" class="cpa-ext-subbox" style="display:none;margin-top:0;margin-bottom:14px">
          <div class="cpa-ext-row" style="margin-bottom:8px">
            <input type="text" id="px-add-label" class="cpa-ext-input" placeholder="名称备注（如：日本家宽代理）" style="max-width:220px">
            <input type="text" id="px-add-url" class="cpa-ext-input" placeholder="代理地址（http://、https:// 或 socks5://...）" style="flex:1">
          </div>
          <div class="cpa-ext-row">
            <input type="text" id="px-add-note" class="cpa-ext-input" placeholder="可选说明（如：仅用于 Antigravity 账号）" style="flex:1">
            <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" id="px-add-save">保存代理</button>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="px-add-cancel">取消</button>
          </div>
          <div class="cpa-ext-muted" style="margin-top:6px">提示：外部代理供 Docker 内 CLIProxyAPI 访问，请填写宿主机局域网 IP（如 <code>http://192.168.0.x:7890</code>）或公网代理地址，勿填容器内无法访问的 <code>127.0.0.1</code>。</div>
        </div>

        <div class="cpa-ext-table-wrap">
          <table class="cpa-ext-table">
            <thead>
              <tr>
                <th>代理名称 / 出站节点</th>
                <th>代理地址</th>
                <th>出口检测（地区 / IP / 延迟）</th>
                <th>已绑定账号</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="px-rows"><tr><td colspan="5" class="cpa-ext-muted">加载中...</td></tr></tbody>
          </table>
        </div>
      </div>
    `;

    let proxies = [];
    let accounts = [];
    let bindingProxyId = null;
    let editingProxyId = null;

    const addBox = document.getElementById('px-add-box');
    document.getElementById('px-toggle-add').onclick = () => { addBox.style.display = addBox.style.display === 'none' ? 'block' : 'none'; };
    document.getElementById('px-add-cancel').onclick = () => { addBox.style.display = 'none'; };
    document.getElementById('px-add-save').onclick = async () => {
      const label = (document.getElementById('px-add-label').value || '').trim();
      const url = (document.getElementById('px-add-url').value || '').trim();
      const note = (document.getElementById('px-add-note').value || '').trim();
      if (!url) return showToast('请填写代理地址', false);
      try {
        await api('/api/proxies', { method: 'POST', body: { label, url, note } });
        document.getElementById('px-add-label').value = '';
        document.getElementById('px-add-url').value = '';
        document.getElementById('px-add-note').value = '';
        addBox.style.display = 'none';
        showToast('已添加外部代理，可点击「检测出口」验证', true);
        await load();
      } catch (e) { showToast(e.message, false); }
    };

    function kindBadge(p) {
      if (p.is_global) return '<span class="cpa-ext-badge cpa-ext-badge-primary">全局默认</span>';
      if (p.kind === 'subscription_group') return '<span class="cpa-ext-badge cpa-ext-badge-ok">订阅专属端口</span>';
      if (p.kind === 'custom') return '<span class="cpa-ext-badge cpa-ext-badge-warn">自定义代理</span>';
      return '<span class="cpa-ext-badge">内置入口</span>';
    }

    function testView(t) {
      if (!t) return '<span class="cpa-ext-badge">未检测</span>';
      if (!t.ok) return `<span class="cpa-ext-badge cpa-ext-badge-err">不可达</span><div class="cpa-ext-muted">${esc((t.error || '').slice(0, 60))}</div>`;
      return `
        <div class="cpa-ext-row" style="gap:5px">
          <span class="cpa-ext-badge cpa-ext-badge-ok">${esc(t.country || '?')}${t.colo ? ' · ' + esc(t.colo) : ''}</span>
          ${delayBadge(t.latency_ms)}
          ${t.google_ok ? '<span class="cpa-ext-badge cpa-ext-badge-ok">Google ✓</span>' : '<span class="cpa-ext-badge cpa-ext-badge-warn">Google ?</span>'}
        </div>
        <div class="cpa-ext-muted cpa-ext-mono" style="margin-top:3px">${esc(t.ip || '-')}</div>
      `;
    }

    function renderTable() {
      const tb = document.getElementById('px-rows');
      tb.innerHTML = '';
      proxies.forEach((p) => {
        const boundHtml = p.bound_accounts && p.bound_accounts.length
          ? p.bound_accounts.map((b) => `<span class="cpa-ext-badge ${b.mode === 'explicit' ? 'cpa-ext-badge-primary' : ''}" title="${b.mode === 'explicit' ? '独立绑定' : '继承全局'}">${esc(b.provider)}: ${esc(b.account)}${b.mode === 'explicit' ? ' ★' : ''}</span>`).join(' ')
          : '<span class="cpa-ext-muted">无绑定</span>';

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              ${kindBadge(p)}
              <strong>${esc(p.label)}</strong>
            </div>
            <div class="cpa-ext-muted" style="margin-top:3px">${esc(p.leaf ? '当前出站：' + p.leaf : (p.note || ''))}</div>
          </td>
          <td>
            <div class="cpa-ext-mono">${esc(p.url_masked)}</div>
            <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="copy" style="margin-top:4px">复制地址</button>
          </td>
          <td>${testView(p.test)}</td>
          <td><div class="cpa-ext-row" style="gap:4px">${boundHtml}</div></td>
          <td>
            <div class="cpa-ext-row" style="gap:6px">
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="test">检测出口</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-btn-primary" data-act="bind">绑定账号</button>
              ${!p.is_global ? '<button class="cpa-ext-btn cpa-ext-btn-sm" data-act="global">设为全局</button>' : ''}
              ${p.editable ? '<button class="cpa-ext-btn cpa-ext-btn-sm" data-act="edit">编辑</button><button class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-btn-danger" data-act="delete">删除</button>' : ''}
            </div>
          </td>
        `;

        tr.querySelector('[data-act="copy"]').onclick = () => copyText(p.url, p.label);
        tr.querySelector('[data-act="test"]').onclick = async (ev) => {
          const btn = ev.currentTarget;
          btn.disabled = true;
          btn.textContent = '检测中...';
          try {
            const r = await api('/api/proxies/test', { method: 'POST', body: { url: p.url } });
            const res = (r.results || {})[p.url];
            if (res && res.ok) showToast(`${p.label} 检测通过：${res.country} / ${res.ip} (${res.latency_ms} ms)`, true);
            else showToast(`${p.label} 检测失败：${(res && res.error) || '未知错误'}`, false);
            await load();
          } catch (e) {
            showToast(e.message, false);
            btn.disabled = false;
            btn.textContent = '检测出口';
          }
        };
        tr.querySelector('[data-act="bind"]').onclick = () => {
          bindingProxyId = bindingProxyId === p.id ? null : p.id;
          editingProxyId = null;
          renderTable();
        };
        const gBtn = tr.querySelector('[data-act="global"]');
        if (gBtn) {
          gBtn.onclick = async () => {
            try {
              await api('/api/proxies/set-global', { method: 'POST', body: { proxy_url: p.url } });
              showToast('已将全局默认代理切换为：' + p.label, true);
              await load();
            } catch (e) { showToast(e.message, false); }
          };
        }
        const eBtn = tr.querySelector('[data-act="edit"]');
        if (eBtn) {
          eBtn.onclick = () => {
            editingProxyId = editingProxyId === p.id ? null : p.id;
            bindingProxyId = null;
            renderTable();
          };
        }
        const dBtn = tr.querySelector('[data-act="delete"]');
        if (dBtn) {
          dBtn.onclick = async () => {
            if (!confirm('确认删除自定义代理「' + p.label + '」？')) return;
            try {
              await api('/api/proxies/' + encodeURIComponent(p.id), { method: 'DELETE' });
              showToast('已删除自定义代理：' + p.label, true);
              await load();
            } catch (e) { showToast(e.message, false); }
          };
        }
        tb.appendChild(tr);

        if (bindingProxyId === p.id) {
          const btr = document.createElement('tr');
          const btd = document.createElement('td');
          btd.colSpan = 5;
          btd.style.paddingTop = '0';
          const box = document.createElement('div');
          box.className = 'cpa-ext-subbox';
          box.innerHTML = `
            <div class="cpa-ext-row" style="justify-content:space-between">
              <strong>为代理「${esc(p.label)}」勾选要独立绑定的账号</strong>
              <span class="cpa-ext-muted">勾选 = 强制走此代理；取消勾选 = 恢复继承全局代理</span>
            </div>
            <div class="cpa-ext-bind-grid">
              ${accounts.map((a) => {
                const ap = (a.proxy_url || '').trim();
                const isThis = ap === p.url;
                const stateHint = isThis
                  ? '<span class="cpa-ext-badge cpa-ext-badge-primary">已绑本代理</span>'
                  : (ap ? `<span class="cpa-ext-badge cpa-ext-badge-warn">当前绑其他代理</span>` : '<span class="cpa-ext-badge">当前继承全局</span>');
                return `
                  <label class="cpa-ext-bind-item">
                    <input type="checkbox" data-bind-acc="${esc(a.name)}" ${isThis ? 'checked' : ''} style="margin-top:3px">
                    <div>
                      <div>${providerBadge(a.provider)} <strong>${esc(a.account)}</strong></div>
                      <div style="margin-top:4px">${stateHint}</div>
                    </div>
                  </label>
                `;
              }).join('')}
            </div>
            <div class="cpa-ext-row">
              <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" data-save-bind="1">保存绑定方案</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-cancel-bind="1">收起</button>
            </div>
          `;
          box.querySelector('[data-cancel-bind]').onclick = () => { bindingProxyId = null; renderTable(); };
          box.querySelector('[data-save-bind]').onclick = async () => {
            const checked = Array.from(box.querySelectorAll('[data-bind-acc]:checked')).map((el) => el.getAttribute('data-bind-acc'));
            try {
              const r = await api('/api/proxies/bind', { method: 'POST', body: { proxy_url: p.url, accounts: checked } });
              showToast(r.updated && r.updated.length ? '已更新账号绑定：' + r.updated.join('、') : '绑定状态未变化', true);
              bindingProxyId = null;
              await load();
            } catch (e) { showToast(e.message, false); }
          };
          btd.appendChild(box);
          btr.appendChild(btd);
          tb.appendChild(btr);
        }

        if (editingProxyId === p.id) {
          const etr = document.createElement('tr');
          const etd = document.createElement('td');
          etd.colSpan = 5;
          etd.style.paddingTop = '0';
          const box = document.createElement('div');
          box.className = 'cpa-ext-subbox';
          box.innerHTML = `
            <div class="cpa-ext-row">
              <input type="text" class="cpa-ext-input" data-el="1" value="${esc(p.label)}" placeholder="名称" style="max-width:200px">
              <input type="text" class="cpa-ext-input" data-eu="1" value="${esc(p.url)}" placeholder="代理 URL" style="flex:1">
              <input type="text" class="cpa-ext-input" data-en="1" value="${esc(p.note || '')}" placeholder="备注" style="max-width:220px">
              <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" data-es="1">保存</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-ec="1">取消</button>
            </div>
          `;
          box.querySelector('[data-ec]').onclick = () => { editingProxyId = null; renderTable(); };
          box.querySelector('[data-es]').onclick = async () => {
            try {
              await api('/api/proxies/' + encodeURIComponent(p.id), {
                method: 'PATCH',
                body: {
                  label: box.querySelector('[data-el]').value.trim(),
                  url: box.querySelector('[data-eu]').value.trim(),
                  note: box.querySelector('[data-en]').value.trim(),
                },
              });
              showToast('已更新自定义代理', true);
              editingProxyId = null;
              await load();
            } catch (e) { showToast(e.message, false); }
          };
          etd.appendChild(box);
          etr.appendChild(etd);
          tb.appendChild(etr);
        }
      });
    }

    async function load() {
      const d = await api('/api/proxies');
      proxies = d.proxies || [];
      accounts = d.accounts || [];
      const okCnt = proxies.filter((p) => p.test && p.test.ok).length;
      const explicitCnt = accounts.filter((a) => (a.proxy_url || '').trim() !== '').length;
      const gEntry = proxies.find((p) => p.is_global);
      document.getElementById('px-stat-total').textContent = String(proxies.length);
      document.getElementById('px-stat-ok').textContent = `${okCnt} / ${proxies.length}`;
      document.getElementById('px-stat-bound').textContent = `${explicitCnt} / ${accounts.length}`;
      document.getElementById('px-stat-global').textContent = gEntry ? gEntry.label : (d.global_proxy || '-');
      renderTable();
    }

    document.getElementById('px-refresh').onclick = () => load().then(() => showToast('代理池已刷新', true)).catch((e) => showToast(e.message, false));
    document.getElementById('px-test-all').onclick = async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = '全量检测中...';
      try {
        await api('/api/proxies/test', { method: 'POST', body: {} });
        showToast('已完成全部托管代理出口检测', true);
        await load();
      } catch (e) { showToast(e.message, false); }
      finally { btn.disabled = false; btn.textContent = '一键检测全部出口'; }
    };

    try { await load(); }
    catch (e) { if (e.status === 401) return renderAuthFallback(root); showToast(e.message, false); }
  }

  async function renderSubsSubtab(container, root) {
    container.innerHTML = `
      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>默认主策略组（🎯 中转站出口 → <code>http://jp-proxy:7890</code>）</span>
          <div class="cpa-ext-actions">
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-ext-refresh-state">刷新状态</button>
            <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" id="cpa-ext-refresh-all">一键更新全部订阅</button>
          </div>
        </div>
        <div class="cpa-ext-stats" style="margin-bottom:10px">
          <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">当前主策略组选择</div><div class="cpa-ext-stat-v" id="cpa-ext-cur-grp">-</div></div>
          <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">当前实际出站节点</div><div class="cpa-ext-stat-v" id="cpa-ext-cur-leaf" style="font-size:13.5px">-</div></div>
          <div class="cpa-ext-stat"><div class="cpa-ext-stat-k">已加载订阅 / 节点总数</div><div class="cpa-ext-stat-v" id="cpa-ext-counts">-</div></div>
        </div>
        <div class="cpa-ext-muted">点击切换全局默认出口（各订阅的独立端口入口请到「代理池与账号绑定」分别绑定到不同账号）：</div>
        <div class="cpa-ext-group-bar" id="cpa-ext-grp-bar" style="margin-top:8px"></div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">已导入订阅与本地 YAML 配置（增删后自动同步专属分组与代理端口）</div>
        <div class="cpa-ext-table-wrap">
          <table class="cpa-ext-table">
            <thead>
              <tr><th>名称 / 来源</th><th>订阅地址 / 文件名</th><th>识别节点 / 更新时间</th><th>日本专线优选</th><th>状态</th><th>操作</th></tr>
            </thead>
            <tbody id="cpa-ext-sub-rows"><tr><td colspan="6" class="cpa-ext-muted">加载中...</td></tr></tbody>
          </table>
        </div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>导入新代理源（支持远程 Clash 订阅链接 / 本地 Clash YAML 文件）</span>
          <div class="cpa-ext-tabs" id="cpa-ext-import-tabs">
            <button type="button" class="cpa-ext-chip active" data-imode="file">本地 YAML 文件</button>
            <button type="button" class="cpa-ext-chip" data-imode="url">远程订阅链接</button>
          </div>
        </div>

        <div id="cpa-ext-import-file-box">
          <div class="cpa-ext-row" style="margin-bottom:10px;gap:10px;align-items:center">
            <input type="text" id="cpa-ext-file-name" class="cpa-ext-input" placeholder="名称（选文件后自动填充，如：自建节点）" style="max-width:260px">
            <input type="file" id="cpa-ext-file-input" accept=".yaml,.yml,.txt" style="display:none">
            <button type="button" class="cpa-ext-btn" id="cpa-ext-file-pick">选择本地 .yaml 文件</button>
            <span class="cpa-ext-muted" id="cpa-ext-file-picked">支持 Clash / Mihomo 完整配置或仅含 proxies 段落的 YAML（如 my-nodes.yaml）</span>
          </div>
          <textarea id="cpa-ext-file-content" class="cpa-ext-input cpa-ext-mono" rows="6" style="width:100%;font-size:12px;resize:vertical;margin-bottom:10px" placeholder="选择本地 .yaml 文件后将自动填入内容，也可直接粘贴包含 proxies: 的 Clash/Mihomo YAML 配置..."></textarea>
          <div class="cpa-ext-row" style="justify-content:space-between">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
              <input type="checkbox" id="cpa-ext-file-jp"> 同时按「日本|JP」关键字筛选生成日本优选组（自建/GCP 等非日本命名节点保持不勾选即可）
            </label>
            <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-ext-file-add-btn">导入本地 YAML 并生成专属端口</button>
          </div>
        </div>

        <div id="cpa-ext-import-url-box" style="display:none">
          <div class="cpa-ext-row" style="margin-bottom:10px">
            <input type="text" id="cpa-ext-new-name" class="cpa-ext-input" placeholder="订阅名称（如：机场C）" style="max-width:220px">
            <input type="text" id="cpa-ext-new-url" class="cpa-ext-input" placeholder="粘贴 Clash 订阅链接（https://...）" style="flex:1">
          </div>
          <div class="cpa-ext-row">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer">
              <input type="checkbox" id="cpa-ext-new-jp" checked> 自动筛选非 CDN 日本专线并生成专属日本优选代理端口
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:13px">
              刷新间隔(秒) <input type="number" id="cpa-ext-new-int" class="cpa-ext-input" value="21600" min="600" style="width:96px;min-width:96px">
            </label>
            <button class="cpa-ext-btn cpa-ext-btn-primary" id="cpa-ext-add-btn">导入并应用</button>
          </div>
        </div>
      </div>
      <input type="file" id="cpa-ext-file-replace" accept=".yaml,.yml,.txt" style="display:none">
    `;

    async function load() {
      const d = await api('/api/state');
      document.getElementById('cpa-ext-cur-grp').textContent = d.current_group || '-';
      document.getElementById('cpa-ext-cur-leaf').textContent = d.current_leaf || '-';
      document.getElementById('cpa-ext-counts').textContent = `${d.provider_count} 条订阅 / ${d.total_nodes} 个节点`;

      const bar = document.getElementById('cpa-ext-grp-bar');
      bar.innerHTML = '';
      (d.top_options || []).forEach((name) => {
        const b = document.createElement('button');
        b.className = 'cpa-ext-chip' + (name === d.current_group ? ' active' : '');
        b.textContent = name;
        b.onclick = async () => {
          try {
            await api('/api/select', { method: 'POST', body: { name } });
            showToast('已切换默认出口至：' + name, true);
            await load();
          } catch (e) { showToast(e.message, false); }
        };
        bar.appendChild(b);
      });

      const tb = document.getElementById('cpa-ext-sub-rows');
      tb.innerHTML = '';
      (d.subscriptions || []).forEach((s) => {
        const pinfo = (d.providers_info || {})['provider_' + s.id] || {};
        const cnt = pinfo.count != null ? pinfo.count + ' 个节点' : '-';
        const upd = pinfo.updatedAt ? new Date(pinfo.updatedAt).toLocaleString() : '-';
        const isFile = s.source_type === 'file';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>
            <strong>${esc(s.name)}</strong>
            ${isFile ? '<span class="cpa-ext-badge cpa-ext-badge-ok" style="margin-left:6px">本地 YAML</span>' : '<span class="cpa-ext-badge" style="margin-left:6px">远程订阅</span>'}
            <div class="cpa-ext-muted">${esc(s.id)}</div>
          </td>
          <td><span class="cpa-ext-muted">${esc(s.url_masked)}</span></td>
          <td>${esc(cnt)}<div class="cpa-ext-muted">${esc(upd)}</div></td>
          <td>${s.include_in_jp_auto ? '<span class="cpa-ext-badge cpa-ext-badge-ok">日本优选(排除CDN)</span>' : '<span class="cpa-ext-badge">仅全部节点组</span>'}</td>
          <td>${s.enabled ? '<span class="cpa-ext-badge cpa-ext-badge-ok">已启用</span>' : '<span class="cpa-ext-badge">已停用</span>'}</td>
          <td>
            <div class="cpa-ext-row">
              ${isFile ? '<button class="cpa-ext-btn cpa-ext-btn-sm" data-act="replace">更新文件</button>' : ''}
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="refresh">刷新</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm" data-act="toggle">${s.enabled ? '停用' : '启用'}</button>
              <button class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-btn-danger" data-act="delete">删除</button>
            </div>
          </td>
        `;
        if (isFile) {
          tr.querySelector('[data-act="replace"]').onclick = () => {
            const rep = document.getElementById('cpa-ext-file-replace');
            rep.value = '';
            rep.onchange = async () => {
              const f = rep.files && rep.files[0];
              if (!f) return;
              try {
                const text = await f.text();
                await api('/api/subscriptions/' + encodeURIComponent(s.id), {
                  method: 'PATCH',
                  body: { filename: f.name, yaml_content: text },
                });
                showToast('已更新本地 YAML 并热重载：' + s.name, true);
                await load();
              } catch (e) { showToast(e.message, false); }
            };
            rep.click();
          };
        }
        tr.querySelector('[data-act="refresh"]').onclick = async () => {
          try {
            await api('/api/providers/' + encodeURIComponent(s.id) + '/refresh', { method: 'POST' });
            showToast('已刷新：' + s.name, true);
            await load();
          } catch (e) { showToast(e.message, false); }
        };
        tr.querySelector('[data-act="toggle"]').onclick = async () => {
          try {
            await api('/api/subscriptions/' + encodeURIComponent(s.id), { method: 'PATCH', body: { enabled: !s.enabled } });
            showToast((s.enabled ? '已停用' : '已启用') + '并热重载：' + s.name, true);
            await load();
          } catch (e) { showToast(e.message, false); }
        };
        tr.querySelector('[data-act="delete"]').onclick = async () => {
          if (!confirm('确认删除「' + s.name + '」并热重载代理配置？')) return;
          try {
            await api('/api/subscriptions/' + encodeURIComponent(s.id), { method: 'DELETE' });
            showToast('已删除并热重载：' + s.name, true);
            await load();
          } catch (e) { showToast(e.message, false); }
        };
        tb.appendChild(tr);
      });
    }

    let pickedFilename = '';
    document.querySelectorAll('#cpa-ext-import-tabs [data-imode]').forEach((b) => {
      b.onclick = () => {
        const mode = b.getAttribute('data-imode');
        document.querySelectorAll('#cpa-ext-import-tabs .cpa-ext-chip').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        document.getElementById('cpa-ext-import-file-box').style.display = mode === 'file' ? 'block' : 'none';
        document.getElementById('cpa-ext-import-url-box').style.display = mode === 'url' ? 'block' : 'none';
      };
    });

    const fileInput = document.getElementById('cpa-ext-file-input');
    document.getElementById('cpa-ext-file-pick').onclick = () => { fileInput.value = ''; fileInput.click(); };
    fileInput.onchange = async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      pickedFilename = f.name;
      const text = await f.text();
      document.getElementById('cpa-ext-file-content').value = text;
      const nameEl = document.getElementById('cpa-ext-file-name');
      if (!nameEl.value.trim()) nameEl.value = f.name.replace(/\.(ya?ml|txt)$/i, '');
      const nodeCount = (text.match(/^\s*-\s+name\s*:/gm) || []).length;
      document.getElementById('cpa-ext-file-picked').textContent = `已加载 ${f.name}（${(text.length / 1024).toFixed(1)} KB${nodeCount ? ' · 检测到约 ' + nodeCount + ' 个节点' : ''}）`;
    };

    document.getElementById('cpa-ext-file-add-btn').onclick = async () => {
      const yaml_content = document.getElementById('cpa-ext-file-content').value || '';
      const name = (document.getElementById('cpa-ext-file-name').value || '').trim() || (pickedFilename ? pickedFilename.replace(/\.(ya?ml|txt)$/i, '') : '');
      const include_in_jp_auto = document.getElementById('cpa-ext-file-jp').checked;
      if (!yaml_content.trim()) return showToast('请先选择本地 .yaml 文件或粘贴 YAML 内容', false);
      if (!name) return showToast('请填写配置名称', false);
      try {
        const res = await api('/api/subscriptions', {
          method: 'POST',
          body: { source_type: 'file', name, filename: pickedFilename || (name + '.yaml'), yaml_content, include_in_jp_auto },
        });
        document.getElementById('cpa-ext-file-name').value = '';
        document.getElementById('cpa-ext-file-content').value = '';
        pickedFilename = '';
        document.getElementById('cpa-ext-file-picked').textContent = '支持 Clash / Mihomo 完整配置或仅含 proxies 段落的 YAML';
        showToast(`本地 YAML 导入成功（识别 ${res.node_count || 0} 个节点）并已生成专属代理端口`, true);
        await load();
      } catch (e) { showToast(e.message, false); }
    };

    document.getElementById('cpa-ext-refresh-state').onclick = () => load().catch((e) => showToast(e.message, false));
    document.getElementById('cpa-ext-refresh-all').onclick = async () => {
      try {
        const r = await api('/api/providers/refresh-all', { method: 'POST' });
        showToast('已刷新全部订阅：' + (r.refreshed || []).join('、'), true);
        await load();
      } catch (e) { showToast(e.message, false); }
    };
    document.getElementById('cpa-ext-add-btn').onclick = async () => {
      const name = (document.getElementById('cpa-ext-new-name').value || '').trim();
      const url = (document.getElementById('cpa-ext-new-url').value || '').trim();
      const include_in_jp_auto = document.getElementById('cpa-ext-new-jp').checked;
      const interval = parseInt(document.getElementById('cpa-ext-new-int').value || '21600', 10);
      if (!name || !url) return showToast('请填写订阅名称和订阅链接', false);
      try {
        await api('/api/subscriptions', { method: 'POST', body: { name, url, include_in_jp_auto, interval } });
        document.getElementById('cpa-ext-new-name').value = '';
        document.getElementById('cpa-ext-new-url').value = '';
        showToast('订阅导入成功并已生成专属代理入口', true);
        await load();
      } catch (e) { showToast(e.message, false); }
    };

    try { await load(); }
    catch (e) { if (e.status === 401) return renderAuthFallback(root); showToast(e.message, false); }
  }

  async function renderNodesSubtab(container, root) {
    container.innerHTML = `
      <div class="cpa-ext-row" style="justify-content:space-between;margin-bottom:12px">
        <span class="cpa-ext-muted">在任意「全部节点」手动组里点击单节点，即可控制对应专属代理端口的出站节点</span>
        <div class="cpa-ext-actions">
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-ext-reload-nodes">刷新分组与连接</button>
          <button class="cpa-ext-btn cpa-ext-btn-danger cpa-ext-btn-sm" id="cpa-ext-close-conns">断开全部代理连接</button>
        </div>
      </div>
      <div id="cpa-ext-groups-container"></div>
      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>实时活跃连接（每 3 秒自动刷新）</span>
          <span class="cpa-ext-muted" id="cpa-ext-conn-summary">-</span>
        </div>
        <div class="cpa-ext-table-wrap">
          <table class="cpa-ext-table">
            <thead>
              <tr><th>目标域名 / IP</th><th>端口</th><th>路由链路（组 → 节点）</th><th>上传 / 下载</th></tr>
            </thead>
            <tbody id="cpa-ext-conn-rows"><tr><td colspan="4" class="cpa-ext-muted">加载中...</td></tr></tbody>
          </table>
        </div>
      </div>
    `;

    async function loadGroups() {
      const d = await api('/api/groups');
      const box = document.getElementById('cpa-ext-groups-container');
      if (!box) return;
      box.innerHTML = '';
      (d.groups || []).forEach((g) => {
        const isSelect = g.type === 'Selector';
        const card = document.createElement('div');
        card.className = 'cpa-ext-card';
        card.innerHTML = `
          <div class="cpa-ext-card-title">
            <div>
              <span>${esc(g.name)}</span>
              <span class="cpa-ext-badge" style="margin-left:8px">${esc(g.type)}</span>
              <span class="cpa-ext-muted" style="margin-left:8px">当前：<strong>${esc(g.now || '-')}</strong>${g.leaf && g.leaf !== g.now ? ' → ' + esc(g.leaf) : ''}</span>
            </div>
            <button class="cpa-ext-btn cpa-ext-btn-sm" data-test-group="1">全组测速</button>
          </div>
          <div class="cpa-ext-nodes-grid"></div>
        `;
        card.querySelector('[data-test-group]').onclick = async (ev) => {
          const btn = ev.currentTarget;
          btn.disabled = true;
          btn.textContent = '测速中...';
          try {
            await api('/api/delay', { method: 'POST', body: { group: g.name } });
            showToast('已完成测速：' + g.name, true);
            await loadGroups();
          } catch (e) {
            showToast(e.message, false);
            btn.disabled = false;
            btn.textContent = '全组测速';
          }
        };
        const grid = card.querySelector('.cpa-ext-nodes-grid');
        (g.members || []).forEach((m) => {
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'cpa-ext-node' + (m.name === g.now ? ' selected' : '');
          item.innerHTML = `
            <div class="cpa-ext-node-name">${esc(m.name)}</div>
            <div class="cpa-ext-node-meta">
              <span>${esc(m.type || '')}${m.now ? ' · ' + esc(m.now) : ''}</span>
              ${delayBadge(m.delay)}
            </div>
          `;
          item.onclick = async () => {
            if (!isSelect) {
              try {
                const res = await api('/api/delay', { method: 'POST', body: { proxy: m.name } });
                const ms = res.result && res.result.delay != null ? res.result.delay + ' ms' : '已测';
                showToast(`${m.name} 延迟：${ms}（自动优选组按最低延迟自动切换）`, true);
                await loadGroups();
              } catch (e) { showToast(e.message, false); }
              return;
            }
            try {
              await api('/api/select-proxy', { method: 'POST', body: { group: g.name, name: m.name } });
              showToast(`已将「${g.name}」切换为：${m.name}`, true);
              await loadGroups();
            } catch (e) { showToast(e.message, false); }
          };
          grid.appendChild(item);
        });
        box.appendChild(card);
      });
    }

    async function loadConns() {
      const tb = document.getElementById('cpa-ext-conn-rows');
      const sum = document.getElementById('cpa-ext-conn-summary');
      if (!tb) return;
      try {
        const d = await api('/api/connections');
        const list = d.connections || [];
        if (sum) sum.textContent = `活跃 ${list.length} 条 · 总上传 ${fmtBytes(d.uploadTotal)} · 总下载 ${fmtBytes(d.downloadTotal)}`;
        if (!list.length) {
          tb.innerHTML = '<tr><td colspan="4" class="cpa-ext-muted">当前无活跃代理连接（发起一次模型对话即可在此看到实时连接）</td></tr>';
          return;
        }
        tb.innerHTML = list.slice(0, 40).map((c) => {
          const md = c.metadata || {};
          const host = md.host || md.destinationIP || '-';
          const chains = (c.chains || []).slice().reverse().join(' → ');
          return `<tr>
            <td><strong>${esc(host)}</strong></td>
            <td>${esc(md.destinationPort || '-')}</td>
            <td><span class="cpa-ext-muted">${esc(chains)}</span></td>
            <td>${fmtBytes(c.upload)} / ${fmtBytes(c.download)}</td>
          </tr>`;
        }).join('');
      } catch (e) {
        tb.innerHTML = `<tr><td colspan="4" class="cpa-ext-muted">获取连接失败：${esc(e.message)}</td></tr>`;
      }
    }

    document.getElementById('cpa-ext-reload-nodes').onclick = () => {
      loadGroups().catch((e) => showToast(e.message, false));
      loadConns();
    };
    document.getElementById('cpa-ext-close-conns').onclick = async () => {
      try {
        await api('/api/connections', { method: 'DELETE' });
        showToast('已断开全部活跃代理连接', true);
        await loadConns();
      } catch (e) { showToast(e.message, false); }
    };

    try {
      await loadGroups();
      await loadConns();
      connTimer = setInterval(() => {
        if (activeTab === 'ext-proxies' && proxySubTab === 'nodes') loadConns();
      }, 3000);
    } catch (e) {
      if (e.status === 401) return renderAuthFallback(root);
      showToast(e.message, false);
    }
  }

  /* ========================== 3. 使用文档（参考 codex2api） ========================== */
  async function renderDocsTab(root) {
    const origin = window.location.origin;
    root.innerHTML = `
      <div class="cpa-ext-header">
        <div>
          <h1 class="cpa-ext-title">使用文档与快速接入</h1>
          <p class="cpa-ext-subtitle">自动填入当前中转站地址与真实 API Key，支持一键唤起导入 CC Switch、复制客户端配置及在线试调</p>
        </div>
        <div class="cpa-ext-actions">
          <button class="cpa-ext-btn" id="cpa-docs-reload">刷新模型与密钥</button>
        </div>
      </div>
      <div id="cpa-ext-toast" class="cpa-ext-toast"></div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>实时连接参数（切换后下方全部模板自动同步）</span>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-add-key">+ 新增 API Key</button>
        </div>
        <div id="cpa-docs-newkey-box" class="cpa-ext-subbox" style="display:none;margin-top:0;margin-bottom:12px">
          <div class="cpa-ext-row">
            <input type="text" id="cpa-docs-newkey-val" class="cpa-ext-input" style="flex:1" placeholder="输入新 Key（留空自动生成随机 sk-cpa-...）">
            <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" id="cpa-docs-newkey-save">保存并追加</button>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-newkey-cancel">取消</button>
          </div>
        </div>
        <div class="cpa-ext-kv">
          <div class="cpa-ext-muted">中转站根地址（免代理直连）</div>
          <div class="cpa-ext-mono" id="cpa-docs-origin">${esc(origin)}</div>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-copy-origin">复制地址</button>

          <div class="cpa-ext-muted">API Key</div>
          <div class="cpa-ext-row">
            <select id="cpa-docs-key-sel" class="cpa-ext-select" style="flex:1;min-width:220px"></select>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-key-eye">显示明文</button>
          </div>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-copy-key">复制 Key</button>

          <div class="cpa-ext-muted">示例 / 测试模型</div>
          <select id="cpa-docs-model-sel" class="cpa-ext-select" style="width:100%"></select>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="cpa-docs-copy-model">复制模型名</button>
        </div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>客户端快速接入</span>
          <div class="cpa-ext-tabs" id="cpa-docs-client-tabs">
            <button class="cpa-ext-chip active" data-ctab="cc-switch">CC Switch（一键导入）</button>
            <button class="cpa-ext-chip" data-ctab="antigravity-cli">Antigravity CLI (agy)</button>
            <button class="cpa-ext-chip" data-ctab="gemini-cli">Gemini CLI</button>
            <button class="cpa-ext-chip" data-ctab="codex-cli">Codex CLI</button>
            <button class="cpa-ext-chip" data-ctab="claude-code">Claude Code</button>
            <button class="cpa-ext-chip" data-ctab="openai-gui">Cherry Studio / 通用</button>
          </div>
        </div>
        <div id="cpa-docs-client-body"></div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">API 接口说明与在线试调</div>
        <div id="cpa-docs-endpoints"></div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title">
          <span>当前实时可用模型目录 <span class="cpa-ext-muted" id="cpa-docs-model-cnt"></span></span>
          <input type="text" id="cpa-docs-model-search" class="cpa-ext-input" placeholder="筛选模型（如 gemini / claude / gpt）" style="max-width:260px">
        </div>
        <div id="cpa-docs-model-catalog"></div>
      </div>
    `;

    let apiKeys = [];
    let allModels = [];
    let selectedKey = '';
    let showPlainKey = false;
    let selectedModel = 'gemini-4-neon-high';
    let currentClientTab = 'cc-switch';
    let ccSwitchApp = 'gemini';

    function renderKeySelect() {
      const sel = document.getElementById('cpa-docs-key-sel');
      sel.innerHTML = apiKeys.map((k) => `<option value="${esc(k)}" ${k === selectedKey ? 'selected' : ''}>${esc(showPlainKey ? k : maskKey(k))}</option>`).join('');
      document.getElementById('cpa-docs-key-eye').textContent = showPlainKey ? '隐藏明文' : '显示明文';
    }

    function codeBlockHtml(code, id, label) {
      return `
        <div class="cpa-ext-codebox">
          <button type="button" class="cpa-ext-btn cpa-ext-btn-sm cpa-ext-code-copy" data-copy-id="${esc(id)}" data-copy-lbl="${esc(label || '代码')}">复制</button>
          <pre id="${esc(id)}">${esc(code)}</pre>
        </div>
      `;
    }

    function bindCopyButtons(container) {
      container.querySelectorAll('[data-copy-id]').forEach((b) => {
        b.onclick = () => {
          const el = document.getElementById(b.getAttribute('data-copy-id'));
          if (el) copyText(el.textContent, b.getAttribute('data-copy-lbl'));
        };
      });
    }

    function buildCCSwitchUrl(app, key, model) {
      const params = new URLSearchParams();
      params.set('resource', 'provider');
      params.set('app', app);
      const labels = {
        agy: 'CLIProxyAPI Antigravity',
        gemini: 'CLIProxyAPI Gemini',
        claude: 'CLIProxyAPI Claude',
        codex: 'CLIProxyAPI Codex',
      };
      const endpoints = {
        agy: origin,
        gemini: origin,
        claude: origin,
        codex: origin + '/v1',
      };
      params.set('name', labels[app] || 'CLIProxyAPI');
      params.set('endpoint', endpoints[app] || origin);
      params.set('apiKey', key);
      if (model) params.set('model', model);
      if (app === 'agy') {
        const agyCfg = {
          env: {
            GOOGLE_GEMINI_BASE_URL: origin,
            GEMINI_API_KEY: key,
          },
          config: {
            modelProvider: 'gemini',
          },
        };
        const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(agyCfg))));
        params.set('configFormat', 'json');
        params.set('config', b64);
      }
      params.set('homepage', origin);
      params.set('enabled', 'true');
      return 'ccswitch://v1/import?' + params.toString();
    }

    function pickModelForApp(app) {
      if (app === 'agy' || app === 'gemini') {
        return selectedModel.toLowerCase().includes('gemini')
          ? selectedModel
          : (allModels.find((m) => m.includes('gemini-4-neon-high')) || allModels.find((m) => m.toLowerCase().includes('gemini')) || selectedModel);
      }
      if (app === 'claude') {
        return selectedModel.toLowerCase().includes('claude')
          ? selectedModel
          : (allModels.find((m) => m.includes('claude-sonnet-5-5-high')) || allModels.find((m) => m.includes('claude-sonnet')) || allModels.find((m) => m.toLowerCase().includes('claude')) || selectedModel);
      }
      return /(^gpt|codex)/i.test(selectedModel)
        ? selectedModel
        : (allModels.find((m) => m === 'gpt-6.2-sol') || allModels.find((m) => m.includes('gpt-6')) || allModels.find((m) => /(^gpt|codex)/i.test(m)) || selectedModel);
    }

    function renderClientPanel() {
      const box = document.getElementById('cpa-docs-client-body');
      const keyShown = showPlainKey ? selectedKey : maskKey(selectedKey);
      const keyReal = selectedKey || 'YOUR_API_KEY';

      if (currentClientTab === 'cc-switch') {
        const appModel = pickModelForApp(ccSwitchApp);
        const ep = ccSwitchApp === 'codex' ? origin + '/v1' : origin;
        const deepLink = buildCCSwitchUrl(ccSwitchApp, keyReal, appModel);
        const quickAll = [
          ['agy', '导入 Antigravity (agy)'],
          ['gemini', '导入 Gemini CLI'],
          ['claude', '导入 Claude Code'],
          ['codex', '导入 Codex CLI'],
        ];

        box.innerHTML = `
          <div class="cpa-ext-row" style="justify-content:space-between;margin-bottom:12px">
            <div class="cpa-ext-tabs">
              <button class="cpa-ext-chip ${ccSwitchApp === 'agy' ? 'active' : ''}" data-ccapp="agy">Antigravity (agy)</button>
              <button class="cpa-ext-chip ${ccSwitchApp === 'gemini' ? 'active' : ''}" data-ccapp="gemini">Gemini CLI</button>
              <button class="cpa-ext-chip ${ccSwitchApp === 'claude' ? 'active' : ''}" data-ccapp="claude">Claude Code</button>
              <button class="cpa-ext-chip ${ccSwitchApp === 'codex' ? 'active' : ''}" data-ccapp="codex">Codex CLI</button>
            </div>
            <a class="cpa-ext-btn cpa-ext-btn-primary" href="${esc(deepLink)}">一键唤起导入 CC Switch</a>
          </div>
          <div class="cpa-ext-subbox">
            <div class="cpa-ext-kv">
              <div class="cpa-ext-muted">CC Switch 应用类型</div>
              <div class="cpa-ext-mono">${esc(ccSwitchApp)}</div>
              <button class="cpa-ext-btn cpa-ext-btn-sm" id="cc-cp-link">复制导入链接</button>

              <div class="cpa-ext-muted">Endpoint / Base URL</div>
              <div class="cpa-ext-mono">${esc(ep)}</div>
              <button class="cpa-ext-btn cpa-ext-btn-sm" id="cc-cp-ep">复制</button>

              <div class="cpa-ext-muted">API Key</div>
              <div class="cpa-ext-mono">${esc(keyShown)}</div>
              <button class="cpa-ext-btn cpa-ext-btn-sm" id="cc-cp-key">复制</button>

              <div class="cpa-ext-muted">推荐模型</div>
              <div class="cpa-ext-mono">${esc(appModel)}</div>
              <button class="cpa-ext-btn cpa-ext-btn-sm" id="cc-cp-m">复制</button>
            </div>
          </div>
          <div class="cpa-ext-subbox" style="margin-top:10px">
            <div class="cpa-ext-muted" style="margin-bottom:8px;font-weight:600">全客户端一键导入快捷入口（点击依次唤起 CC Switch，自动写入当前页面地址 ${esc(origin)}）</div>
            <div class="cpa-ext-row" style="gap:8px;flex-wrap:wrap">
              ${quickAll.map(([appId, lbl]) => `<a class="cpa-ext-btn cpa-ext-btn-sm" href="${esc(buildCCSwitchUrl(appId, keyReal, pickModelForApp(appId)))}">${esc(lbl)}</a>`).join('')}
            </div>
          </div>
          <p class="cpa-ext-muted" style="margin:10px 0 0">提示：Antigravity（<code>agy</code>）导入链接已自动附带 <code>"modelProvider": "gemini"</code> 与当前地址 <code>${esc(origin)}</code>（末尾不加 <code>/v1</code>）；在 CC Switch 激活后请重启终端，如仍报 <code>User location is not supported</code> 说明终端未走中转站，请核对 <code>~/.gemini/antigravity-cli/settings.json</code> 含 <code>"modelProvider": "gemini"</code> 或使用「Antigravity CLI (agy)」标签页的环境变量启动命令。</p>
        `;
        box.querySelectorAll('[data-ccapp]').forEach((b) => {
          b.onclick = () => { ccSwitchApp = b.getAttribute('data-ccapp'); renderClientPanel(); };
        });
        document.getElementById('cc-cp-link').onclick = () => copyText(deepLink, 'CC Switch 导入链接');
        document.getElementById('cc-cp-ep').onclick = () => copyText(ep, 'Base URL');
        document.getElementById('cc-cp-key').onclick = () => copyText(keyReal, 'API Key');
        document.getElementById('cc-cp-m').onclick = () => copyText(appModel, '模型名');
        return;
      }

      if (currentClientTab === 'antigravity-cli') {
        const agyModel = selectedModel.toLowerCase().includes('gemini')
          ? selectedModel
          : (allModels.find((m) => m.includes('gemini-4-neon-high')) || allModels.find((m) => m.toLowerCase().includes('gemini')) || selectedModel);
        const agyPs = `$env:GOOGLE_GEMINI_BASE_URL = "${origin}"\n$env:GEMINI_API_KEY = "${keyReal}"\nagy --settings '{"modelProvider":"gemini"}' --model "${agyModel}"`;
        const agySh = `export GOOGLE_GEMINI_BASE_URL="${origin}"\nexport GEMINI_API_KEY="${keyReal}"\nagy --settings '{"modelProvider":"gemini"}' --model "${agyModel}"`;
        const agySettings = JSON.stringify({
          modelProvider: 'gemini',
          customModelsConfig: {
            customModels: {
              [agyModel]: {
                modelName: `gemini-api://${origin}/models/${agyModel}`,
                label: `CLIProxyAPI: ${agyModel}`,
              },
            },
          },
        }, null, 2);
        box.innerHTML = `
          <div class="cpa-ext-muted">方式 1：Windows PowerShell 临时会话直接运行（不改动本地 <code>settings.json</code>）</div>
          ${codeBlockHtml(agyPs, 'code-agy-ps', 'Antigravity CLI PowerShell 命令')}
          <div class="cpa-ext-muted" style="margin-top:12px">方式 2：Bash / macOS / Linux 临时会话直接运行</div>
          ${codeBlockHtml(agySh, 'code-agy-sh', 'Antigravity CLI Bash 命令')}
          <div class="cpa-ext-muted" style="margin-top:12px">方式 3：持久化写入 <code>~/.gemini/antigravity-cli/settings.json</code>（需同时在系统或 Shell 环境变量中导出 <code>GOOGLE_GEMINI_BASE_URL</code> 与 <code>GEMINI_API_KEY</code>）</div>
          ${codeBlockHtml(agySettings, 'code-agy-json', 'antigravity-cli/settings.json')}
          <p class="cpa-ext-muted" style="margin:10px 0 0">提示：Antigravity CLI（<code>agy</code>）不读取 <code>.env</code> 文件，必须通过环境变量导出 <code>GOOGLE_GEMINI_BASE_URL</code>（末尾不加 <code>/v1</code>）与 <code>GEMINI_API_KEY</code>，且需配合 <code>"modelProvider": "gemini"</code> 生效；移除 <code>modelProvider</code> 即可恢复 Google 账号登录。</p>
        `;
        bindCopyButtons(box);
        return;
      }

      if (currentClientTab === 'gemini-cli') {
        const ps = `$env:GOOGLE_GEMINI_BASE_URL = "${origin}"\n$env:GEMINI_API_KEY = "${keyReal}"\n$env:GEMINI_MODEL = "${selectedModel}"\ngemini`;
        const envFile = `GOOGLE_GEMINI_BASE_URL=${origin}\nGEMINI_API_KEY=${keyReal}\nGEMINI_MODEL=${selectedModel}`;
        box.innerHTML = `
          <div class="cpa-ext-muted">方式 1：Windows PowerShell 当前终端直接运行</div>
          ${codeBlockHtml(ps, 'code-gem-ps', 'Gemini CLI PowerShell 命令')}
          <div class="cpa-ext-muted" style="margin-top:12px">方式 2：写入 <code>~/.gemini/.env</code>（永久生效）</div>
          ${codeBlockHtml(envFile, 'code-gem-env', '.gemini/.env')}
        `;
        bindCopyButtons(box);
        return;
      }

      if (currentClientTab === 'codex-cli') {
        const toml = `model_provider = "cliproxyapi"\nmodel = "${selectedModel}"\ndisable_response_storage = true\n\n[model_providers.cliproxyapi]\nname = "CLIProxyAPI"\nbase_url = "${origin}/v1"\nwire_api = "responses"`;
        const authJson = JSON.stringify({ OPENAI_API_KEY: keyReal }, null, 2);
        box.innerHTML = `
          <div class="cpa-ext-muted">写入 <code>~/.codex/config.toml</code></div>
          ${codeBlockHtml(toml, 'code-cx-toml', 'config.toml')}
          <div class="cpa-ext-muted" style="margin-top:12px">写入 <code>~/.codex/auth.json</code></div>
          ${codeBlockHtml(authJson, 'code-cx-auth', 'auth.json')}
        `;
        bindCopyButtons(box);
        return;
      }

      if (currentClientTab === 'claude-code') {
        const ps = `$env:ANTHROPIC_BASE_URL = "${origin}"\n$env:ANTHROPIC_AUTH_TOKEN = "${keyReal}"\n$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"\nclaude`;
        const sh = `export ANTHROPIC_BASE_URL="${origin}"\nexport ANTHROPIC_AUTH_TOKEN="${keyReal}"\nexport CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1\nclaude`;
        box.innerHTML = `
          <div class="cpa-ext-muted">PowerShell</div>
          ${codeBlockHtml(ps, 'code-cc-ps', 'Claude Code PowerShell')}
          <div class="cpa-ext-muted" style="margin-top:12px">Bash / macOS / Linux</div>
          ${codeBlockHtml(sh, 'code-cc-sh', 'Claude Code Bash')}
        `;
        bindCopyButtons(box);
        return;
      }

      box.innerHTML = `
        <div class="cpa-ext-subbox">
          <div class="cpa-ext-kv">
            <div class="cpa-ext-muted">API 地址 (OpenAI 兼容)</div>
            <div class="cpa-ext-mono">${esc(origin)}/v1</div>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="gui-cp-url">复制</button>

            <div class="cpa-ext-muted">API Key</div>
            <div class="cpa-ext-mono">${esc(keyShown)}</div>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="gui-cp-key">复制</button>

            <div class="cpa-ext-muted">模型名称</div>
            <div class="cpa-ext-mono">${esc(selectedModel)}</div>
            <button class="cpa-ext-btn cpa-ext-btn-sm" id="gui-cp-m">复制</button>
          </div>
        </div>
        <p class="cpa-ext-muted" style="margin:10px 0 0">适用于 Cherry Studio、Chatbox、Cursor、OpenCode、OpenWebUI 及任意 OpenAI SDK 客户端。</p>
      `;
      document.getElementById('gui-cp-url').onclick = () => copyText(origin + '/v1', 'OpenAI Base URL');
      document.getElementById('gui-cp-key').onclick = () => copyText(keyReal, 'API Key');
      document.getElementById('gui-cp-m').onclick = () => copyText(selectedModel, '模型名');
    }

    function renderEndpoints() {
      const box = document.getElementById('cpa-docs-endpoints');
      const keyReal = selectedKey || 'YOUR_API_KEY';
      const specs = [
        {
          id: 'ep-gemini',
          method: 'POST',
          path: `/v1beta/models/${selectedModel}:generateContent`,
          proto: 'gemini',
          title: 'Gemini 原生协议（Gemini CLI / Google GenAI SDK）',
          curl: `curl -X POST "${origin}/v1beta/models/${selectedModel}:generateContent" \\\n  -H "x-goog-api-key: ${keyReal}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"contents":[{"role":"user","parts":[{"text":"Reply OK"}]}]}'`,
        },
        {
          id: 'ep-openai',
          method: 'POST',
          path: '/v1/chat/completions',
          proto: 'openai',
          title: 'OpenAI 兼容对话接口（支持 stream: true 流式）',
          curl: `curl -X POST "${origin}/v1/chat/completions" \\\n  -H "Authorization: Bearer ${keyReal}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${selectedModel}","messages":[{"role":"user","content":"Reply OK"}]}'`,
        },
        {
          id: 'ep-claude',
          method: 'POST',
          path: '/v1/messages',
          proto: 'claude',
          title: 'Anthropic Claude 原生协议（Claude Code）',
          curl: `curl -X POST "${origin}/v1/messages" \\\n  -H "x-api-key: ${keyReal}" \\\n  -H "anthropic-version: 2023-06-01" \\\n  -H "Content-Type: application/json" \\\n  -d '{"model":"${selectedModel}","max_tokens":64,"messages":[{"role":"user","content":"Reply OK"}]}'`,
        },
        {
          id: 'ep-models',
          method: 'GET',
          path: '/v1/models',
          proto: null,
          title: '查询当前所有可用模型列表',
          curl: `curl "${origin}/v1/models" -H "Authorization: Bearer ${keyReal}"`,
        },
      ];

      box.innerHTML = specs.map((sp) => `
        <div class="cpa-ext-subbox" style="margin-bottom:10px">
          <div class="cpa-ext-row" style="justify-content:space-between">
            <div class="cpa-ext-row" style="gap:8px">
              <span class="cpa-ext-method ${sp.method === 'POST' ? 'cpa-ext-method-post' : 'cpa-ext-method-get'}">${sp.method}</span>
              <strong class="cpa-ext-mono">${esc(sp.path)}</strong>
              <span class="cpa-ext-muted">${esc(sp.title)}</span>
            </div>
            ${sp.proto ? `<button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" data-try-proto="${sp.proto}" data-try-id="${sp.id}">在线试调</button>` : ''}
          </div>
          ${codeBlockHtml(sp.curl, 'code-' + sp.id, sp.path)}
          ${sp.proto ? `<div class="cpa-ext-muted" id="res-${sp.id}" style="margin-top:8px"></div>` : ''}
        </div>
      `).join('');

      bindCopyButtons(box);
      box.querySelectorAll('[data-try-proto]').forEach((btn) => {
        btn.onclick = async () => {
          const proto = btn.getAttribute('data-try-proto');
          const id = btn.getAttribute('data-try-id');
          const out = document.getElementById('res-' + id);
          btn.disabled = true;
          btn.textContent = '请求中...';
          out.textContent = '正在调用 ' + selectedModel + '...';
          try {
            const res = await api('/api/test-model', {
              method: 'POST',
              body: { model: selectedModel, protocol: proto, api_key: selectedKey },
            });
            if (res.ok) {
              out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-ok">HTTP ${res.status}</span> 耗时 <strong>${res.latency_ms} ms</strong> · 回复：<strong>${esc(res.reply || '(空)')}</strong>`;
            } else {
              out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-err">HTTP ${res.status}</span> 耗时 ${res.latency_ms} ms · 错误：${esc(res.error)}`;
            }
          } catch (e) {
            out.innerHTML = `<span class="cpa-ext-badge cpa-ext-badge-err">请求失败</span> ${esc(e.message)}`;
          } finally {
            btn.disabled = false;
            btn.textContent = '在线试调';
          }
        };
      });
    }

    function renderCatalog() {
      const q = (document.getElementById('cpa-docs-model-search').value || '').trim().toLowerCase();
      const list = allModels.filter((m) => !q || m.toLowerCase().includes(q));
      document.getElementById('cpa-docs-model-cnt').textContent = `（共 ${list.length} / ${allModels.length} 个，点击可复制并设为示例模型）`;

      const groups = [
        ['Gemini 系列', list.filter((m) => m.toLowerCase().includes('gemini'))],
        ['Claude 系列', list.filter((m) => m.toLowerCase().includes('claude'))],
        ['GPT / Codex 系列', list.filter((m) => /(^gpt|codex)/i.test(m) && !m.toLowerCase().includes('image'))],
        ['图像与其他模型', list.filter((m) => !m.toLowerCase().includes('gemini') && !m.toLowerCase().includes('claude') && !(/(^gpt|codex)/i.test(m) && !m.toLowerCase().includes('image')))],
      ].filter(([, arr]) => arr.length > 0);

      const box = document.getElementById('cpa-docs-model-catalog');
      if (!groups.length) {
        box.innerHTML = '<div class="cpa-ext-muted">无匹配模型</div>';
        return;
      }
      box.innerHTML = groups.map(([gname, arr]) => `
        <div style="margin-bottom:12px">
          <div class="cpa-ext-muted" style="margin-bottom:6px;font-weight:600">${esc(gname)} (${arr.length})</div>
          <div class="cpa-ext-row" style="gap:6px">
            ${arr.map((m) => `<button type="button" class="cpa-ext-model-pill" data-pick-m="${esc(m)}">${esc(m)}</button>`).join('')}
          </div>
        </div>
      `).join('');
      box.querySelectorAll('[data-pick-m]').forEach((b) => {
        b.onclick = () => {
          selectedModel = b.getAttribute('data-pick-m');
          document.getElementById('cpa-docs-model-sel').value = selectedModel;
          renderClientPanel();
          renderEndpoints();
          copyText(selectedModel, '模型名 ' + selectedModel);
        };
      });
    }

    function syncAllDocs() {
      renderKeySelect();
      renderClientPanel();
      renderEndpoints();
      renderCatalog();
    }

    async function loadDocs() {
      const kData = await cpaMgmtApi('/v0/management/api-keys');
      apiKeys = (kData['api-keys'] || kData.api_keys || []).filter(Boolean);
      if (!selectedKey || !apiKeys.includes(selectedKey)) selectedKey = apiKeys[0] || '';

      if (selectedKey) {
        try {
          const mr = await fetch('/v1/models', { headers: { Authorization: 'Bearer ' + selectedKey } });
          if (mr.ok) {
            const md = await mr.json();
            allModels = (md.data || []).map((x) => x.id).filter(Boolean).sort();
          }
        } catch (_) {}
      }
      if (!allModels.length) allModels = ['gemini-4-neon-high', 'gemini-3.5-flash-lite', 'claude-sonnet-5-5-low'];
      if (!allModels.includes(selectedModel)) {
        selectedModel = allModels.find((m) => m === 'gemini-4-neon-high') || allModels.find((m) => m.includes('gemini-3.5-flash-lite')) || allModels[0];
      }

      const msel = document.getElementById('cpa-docs-model-sel');
      msel.innerHTML = allModels.map((m) => `<option value="${esc(m)}" ${m === selectedModel ? 'selected' : ''}>${esc(m)}</option>`).join('');
      syncAllDocs();
    }

    document.getElementById('cpa-docs-copy-origin').onclick = () => copyText(origin, '中转站地址');
    document.getElementById('cpa-docs-copy-key').onclick = () => copyText(selectedKey, 'API Key');
    document.getElementById('cpa-docs-copy-model').onclick = () => copyText(selectedModel, '模型名');
    document.getElementById('cpa-docs-key-eye').onclick = () => { showPlainKey = !showPlainKey; syncAllDocs(); };
    document.getElementById('cpa-docs-key-sel').onchange = (e) => { selectedKey = e.target.value; syncAllDocs(); };
    document.getElementById('cpa-docs-model-sel').onchange = (e) => { selectedModel = e.target.value; renderClientPanel(); renderEndpoints(); };
    document.getElementById('cpa-docs-model-search').oninput = renderCatalog;
    document.getElementById('cpa-docs-reload').onclick = () => loadDocs().then(() => showToast('已刷新模型列表与 API Key', true)).catch((e) => showToast(e.message, false));

    document.getElementById('cpa-docs-client-tabs').querySelectorAll('[data-ctab]').forEach((b) => {
      b.onclick = () => {
        currentClientTab = b.getAttribute('data-ctab');
        document.getElementById('cpa-docs-client-tabs').querySelectorAll('.cpa-ext-chip').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        renderClientPanel();
      };
    });

    const nkBox = document.getElementById('cpa-docs-newkey-box');
    document.getElementById('cpa-docs-add-key').onclick = () => { nkBox.style.display = nkBox.style.display === 'none' ? 'block' : 'none'; };
    document.getElementById('cpa-docs-newkey-cancel').onclick = () => { nkBox.style.display = 'none'; };
    document.getElementById('cpa-docs-newkey-save').onclick = async () => {
      let val = (document.getElementById('cpa-docs-newkey-val').value || '').trim();
      if (!val) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        let rnd = '';
        for (let i = 0; i < 32; i++) rnd += chars[Math.floor(Math.random() * chars.length)];
        val = 'sk-cpa-' + rnd;
      }
      if (apiKeys.includes(val)) return showToast('该 Key 已存在', false);
      try {
        const next = apiKeys.concat([val]);
        await cpaMgmtApi('/v0/management/api-keys', { method: 'PUT', body: next });
        document.getElementById('cpa-docs-newkey-val').value = '';
        nkBox.style.display = 'none';
        selectedKey = val;
        showToast('已新增 API Key 并生效', true);
        await loadDocs();
      } catch (e) { showToast('新增 API Key 失败：' + e.message, false); }
    };

    try { await loadDocs(); }
    catch (e) { if (e.status === 401) return renderAuthFallback(root); showToast(e.message, false); }
  }

  /* ========================== 4. API Key 管理（参考 codex2api /admin/api-keys） ========================== */
  async function renderApiKeysTab(root) {
    root.innerHTML = `
      <div class="cpa-ext-header">
        <div>
          <h1 class="cpa-ext-title">API Key 管理</h1>
          <p class="cpa-ext-subtitle">分发与管理客户端访问密钥，支持名称备注、有效期、RPM/RPD 限流、总请求配额、模型白名单/黑名单及实时调用统计</p>
        </div>
        <div class="cpa-ext-actions">
          <button class="cpa-ext-btn cpa-ext-btn-primary" id="ak-open-create">+ 创建 API Key</button>
          <button class="cpa-ext-btn" id="ak-reload">刷新</button>
        </div>
      </div>
      <div id="cpa-ext-toast" class="cpa-ext-toast"></div>
      <div id="ak-reveal-banner" class="cpa-ext-subbox" style="display:none;margin-bottom:14px;border-color:var(--primary-color,#3b82f6)"></div>

      <div class="cpa-ext-stats" id="ak-stats"></div>

      <div id="ak-form-card" class="cpa-ext-card" style="display:none">
        <div class="cpa-ext-card-title">
          <span id="ak-form-title">创建 API Key</span>
          <button class="cpa-ext-btn cpa-ext-btn-sm" id="ak-form-close">收起</button>
        </div>
        <input type="hidden" id="ak-f-id">
        <div class="cpa-ext-row" style="margin-bottom:10px;gap:10px">
          <div style="flex:1;min-width:200px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">名称 *</div>
            <input type="text" id="ak-f-name" class="cpa-ext-input" style="width:100%" placeholder="如：同事A-仅Gemini / CC Switch专用">
          </div>
          <div style="flex:1;min-width:200px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">备注说明（可选）</div>
            <input type="text" id="ak-f-note" class="cpa-ext-input" style="width:100%" placeholder="用途、使用人或限额备注">
          </div>
        </div>

        <div id="ak-f-key-wrap" style="margin-bottom:10px">
          <div class="cpa-ext-muted" style="margin-bottom:4px">自定义 Key（留空自动生成随机 <code>sk-cpa-...</code>）</div>
          <input type="text" id="ak-f-key" class="cpa-ext-input cpa-ext-mono" style="width:100%" placeholder="留空自动生成">
        </div>

        <div class="cpa-ext-row" style="margin-bottom:10px;gap:10px;align-items:flex-end">
          <div style="flex:1;min-width:240px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">有效期</div>
            <div class="cpa-ext-tabs" id="ak-exp-presets" style="margin-bottom:6px">
              <button type="button" class="cpa-ext-chip active" data-exp-days="0">永不过期</button>
              <button type="button" class="cpa-ext-chip" data-exp-days="7">7 天</button>
              <button type="button" class="cpa-ext-chip" data-exp-days="30">30 天</button>
              <button type="button" class="cpa-ext-chip" data-exp-days="90">90 天</button>
              <button type="button" class="cpa-ext-chip" data-exp-days="custom">自定义</button>
            </div>
            <input type="datetime-local" id="ak-f-exp" class="cpa-ext-input" style="width:100%;display:none">
          </div>
          <div style="width:130px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">RPM（每分钟）</div>
            <input type="number" min="0" id="ak-f-rpm" class="cpa-ext-input" style="width:100%" placeholder="0=不限">
          </div>
          <div style="width:130px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">RPD（每日）</div>
            <input type="number" min="0" id="ak-f-rpd" class="cpa-ext-input" style="width:100%" placeholder="0=不限">
          </div>
          <div style="width:140px">
            <div class="cpa-ext-muted" style="margin-bottom:4px">总请求配额</div>
            <input type="number" min="0" id="ak-f-quota" class="cpa-ext-input" style="width:100%" placeholder="0=不限">
          </div>
        </div>

        <div style="margin-bottom:10px">
          <div class="cpa-ext-row" style="justify-content:space-between;margin-bottom:4px">
            <span class="cpa-ext-muted">允许访问的模型（逗号分隔，支持通配符 <code>*</code>，留空表示全部允许）</span>
            <div class="cpa-ext-row" style="gap:6px" id="ak-model-presets">
              <button type="button" class="cpa-ext-btn cpa-ext-btn-sm" data-mpreset="">全部模型</button>
              <button type="button" class="cpa-ext-btn cpa-ext-btn-sm" data-mpreset="gemini-*">仅 Gemini</button>
              <button type="button" class="cpa-ext-btn cpa-ext-btn-sm" data-mpreset="claude-*">仅 Claude</button>
              <button type="button" class="cpa-ext-btn cpa-ext-btn-sm" data-mpreset="gpt-*, codex-*">仅 GPT/Codex</button>
            </div>
          </div>
          <input type="text" id="ak-f-allow" class="cpa-ext-input cpa-ext-mono" style="width:100%" placeholder="例：gemini-*, claude-sonnet-*（留空不限制）">
        </div>

        <div style="margin-bottom:12px">
          <div class="cpa-ext-muted" style="margin-bottom:4px">禁止访问的模型黑名单（可选，优先于白名单）</div>
          <input type="text" id="ak-f-deny" class="cpa-ext-input cpa-ext-mono" style="width:100%" placeholder="例：*image*, claude-opus-*">
        </div>

        <div class="cpa-ext-row" style="justify-content:flex-end;gap:8px">
          <button class="cpa-ext-btn" id="ak-f-cancel">取消</button>
          <button class="cpa-ext-btn cpa-ext-btn-primary" id="ak-f-save">保存生效</button>
        </div>
      </div>

      <div class="cpa-ext-card">
        <div class="cpa-ext-card-title" style="flex-wrap:wrap;gap:10px">
          <div class="cpa-ext-tabs" id="ak-status-tabs">
            <button class="cpa-ext-chip active" data-st="all">全部</button>
            <button class="cpa-ext-chip" data-st="active">启用中</button>
            <button class="cpa-ext-chip" data-st="disabled">已停用</button>
            <button class="cpa-ext-chip" data-st="expired">已过期</button>
            <button class="cpa-ext-chip" data-st="quota_exhausted">限额已满</button>
          </div>
          <input type="text" id="ak-search" class="cpa-ext-input" placeholder="搜索名称 / 备注 / Key 前缀..." style="max-width:260px">
        </div>
        <div class="cpa-ext-table-wrap">
          <table class="cpa-ext-table">
            <thead>
              <tr>
                <th>名称 / 状态</th>
                <th>API Key</th>
                <th>权限与限流</th>
                <th>调用统计</th>
                <th>有效期</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody id="ak-rows"><tr><td colspan="6" class="cpa-ext-muted">加载中...</td></tr></tbody>
          </table>
        </div>
      </div>
    `;

    let allKeys = [];
    let summary = {};
    let statusFilter = 'all';
    let revealedIds = new Set();
    let expMode = '0';

    function fmtTs(ts) {
      if (!ts) return '—';
      const d = new Date(ts * 1000);
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function fmtDatetimeLocal(ts) {
      if (!ts) return '';
      const d = new Date(ts * 1000);
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function statusBadge(st) {
      const map = {
        active: ['cpa-ext-badge-ok', '启用'],
        expiring_soon: ['cpa-ext-badge-warn', '即将过期'],
        disabled: ['cpa-ext-badge-muted', '已停用'],
        expired: ['cpa-ext-badge-err', '已过期'],
        quota_exhausted: ['cpa-ext-badge-err', '限额已满'],
      };
      const [cls, text] = map[st] || ['cpa-ext-badge-muted', st || '未知'];
      return `<span class="cpa-ext-badge ${cls}">${text}</span>`;
    }

    function setExpPreset(mode) {
      expMode = mode;
      document.querySelectorAll('#ak-exp-presets .cpa-ext-chip').forEach((c) => {
        c.classList.toggle('active', c.getAttribute('data-exp-days') === mode);
      });
      const inp = document.getElementById('ak-f-exp');
      inp.style.display = mode === 'custom' ? 'block' : 'none';
    }

    function openForm(item) {
      const card = document.getElementById('ak-form-card');
      card.style.display = 'block';
      document.getElementById('ak-form-title').textContent = item ? `编辑 API Key：${item.name}` : '创建新的 API Key';
      document.getElementById('ak-f-id').value = item ? item.id : '';
      document.getElementById('ak-f-name').value = item ? (item.name || '') : '';
      document.getElementById('ak-f-note').value = item ? (item.note || '') : '';
      document.getElementById('ak-f-key').value = '';
      document.getElementById('ak-f-key-wrap').style.display = item ? 'none' : 'block';
      document.getElementById('ak-f-rpm').value = item && item.rpm_limit ? String(item.rpm_limit) : '';
      document.getElementById('ak-f-rpd').value = item && item.rpd_limit ? String(item.rpd_limit) : '';
      document.getElementById('ak-f-quota').value = item && item.quota_requests ? String(item.quota_requests) : '';
      document.getElementById('ak-f-allow').value = item && item.allowed_models ? item.allowed_models.join(', ') : '';
      document.getElementById('ak-f-deny').value = item && item.denied_models ? item.denied_models.join(', ') : '';
      if (item && item.expires_at) {
        setExpPreset('custom');
        document.getElementById('ak-f-exp').value = fmtDatetimeLocal(item.expires_at);
      } else {
        setExpPreset('0');
        document.getElementById('ak-f-exp').value = '';
      }
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function renderStats() {
      const box = document.getElementById('ak-stats');
      const issues = (summary.disabled || 0) + (summary.expired || 0) + (summary.quota_exhausted || 0);
      box.innerHTML = `
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-label">API Key 总数</div><div class="cpa-ext-stat-val">${summary.total || 0}</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-label">启用中</div><div class="cpa-ext-stat-val" style="color:var(--success-text,#10b981)">${summary.active || 0}</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-label">停用 / 过期 / 限满</div><div class="cpa-ext-stat-val">${issues}</div></div>
        <div class="cpa-ext-stat"><div class="cpa-ext-stat-label">今日 / 累计请求</div><div class="cpa-ext-stat-val">${summary.today_requests || 0} <span class="cpa-ext-muted" style="font-size:13px">/ ${summary.total_requests || 0}</span></div></div>
      `;
    }

    function renderTable() {
      const q = (document.getElementById('ak-search').value || '').trim().toLowerCase();
      const rows = allKeys.filter((k) => {
        if (statusFilter === 'active' && k.status !== 'active' && k.status !== 'expiring_soon') return false;
        if (statusFilter !== 'all' && statusFilter !== 'active' && k.status !== statusFilter) return false;
        if (q) {
          const hay = `${k.name || ''} ${k.note || ''} ${k.key || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const tbody = document.getElementById('ak-rows');
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="cpa-ext-muted" style="text-align:center;padding:24px">暂无匹配的 API Key</td></tr>';
        return;
      }

      tbody.innerHTML = rows.map((k) => {
        const revealed = revealedIds.has(k.id);
        const keyDisplay = revealed ? k.key : maskKey(k.key);
        const rules = [];
        if (k.allowed_models && k.allowed_models.length) rules.push(`允许: ${k.allowed_models.join(', ')}`);
        else rules.push('全部模型');
        if (k.denied_models && k.denied_models.length) rules.push(`禁止: ${k.denied_models.join(', ')}`);
        const limits = [];
        if (k.rpm_limit > 0) limits.push(`RPM ${k.rpm_limit}`);
        if (k.rpd_limit > 0) limits.push(`RPD ${k.rpd_limit}`);
        if (k.quota_requests > 0) limits.push(`配额 ${k.stats.total_requests}/${k.quota_requests}`);
        if (!limits.length) limits.push('不限流');

        let expHtml = '<span class="cpa-ext-muted">永不过期</span>';
        if (k.expires_at) {
          const leftDays = Math.ceil((k.expires_at - Date.now() / 1000) / 86400);
          expHtml = `<div>${esc(fmtTs(k.expires_at))}</div><div class="cpa-ext-muted" style="font-size:11px">${leftDays > 0 ? `剩余约 ${leftDays} 天` : '已过期'}</div>`;
        }

        const st = k.stats || {};
        const lastInfo = st.last_used_at ? `${fmtTs(st.last_used_at)}${st.last_model ? ' · ' + st.last_model : ''}` : '从未调用';

        return `
          <tr>
            <td>
              <div style="font-weight:600">${esc(k.name)} ${statusBadge(k.status)}</div>
              ${k.note ? `<div class="cpa-ext-muted" style="font-size:12px;margin-top:2px">${esc(k.note)}</div>` : ''}
            </td>
            <td>
              <div class="cpa-ext-mono" style="font-size:12px;word-break:break-all">${esc(keyDisplay)}</div>
              <div class="cpa-ext-row" style="gap:6px;margin-top:4px">
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-ak-eye="${esc(k.id)}">${revealed ? '隐藏' : '明文'}</button>
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-ak-copy="${esc(k.id)}">复制</button>
              </div>
            </td>
            <td>
              <div style="font-size:12px">${esc(rules.join(' · '))}</div>
              <div class="cpa-ext-muted" style="font-size:12px;margin-top:2px">${esc(limits.join(' · '))}</div>
            </td>
            <td>
              <div style="font-size:12px">今日 <strong>${st.today_requests || 0}</strong> · 累计 <strong>${st.total_requests || 0}</strong>${st.error_requests ? ` <span style="color:#ef4444">(错 ${st.error_requests})</span>` : ''}</div>
              <div class="cpa-ext-muted" style="font-size:11px;margin-top:2px">${esc(lastInfo)}</div>
            </td>
            <td style="font-size:12px">${expHtml}</td>
            <td>
              <div class="cpa-ext-row" style="gap:6px;flex-wrap:wrap">
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-ak-edit="${esc(k.id)}">编辑</button>
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-ak-toggle="${esc(k.id)}">${k.enabled ? '停用' : '启用'}</button>
                <button class="cpa-ext-btn cpa-ext-btn-sm" data-ak-reset="${esc(k.id)}">清零</button>
                <button class="cpa-ext-btn cpa-ext-btn-danger cpa-ext-btn-sm" data-ak-del="${esc(k.id)}">删除</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('[data-ak-eye]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-ak-eye');
          if (revealedIds.has(id)) revealedIds.delete(id); else revealedIds.add(id);
          renderTable();
        };
      });
      tbody.querySelectorAll('[data-ak-copy]').forEach((b) => {
        b.onclick = () => {
          const item = allKeys.find((x) => x.id === b.getAttribute('data-ak-copy'));
          if (item) copyText(item.key, `API Key (${item.name})`);
        };
      });
      tbody.querySelectorAll('[data-ak-edit]').forEach((b) => {
        b.onclick = () => {
          const item = allKeys.find((x) => x.id === b.getAttribute('data-ak-edit'));
          if (item) openForm(item);
        };
      });
      tbody.querySelectorAll('[data-ak-toggle]').forEach((b) => {
        b.onclick = async () => {
          const item = allKeys.find((x) => x.id === b.getAttribute('data-ak-toggle'));
          if (!item) return;
          try {
            await api('/api/api-keys/' + encodeURIComponent(item.id), { method: 'PATCH', body: { enabled: !item.enabled } });
            showToast(`已${item.enabled ? '停用' : '启用'} ${item.name}`, true);
            await loadApiKeys();
          } catch (e) { showToast(e.message, false); }
        };
      });
      tbody.querySelectorAll('[data-ak-reset]').forEach((b) => {
        b.onclick = async () => {
          const item = allKeys.find((x) => x.id === b.getAttribute('data-ak-reset'));
          if (!item || !confirm(`确定重置「${item.name}」的调用计数吗？`)) return;
          try {
            await api('/api/api-keys/' + encodeURIComponent(item.id) + '/reset-usage', { method: 'POST', body: {} });
            showToast(`已重置 ${item.name} 的用量统计`, true);
            await loadApiKeys();
          } catch (e) { showToast(e.message, false); }
        };
      });
      tbody.querySelectorAll('[data-ak-del]').forEach((b) => {
        b.onclick = async () => {
          const item = allKeys.find((x) => x.id === b.getAttribute('data-ak-del'));
          if (!item || !confirm(`确定永久删除 API Key「${item.name}」？使用该 Key 的客户端将立即失效。`)) return;
          try {
            await api('/api/api-keys/' + encodeURIComponent(item.id), { method: 'DELETE' });
            showToast(`已删除 ${item.name}`, true);
            await loadApiKeys();
          } catch (e) { showToast(e.message, false); }
        };
      });
    }

    async function loadApiKeys() {
      const res = await api('/api/api-keys');
      allKeys = res.keys || [];
      summary = res.summary || {};
      renderStats();
      renderTable();
    }

    document.getElementById('ak-open-create').onclick = () => openForm(null);
    document.getElementById('ak-form-close').onclick = () => { document.getElementById('ak-form-card').style.display = 'none'; };
    document.getElementById('ak-f-cancel').onclick = () => { document.getElementById('ak-form-card').style.display = 'none'; };
    document.getElementById('ak-reload').onclick = () => loadApiKeys().then(() => showToast('已刷新 API Key 列表', true)).catch((e) => showToast(e.message, false));
    document.getElementById('ak-search').oninput = renderTable;

    document.querySelectorAll('#ak-status-tabs .cpa-ext-chip').forEach((c) => {
      c.onclick = () => {
        statusFilter = c.getAttribute('data-st');
        document.querySelectorAll('#ak-status-tabs .cpa-ext-chip').forEach((x) => x.classList.remove('active'));
        c.classList.add('active');
        renderTable();
      };
    });
    document.querySelectorAll('#ak-exp-presets .cpa-ext-chip').forEach((c) => {
      c.onclick = () => setExpPreset(c.getAttribute('data-exp-days'));
    });
    document.querySelectorAll('#ak-model-presets [data-mpreset]').forEach((b) => {
      b.onclick = () => { document.getElementById('ak-f-allow').value = b.getAttribute('data-mpreset'); };
    });

    document.getElementById('ak-f-save').onclick = async () => {
      const editId = document.getElementById('ak-f-id').value.trim();
      const name = document.getElementById('ak-f-name').value.trim();
      if (!name) return showToast('请填写名称', false);

      let expiresAt = null;
      if (expMode === 'custom') {
        const dtStr = document.getElementById('ak-f-exp').value;
        if (!dtStr) return showToast('请选择自定义过期时间', false);
        const ms = new Date(dtStr).getTime();
        if (!Number.isFinite(ms)) return showToast('过期时间格式无效', false);
        expiresAt = Math.floor(ms / 1000);
      } else if (expMode !== '0') {
        expiresAt = Math.floor(Date.now() / 1000) + parseInt(expMode, 10) * 86400;
      }

      const payload = {
        name,
        note: document.getElementById('ak-f-note').value.trim(),
        expires_at: expiresAt,
        rpm_limit: parseInt(document.getElementById('ak-f-rpm').value || '0', 10) || 0,
        rpd_limit: parseInt(document.getElementById('ak-f-rpd').value || '0', 10) || 0,
        quota_requests: parseInt(document.getElementById('ak-f-quota').value || '0', 10) || 0,
        allowed_models: document.getElementById('ak-f-allow').value.trim(),
        denied_models: document.getElementById('ak-f-deny').value.trim(),
      };
      if (!editId) {
        const customKey = document.getElementById('ak-f-key').value.trim();
        if (customKey) payload.key = customKey;
      }

      try {
        if (editId) {
          await api('/api/api-keys/' + encodeURIComponent(editId), { method: 'PATCH', body: payload });
          showToast(`已更新 API Key「${name}」`, true);
        } else {
          const res = await api('/api/api-keys', { method: 'POST', body: payload });
          const created = res.item || {};
          showToast(`已创建 API Key「${name}」`, true);
          const banner = document.getElementById('ak-reveal-banner');
          banner.style.display = 'block';
          banner.innerHTML = `
            <div class="cpa-ext-row" style="justify-content:space-between;gap:10px">
              <div>
                <div style="font-weight:600;margin-bottom:4px">新 API Key「${esc(created.name || name)}」已创建并生效</div>
                <div class="cpa-ext-mono" style="word-break:break-all">${esc(created.key || '')}</div>
              </div>
              <div class="cpa-ext-row" style="gap:6px">
                <button class="cpa-ext-btn cpa-ext-btn-primary cpa-ext-btn-sm" id="ak-rev-copy">复制 Key</button>
                <button class="cpa-ext-btn cpa-ext-btn-sm" id="ak-rev-close">关闭</button>
              </div>
            </div>
          `;
          document.getElementById('ak-rev-copy').onclick = () => copyText(created.key || '', '新 API Key');
          document.getElementById('ak-rev-close').onclick = () => { banner.style.display = 'none'; };
        }
        document.getElementById('ak-form-card').style.display = 'none';
        await loadApiKeys();
      } catch (e) { showToast(e.message, false); }
    };

    try { await loadApiKeys(); }
    catch (e) { if (e.status === 401) return renderAuthFallback(root); showToast(e.message, false); }
  }

  function renderPanel() {
    const main = document.querySelector('main.main-content');
    if (!main || !activeTab) return;
    let root = document.getElementById('cpa-ext-panel-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'cpa-ext-panel-root';
      main.appendChild(root);
    }
    if (activeTab === 'ext-accounts') renderAccountsTab(root);
    else if (activeTab === 'ext-proxies') renderProxiesHub(root);
    else if (activeTab === 'ext-apikeys') renderApiKeysTab(root);
    else if (activeTab === 'ext-docs') renderDocsTab(root);
  }

  const ICON_ACCOUNTS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
  const ICON_PROXIES = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/></svg>';
  const ICON_APIKEYS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>';
  const ICON_DOCS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';

  function ensureSidebarInjected() {
    injectStyles();
    const navSection = document.querySelector('aside.sidebar .nav-section');
    if (!navSection) return;
    const collapsed = document.querySelector('aside.sidebar.collapsed') !== null;

    let group = navSection.querySelector('[data-cpa-ext="proxy-nav"]');
    if (!group) {
      group = document.createElement('div');
      group.className = 'nav-group';
      group.setAttribute('data-cpa-ext', 'proxy-nav');
      navSection.appendChild(group);
    }

    const wantsLabel = !collapsed;
    const hasLabel = !!group.querySelector('.nav-group-label');
    const hasButtons = group.querySelectorAll('[data-cpa-ext-item]').length === 4;

    if (!hasButtons || hasLabel !== wantsLabel) {
      const items = [
        ['ext-accounts', ICON_ACCOUNTS, '账号管理', '账号状态、独立代理分配与一键测试'],
        ['ext-proxies', ICON_PROXIES, '代理管理', '托管代理池、账号绑定、订阅分组与测速'],
        ['ext-apikeys', ICON_APIKEYS, 'API Key', '创建/分发 API Key、有效期、限流、模型权限与调用统计'],
        ['ext-docs', ICON_DOCS, '使用文档', '客户端一键接入、在线试调与模型目录'],
      ];
      group.innerHTML = `
        ${wantsLabel ? '<div class="nav-group-label">中转增强</div>' : '<div class="nav-group-divider" aria-hidden="true"></div>'}
        ${items.map(([id, icon, label, title]) => `
          <button type="button" class="nav-item cpa-ext-nav-btn" data-cpa-ext-item="${id}" title="${title}">
            <span class="nav-icon">${icon}</span>
            ${wantsLabel ? `<span class="nav-text"><span class="nav-label">${label}</span></span>` : ''}
          </button>
        `).join('')}
      `;
      group.querySelectorAll('[data-cpa-ext-item]').forEach((btn) => {
        btn.onclick = () => openExtView(btn.getAttribute('data-cpa-ext-item'));
      });
      updateSidebarActive();
    }
  }

  document.addEventListener('click', (e) => {
    const nativeItem = e.target && e.target.closest && e.target.closest('aside.sidebar a.nav-item');
    if (nativeItem && activeTab) closeExtView();
  }, true);

  window.addEventListener('hashchange', () => {
    if (activeTab) closeExtView();
  });

  function startObserver() {
    ensureSidebarInjected();
    const obs = new MutationObserver(() => {
      ensureSidebarInjected();
      if (activeTab && !document.getElementById('cpa-ext-panel-root')) renderPanel();
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver);
  else startObserver();
})();
