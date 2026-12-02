#!/usr/bin/env node
'use strict';

const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const LISTEN_HOST = process.env.GATEWAY_HOST || '0.0.0.0';
const LISTEN_PORT = parseInt(process.env.GATEWAY_PORT || '8317', 10);

const CPA_HOST = process.env.CPA_UPSTREAM_HOST || 'cli-proxy-api';
const CPA_PORT = parseInt(process.env.CPA_UPSTREAM_PORT || '8317', 10);

const SUB_HOST = process.env.SUB_UPSTREAM_HOST || 'sub-manager';
const SUB_PORT = parseInt(process.env.SUB_UPSTREAM_PORT || '8319', 10);

const AUTO_INJECT_SIDEBAR = String(process.env.AUTO_INJECT_SIDEBAR || 'true').toLowerCase() !== 'false';
const SIDEBAR_TAG = '<script src="/sub-manager/sidebar-plugin.js"></script>';

const API_KEYS_FILE = process.env.API_KEYS_FILE || '/data/api-keys.json';
const API_KEY_STATS_FILE = process.env.API_KEY_STATS_FILE || path.join(path.dirname(API_KEYS_FILE), 'api-key-stats.json');

/* ==================== API Key Policy & Usage Engine ==================== */
let keysByValue = new Map();
let lastKeysCheckMs = 0;
let lastKeysMtimeMs = -1;
const rpmWindows = new Map(); // key -> number[] (timestamps in ms)
let statsMap = {};
let statsDirty = false;
let flushTimer = null;

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadStatsInitial() {
  try {
    if (fs.existsSync(API_KEY_STATS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(API_KEY_STATS_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') statsMap = parsed;
    }
  } catch (_) {}
}
loadStatsInitial();

function scheduleStatsFlush() {
  statsDirty = true;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (!statsDirty) return;
    statsDirty = false;
    try {
      const dir = path.dirname(API_KEY_STATS_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmp = API_KEY_STATS_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(statsMap, null, 2), { mode: 0o600 });
      fs.renameSync(tmp, API_KEY_STATS_FILE);
    } catch (_) {}
  }, 1500);
}

function refreshKeysIfNeeded() {
  const now = Date.now();
  if (now - lastKeysCheckMs < 1000) return;
  lastKeysCheckMs = now;
  try {
    const st = fs.statSync(API_KEYS_FILE);
    if (st.mtimeMs === lastKeysMtimeMs) return;
    lastKeysMtimeMs = st.mtimeMs;
    const parsed = JSON.parse(fs.readFileSync(API_KEYS_FILE, 'utf8'));
    const next = new Map();
    for (const item of (parsed && Array.isArray(parsed.keys) ? parsed.keys : [])) {
      const kv = String(item.key || '').trim();
      if (!kv) continue;
      next.set(kv, item);
      // Respect usage resets initiated by sub-manager
      const resetAt = Number(item.reset_at || 0);
      if (resetAt > 0 && statsMap[kv] && Number(statsMap[kv].reset_at || 0) < resetAt) {
        statsMap[kv] = {
          total_requests: 0,
          success_requests: 0,
          error_requests: 0,
          today_date: todayKey(),
          today_requests: 0,
          last_used_at: 0,
          last_model: '',
          reset_at: resetAt,
        };
        rpmWindows.delete(kv);
        scheduleStatsFlush();
      }
    }
    keysByValue = next;
  } catch (_) {}
}

function globMatch(pattern, value) {
  const pat = String(pattern || '').trim().toLowerCase();
  const val = String(value || '').trim().toLowerCase();
  if (!pat) return false;
  if (pat === '*') return true;
  const escaped = pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i').test(val);
}

function isModelAllowed(policy, model) {
  if (!model) return true;
  const allow = Array.isArray(policy.allowed_models) ? policy.allowed_models.filter(Boolean) : [];
  const deny = Array.isArray(policy.denied_models) ? policy.denied_models.filter(Boolean) : [];
  if (deny.length > 0 && deny.some((p) => globMatch(p, model))) return false;
  if (allow.length > 0 && !allow.some((p) => globMatch(p, model))) return false;
  return true;
}

function extractClientApiKey(req, parsedUrl) {
  const auth = String(req.headers['authorization'] || '');
  if (/^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim();
  const xApi = String(req.headers['x-api-key'] || '').trim();
  if (xApi) return xApi;
  const xGoog = String(req.headers['x-goog-api-key'] || '').trim();
  if (xGoog) return xGoog;
  const qKey = parsedUrl.searchParams.get('key');
  return qKey ? qKey.trim() : '';
}

function isManagedApiPath(pathname) {
  if (pathname.startsWith('/v0/management') || pathname.startsWith('/v8/management')) return false;
  return pathname.startsWith('/v1/') || pathname.startsWith('/v1beta/') || pathname === '/v1' || pathname === '/v1beta';
}

function extractModelFromPath(pathname) {
  const m = pathname.match(/^\/v1beta\/models\/([^/:]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function getOrInitStat(kv, resetAt) {
  const today = todayKey();
  let st = statsMap[kv];
  if (!st || Number(st.reset_at || 0) < Number(resetAt || 0)) {
    st = {
      total_requests: 0,
      success_requests: 0,
      error_requests: 0,
      today_date: today,
      today_requests: 0,
      last_used_at: 0,
      last_model: '',
      reset_at: Number(resetAt || 0),
    };
    statsMap[kv] = st;
  } else if (st.today_date !== today) {
    st.today_date = today;
    st.today_requests = 0;
  }
  return st;
}

function recordKeyUsage(policy, statusCode, modelName) {
  if (!policy || !policy.key) return;
  const st = getOrInitStat(policy.key, policy.reset_at);
  st.total_requests += 1;
  st.today_requests += 1;
  if (statusCode >= 200 && statusCode < 400) st.success_requests += 1;
  else st.error_requests += 1;
  st.last_used_at = Math.floor(Date.now() / 1000);
  if (modelName) st.last_model = modelName;
  scheduleStatsFlush();
}

function sendJsonError(res, status, message, type) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: { message, type: type || 'api_key_error', code: status } }));
}

function resolveTarget(reqUrl) {
  if (reqUrl === '/sub-manager' || reqUrl.startsWith('/sub-manager/') || reqUrl.startsWith('/sub-manager?')) {
    const stripped = reqUrl.slice('/sub-manager'.length) || '/';
    return { host: SUB_HOST, port: SUB_PORT, path: stripped.startsWith('/') ? stripped : '/' + stripped };
  }
  return { host: CPA_HOST, port: CPA_PORT, path: reqUrl };
}

function isManagementHtmlRequest(req) {
  if (!AUTO_INJECT_SIDEBAR || req.method !== 'GET') return false;
  const pathname = (req.url || '').split('?')[0];
  return pathname === '/management.html';
}

function injectSidebarScript(html) {
  if (html.includes('/sub-manager/sidebar-plugin.js')) return html;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => `${m}\n    ${SIDEBAR_TAG}`);
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `    ${SIDEBAR_TAG}\n  </head>`);
  return `${SIDEBAR_TAG}\n${html}`;
}

function forwardRequest(req, res, target, bufferedBody, policy, modelName, isModelsList) {
  const shouldInject = isManagementHtmlRequest(req);
  const hasModelFilter = Boolean(
    isModelsList &&
    policy &&
    ((Array.isArray(policy.allowed_models) && policy.allowed_models.length > 0) ||
      (Array.isArray(policy.denied_models) && policy.denied_models.length > 0))
  );
  const headers = Object.assign({}, req.headers);
  const remoteIp = req.socket.remoteAddress || '';
  const cleanIp = remoteIp.startsWith('::ffff:') ? remoteIp.slice(7) : remoteIp;
  headers['x-forwarded-for'] = headers['x-forwarded-for']
    ? `${headers['x-forwarded-for']}, ${cleanIp}`
    : cleanIp;
  headers['x-forwarded-proto'] = headers['x-forwarded-proto'] || 'http';
  if (shouldInject || hasModelFilter) {
    delete headers['accept-encoding'];
  }
  if (bufferedBody !== null) {
    headers['content-length'] = String(bufferedBody.length);
    delete headers['transfer-encoding'];
  }

  const proxyReq = http.request(
    {
      hostname: target.host,
      port: target.port,
      path: target.path,
      method: req.method,
      headers,
      timeout: 0,
    },
    (proxyRes) => {
      if (policy && !isModelsList) {
        recordKeyUsage(policy, proxyRes.statusCode || 502, modelName);
      }

      const contentType = String(proxyRes.headers['content-type'] || '').toLowerCase();
      if (shouldInject && proxyRes.statusCode === 200 && contentType.includes('text/html') && !proxyRes.headers['content-encoding']) {
        const chunks = [];
        proxyRes.on('data', (chunk) => chunks.push(chunk));
        proxyRes.on('end', () => {
          const original = Buffer.concat(chunks).toString('utf8');
          const injected = Buffer.from(injectSidebarScript(original), 'utf8');
          const respHeaders = Object.assign({}, proxyRes.headers);
          respHeaders['content-length'] = String(injected.length);
          delete respHeaders['transfer-encoding'];
          res.writeHead(proxyRes.statusCode, proxyRes.statusMessage, respHeaders);
          res.end(injected);
        });
        return;
      }

      if (hasModelFilter && proxyRes.statusCode === 200 && contentType.includes('application/json') && !proxyRes.headers['content-encoding']) {
        const chunks = [];
        proxyRes.on('data', (chunk) => chunks.push(chunk));
        proxyRes.on('end', () => {
          let outBuf = Buffer.concat(chunks);
          try {
            const payload = JSON.parse(outBuf.toString('utf8'));
            if (payload && Array.isArray(payload.data)) {
              payload.data = payload.data.filter((m) => isModelAllowed(policy, m && m.id));
              outBuf = Buffer.from(JSON.stringify(payload), 'utf8');
            }
          } catch (_) {}
          const respHeaders = Object.assign({}, proxyRes.headers);
          respHeaders['content-length'] = String(outBuf.length);
          delete respHeaders['transfer-encoding'];
          res.writeHead(proxyRes.statusCode, proxyRes.statusMessage, respHeaders);
          res.end(outBuf);
        });
        return;
      }

      res.writeHead(proxyRes.statusCode || 502, proxyRes.statusMessage, proxyRes.headers);
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    if (policy && !isModelsList) {
      recordKeyUsage(policy, 502, modelName);
    }
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: { message: `Gateway upstream error: ${err.message}`, type: 'gateway_error' } }));
    } else {
      res.end();
    }
  });

  req.on('aborted', () => {
    proxyReq.destroy();
  });

  if (bufferedBody !== null) {
    proxyReq.end(bufferedBody);
  } else {
    req.pipe(proxyReq);
  }
}

const server = http.createServer((req, res) => {
  // Browser hitting root "/" redirects cleanly to the unified management panel
  if ((req.method === 'GET' || req.method === 'HEAD') && req.url === '/') {
    const accept = String(req.headers['accept'] || '');
    if (accept.includes('text/html')) {
      res.writeHead(302, { Location: '/management.html' });
      res.end();
      return;
    }
  }

  const target = resolveTarget(req.url || '/');
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', 'http://localhost');
  } catch (_) {
    parsedUrl = { pathname: req.url || '/', searchParams: new URLSearchParams() };
  }

  // Enforce API key policies on downstream inference & model endpoints
  if (isManagedApiPath(parsedUrl.pathname)) {
    refreshKeysIfNeeded();
    const clientKey = extractClientApiKey(req, parsedUrl);
    const policy = clientKey ? keysByValue.get(clientKey) : null;
    const isModelsList = req.method === 'GET' && (parsedUrl.pathname === '/v1/models' || parsedUrl.pathname === '/v1beta/models');

    if (policy) {
      if (policy.enabled === false) {
        return sendJsonError(res, 403, 'API key is disabled', 'api_key_disabled');
      }
      const nowSec = Math.floor(Date.now() / 1000);
      if (policy.expires_at && nowSec > Number(policy.expires_at)) {
        return sendJsonError(res, 401, 'API key has expired', 'api_key_expired');
      }
      if (!isModelsList) {
        const st = getOrInitStat(policy.key, policy.reset_at);
        const quota = Number(policy.quota_requests || 0);
        if (quota > 0 && st.total_requests >= quota) {
          return sendJsonError(res, 429, `API key request quota exhausted (${st.total_requests}/${quota})`, 'quota_exhausted');
        }
        const rpd = Number(policy.rpd_limit || 0);
        if (rpd > 0 && st.today_requests >= rpd) {
          return sendJsonError(res, 429, `Daily request limit exceeded (${st.today_requests}/${rpd})`, 'rate_limit_exceeded');
        }
        const rpm = Number(policy.rpm_limit || 0);
        if (rpm > 0) {
          const nowMs = Date.now();
          const win = (rpmWindows.get(policy.key) || []).filter((ts) => nowMs - ts < 60000);
          if (win.length >= rpm) {
            rpmWindows.set(policy.key, win);
            return sendJsonError(res, 429, `RPM rate limit exceeded (${rpm}/min)`, 'rate_limit_exceeded');
          }
          win.push(nowMs);
          rpmWindows.set(policy.key, win);
        }
      }

      const pathModel = extractModelFromPath(parsedUrl.pathname);
      if (pathModel && !isModelAllowed(policy, pathModel)) {
        return sendJsonError(res, 403, `Model "${pathModel}" is not allowed for this API key`, 'model_not_allowed');
      }

      const hasModelRules =
        (Array.isArray(policy.allowed_models) && policy.allowed_models.length > 0) ||
        (Array.isArray(policy.denied_models) && policy.denied_models.length > 0);
      const isJsonPost =
        req.method === 'POST' &&
        !pathModel &&
        String(req.headers['content-type'] || '').toLowerCase().includes('application/json');

      if (isJsonPost && hasModelRules) {
        const chunks = [];
        let totalBytes = 0;
        const MAX_INSPECT = 10 * 1024 * 1024;
        req.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes <= MAX_INSPECT) chunks.push(chunk);
        });
        req.on('end', () => {
          if (totalBytes > MAX_INSPECT) {
            return sendJsonError(res, 413, 'Request body too large for model policy inspection', 'payload_too_large');
          }
          const bodyBuf = Buffer.concat(chunks);
          let reqModel = '';
          try {
            const parsedBody = JSON.parse(bodyBuf.toString('utf8'));
            if (parsedBody && typeof parsedBody.model === 'string') reqModel = parsedBody.model.trim();
          } catch (_) {}
          if (reqModel && !isModelAllowed(policy, reqModel)) {
            return sendJsonError(res, 403, `Model "${reqModel}" is not allowed for this API key`, 'model_not_allowed');
          }
          forwardRequest(req, res, target, bodyBuf, policy, reqModel, isModelsList);
        });
        return;
      }

      return forwardRequest(req, res, target, null, policy, pathModel, isModelsList);
    }
  }

  forwardRequest(req, res, target, null, null, '', false);
});

// Support WebSocket / HTTP Upgrade tunneling transparently (e.g. /v1/realtime, /v1/tunnel)
server.on('upgrade', (req, clientSocket, head) => {
  const target = resolveTarget(req.url || '/');
  const upstreamSocket = net.connect(target.port, target.host, () => {
    let rawReq = `${req.method} ${target.path} HTTP/${req.httpVersion}\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      rawReq += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    }
    rawReq += '\r\n';
    upstreamSocket.write(rawReq);
    if (head && head.length) upstreamSocket.write(head);
    upstreamSocket.pipe(clientSocket);
    clientSocket.pipe(upstreamSocket);
  });

  upstreamSocket.on('error', () => clientSocket.destroy());
  clientSocket.on('error', () => upstreamSocket.destroy());
});

server.requestTimeout = 0;
server.headersTimeout = 60000;
server.keepAliveTimeout = 65000;

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(
    `CLIProxyAPI Unified Gateway listening on http://${LISTEN_HOST}:${LISTEN_PORT} -> CPA(${CPA_HOST}:${CPA_PORT}), SubMgr(${SUB_HOST}:${SUB_PORT}), AutoInjectSidebar=${AUTO_INJECT_SIDEBAR}`
  );
});
