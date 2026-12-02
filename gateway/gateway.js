#!/usr/bin/env node
'use strict';

const http = require('http');
const net = require('net');

const LISTEN_HOST = process.env.GATEWAY_HOST || '0.0.0.0';
const LISTEN_PORT = parseInt(process.env.GATEWAY_PORT || '8317', 10);

const CPA_HOST = process.env.CPA_UPSTREAM_HOST || 'cli-proxy-api';
const CPA_PORT = parseInt(process.env.CPA_UPSTREAM_PORT || '8317', 10);

const SUB_HOST = process.env.SUB_UPSTREAM_HOST || 'sub-manager';
const SUB_PORT = parseInt(process.env.SUB_UPSTREAM_PORT || '8319', 10);

const AUTO_INJECT_SIDEBAR = String(process.env.AUTO_INJECT_SIDEBAR || 'true').toLowerCase() !== 'false';
const SIDEBAR_TAG = '<script src="/sub-manager/sidebar-plugin.js"></script>';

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
  if (html.includes('/sub-manager/sidebar-plugin.js')) {
    return html;
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => `${m}\n    ${SIDEBAR_TAG}`);
  }
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `    ${SIDEBAR_TAG}\n  </head>`);
  }
  return `${SIDEBAR_TAG}\n${html}`;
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
  const shouldInject = isManagementHtmlRequest(req);
  const headers = Object.assign({}, req.headers);
  const remoteIp = req.socket.remoteAddress || '';
  const cleanIp = remoteIp.startsWith('::ffff:') ? remoteIp.slice(7) : remoteIp;
  headers['x-forwarded-for'] = headers['x-forwarded-for']
    ? `${headers['x-forwarded-for']}, ${cleanIp}`
    : cleanIp;
  headers['x-forwarded-proto'] = headers['x-forwarded-proto'] || 'http';
  if (shouldInject) {
    // Request uncompressed HTML so we can reliably inject the sidebar script on the fly
    delete headers['accept-encoding'];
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

      res.writeHead(proxyRes.statusCode || 502, proxyRes.statusMessage, proxyRes.headers);
      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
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

  req.pipe(proxyReq);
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
