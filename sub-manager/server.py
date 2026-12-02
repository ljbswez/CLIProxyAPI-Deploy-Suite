#!/usr/bin/env python3
"""Unified Backend for CLIProxyAPI Sidebar Extensions:
- Accounts summary & live model test
- Managed Proxy Pool (auto per-subscription Mihomo listeners + custom proxies),
  real egress testing (IP/country/latency/Google), batch account binding, global proxy setting
- Clash subscription link management & Mihomo hot-reload
- Mihomo proxy groups, delay tests & live connections
"""

import json
import os
import pathlib
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = pathlib.Path(os.environ.get("BASE_DIR", str(pathlib.Path(__file__).resolve().parent.parent)))
DATA_DIR = pathlib.Path(os.environ.get("DATA_DIR", str(BASE_DIR / "data")))
PLUGIN_JS_FILE = pathlib.Path(os.environ.get("PLUGIN_JS_FILE", str(pathlib.Path(__file__).resolve().parent / "sidebar-plugin.js")))
JP_DIR = pathlib.Path(os.environ.get("JP_PROXY_DIR", str(DATA_DIR / "jp-proxy")))
SUBS_FILE = JP_DIR / "subscriptions.json"
PROXIES_FILE = JP_DIR / "custom-proxies.json"
PROXY_TESTS_FILE = JP_DIR / "proxy-test-cache.json"
MIHOMO_CFG = JP_DIR / "config.yaml"
CREDS_FILE = pathlib.Path(os.environ.get("CREDS_FILE", str(DATA_DIR / "access-credentials.json")))
AUTHS_DIR = pathlib.Path(os.environ.get("AUTHS_DIR", str(DATA_DIR / "auths")))

MIHOMO_API = os.environ.get("MIHOMO_API", "http://jp-proxy:9090")
CPA_API = os.environ.get("CPA_API", "http://cli-proxy-api:8317")
LISTEN_HOST = os.environ.get("SUB_MGR_HOST", "0.0.0.0")
LISTEN_PORT = int(os.environ.get("SUB_MGR_PORT", "8319"))
LAN_IP = os.environ.get("SUB_MGR_LAN_IP", "")
JP_PROXY_HOST = os.environ.get("JP_PROXY_HOST", "jp-proxy")
JP_PROXY_CONTAINER = os.environ.get("JP_PROXY_CONTAINER", "")

DEFAULT_JP_FILTER = "(?i)日本|JP"
DEFAULT_JP_EXCLUDE = "(?i)cdn|ipv6|剩余|到期|重置|官网|更新|订阅|流量|套餐"
DEFAULT_INFO_EXCLUDE = "(?i)剩余|到期|重置|官网|更新|订阅|流量|套餐"


def load_secrets():
    mgmt_key = os.environ.get("MANAGEMENT_KEY", "").strip()
    if not mgmt_key and CREDS_FILE.exists():
        try:
            creds = json.loads(CREDS_FILE.read_text(encoding="utf-8"))
            mgmt_key = str(creds.get("management_key", "")).strip()
        except Exception:
            pass
    secret = os.environ.get("MIHOMO_SECRET", "").strip()
    if not secret and MIHOMO_CFG.exists():
        m = re.search(r"^secret:\s*(.+)$", MIHOMO_CFG.read_text(encoding="utf-8"), re.M)
        if m:
            secret = m.group(1).strip().strip("'\"")
    return mgmt_key, secret


def yq(val: str) -> str:
    return json.dumps(str(val), ensure_ascii=False)


def mask_url(url: str) -> str:
    try:
        u = urllib.parse.urlparse(url)
        host = u.hostname or ""
        port = f":{u.port}" if u.port else ""
        auth = "***@" if (u.username or u.password) else ""
        path = (u.path[:24] + ("..." if len(u.path) > 24 or u.query else "")) if u.path and u.path != "/" else ""
        return f"{u.scheme}://{auth}{host}{port}{path}"
    except Exception:
        return "***"


def load_subs():
    if SUBS_FILE.exists():
        data = json.loads(SUBS_FILE.read_text(encoding="utf-8"))
        compute_listener_plan(data)
        return data
    return {"subscriptions": []}


def load_custom_proxies():
    if PROXIES_FILE.exists():
        try:
            return json.loads(PROXIES_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"proxies": []}


def save_custom_proxies(data: dict):
    PROXIES_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def load_test_cache():
    if PROXY_TESTS_FILE.exists():
        try:
            return json.loads(PROXY_TESTS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def save_test_cache(cache: dict):
    try:
        PROXY_TESTS_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception:
        pass


def compute_listener_plan(subs_data: dict):
    """Keep each group's port reserved when subscriptions are disabled or removed."""
    subs = [s for s in subs_data.get("subscriptions", []) if s.get("enabled", True) and s.get("url")]
    listeners = []
    ports = subs_data.setdefault("listener_ports", {})
    used_ports = set(ports.values())

    def port_for(listener_id):
        if listener_id not in ports:
            port = 7891
            while port in used_ports:
                port += 1
            ports[listener_id] = port
            used_ports.add(port)
        return ports[listener_id]

    for idx, s in enumerate(subs, 1):
        sid = re.sub(r"[^a-zA-Z0-9_-]", "", str(s.get("id") or f"sub{idx}")) or f"sub{idx}"
        sname = str(s.get("name") or f"订阅{idx}").strip()
        if s.get("include_in_jp_auto", True):
            gname = f"🇯🇵 {sname}-日本优选"
            port = port_for(f"auto_{sid}_jp")
            listeners.append({
                "id": f"auto_{sid}_jp",
                "listener_name": f"l_{sid}_jp",
                "port": port,
                "url": f"http://jp-proxy:{port}",
                "label": gname,
                "group": gname,
                "kind": "subscription_group",
                "note": f"订阅「{sname}」专属非 CDN 日本专线优选入口",
            })
        all_gname = f"📦 {sname}-全部节点"
        port = port_for(f"auto_{sid}_all")
        listeners.append({
            "id": f"auto_{sid}_all",
            "listener_name": f"l_{sid}_all",
            "port": port,
            "url": f"http://jp-proxy:{port}",
            "label": all_gname,
            "group": all_gname,
            "kind": "subscription_group",
            "note": f"订阅「{sname}」全节点入口（可在节点测速页手动指定任意国家节点）",
        })
    return listeners


def render_mihomo_yaml(subs_data: dict, secret: str) -> str:
    subs = [s for s in subs_data.get("subscriptions", []) if s.get("enabled", True) and s.get("url")]
    if not subs:
        raise ValueError("至少需要保留 1 条已启用的订阅链接")

    listeners = compute_listener_plan(subs_data)

    lines = [
        "mixed-port: 7890",
        "allow-lan: true",
        "bind-address: '*'",
        "mode: rule",
        "log-level: warning",
        "ipv6: false",
        "external-controller: 0.0.0.0:9090",
        "external-ui: ui",
        f"secret: {yq(secret)}",
        "profile:",
        "  store-selected: true",
        "  store-fake-ip: false",
        "",
    ]

    if listeners:
        lines.append("listeners:")
        for l in listeners:
            lines.extend([
                f"  - name: {yq(l['listener_name'])}",
                "    type: mixed",
                f"    port: {l['port']}",
                "    listen: 0.0.0.0",
                f"    proxy: {yq(l['group'])}",
            ])
        lines.append("")

    lines.append("proxy-providers:")

    jp_auto_providers = []
    sub_groups = []
    top_members = []

    for idx, s in enumerate(subs, 1):
        sid = re.sub(r"[^a-zA-Z0-9_-]", "", str(s.get("id") or f"sub{idx}")) or f"sub{idx}"
        pname = f"provider_{sid}"
        sname = str(s.get("name") or f"订阅{idx}").strip()
        url = str(s["url"]).strip()
        interval = max(600, int(s.get("interval") or 21600))
        prefix = f"[{sname}] "

        lines.extend([
            f"  {pname}:",
            "    type: http",
            f"    url: {yq(url)}",
            f"    path: {yq(f'./providers/{sid}.yaml')}",
            f"    interval: {interval}",
            "    header:",
            "      User-Agent:",
            '      - "clash-verge/v2.0.0"',
            "    override:",
            f"      additional-prefix: {yq(prefix)}",
            "    health-check:",
            "      enable: true",
            "      url: https://www.gstatic.com/generate_204",
            "      interval: 300",
        ])

        if s.get("include_in_jp_auto", True):
            jp_auto_providers.append(pname)
            jp_gname = f"🇯🇵 {sname}-日本优选"
            top_members.append(jp_gname)
            sub_groups.append({
                "name": jp_gname,
                "type": "url-test",
                "use": [pname],
                "filter": s.get("jp_filter") or DEFAULT_JP_FILTER,
                "exclude-filter": s.get("jp_exclude") or DEFAULT_JP_EXCLUDE,
                "url": "https://www.gstatic.com/generate_204",
                "interval": 60,
                "tolerance": 20,
            })

        all_gname = f"📦 {sname}-全部节点"
        sub_groups.append({
            "name": all_gname,
            "type": "select",
            "use": [pname],
            "exclude-filter": DEFAULT_INFO_EXCLUDE,
            "_all_top": all_gname,
        })

    ordered_top = []
    if jp_auto_providers:
        ordered_top.append("⚡ 全部日本专线自动优选")
    ordered_top.extend(top_members)
    for g in sub_groups:
        if "_all_top" in g:
            ordered_top.append(g["_all_top"])

    lines.extend([
        "",
        "proxy-groups:",
        f"  - name: {yq('🎯 中转站出口')}",
        "    type: select",
        "    proxies:",
    ])
    for m in ordered_top:
        lines.append(f"      - {yq(m)}")

    if jp_auto_providers:
        lines.extend([
            f"  - name: {yq('⚡ 全部日本专线自动优选')}",
            "    type: url-test",
            "    use:",
        ])
        for p in jp_auto_providers:
            lines.append(f"      - {p}")
        lines.extend([
            f"    filter: {yq(DEFAULT_JP_FILTER)}",
            f"    exclude-filter: {yq(DEFAULT_JP_EXCLUDE)}",
            "    url: https://www.gstatic.com/generate_204",
            "    interval: 60",
            "    tolerance: 20",
        ])

    for g in sub_groups:
        lines.extend([
            f"  - name: {yq(g['name'])}",
            f"    type: {g['type']}",
            "    use:",
        ])
        for p in g["use"]:
            lines.append(f"      - {p}")
        if g.get("filter"):
            lines.append(f"    filter: {yq(g['filter'])}")
        if g.get("exclude-filter"):
            lines.append(f"    exclude-filter: {yq(g['exclude-filter'])}")
        if g["type"] == "url-test":
            lines.extend([
                f"    url: {g['url']}",
                f"    interval: {g['interval']}",
                f"    tolerance: {g['tolerance']}",
            ])

    lines.extend([
        "",
        "rules:",
        f"  - {yq('MATCH,🎯 中转站出口')}",
        "",
    ])
    return "\n".join(lines)


def mihomo_request(method: str, path: str, body=None, timeout: int = 12):
    _, secret = load_secrets()
    url = f"{MIHOMO_API}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Authorization": f"Bearer {secret}"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as r:
        raw = r.read().decode("utf-8", errors="replace")
        return r.status, (json.loads(raw) if raw.strip().startswith("{") else raw)


def cpa_request(method: str, path: str, body=None, headers=None, timeout: int = 25):
    url = f"{CPA_API}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req_headers = dict(headers or {})
    if data is not None and "Content-Type" not in req_headers:
        req_headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, method=method, headers=req_headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=timeout) as r:
            raw = r.read().decode("utf-8", errors="replace")
            try:
                return r.status, json.loads(raw)
            except Exception:
                return r.status, raw
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw


def get_jp_proxy_container_ip() -> str:
    # 1. Standard Docker Compose DNS resolution (preferred, no Docker socket needed)
    if JP_PROXY_HOST:
        try:
            ip = socket.gethostbyname(JP_PROXY_HOST)
            if ip:
                return ip
        except Exception:
            pass
    # 2. Optional fallback for host/systemd mode when JP_PROXY_CONTAINER is configured
    if JP_PROXY_CONTAINER:
        try:
            out = subprocess.check_output(
                ["docker", "inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", JP_PROXY_CONTAINER],
                timeout=5,
            ).decode("utf-8").strip()
            if out:
                return out
        except Exception:
            pass
    return ""


def probe_proxy_egress(proxy_url: str) -> dict:
    """Test real egress IP, country, latency, and Google 204 connectivity via curl."""
    actual_url = proxy_url.strip()
    parsed = urllib.parse.urlparse(actual_url)
    if parsed.hostname == "jp-proxy":
        cip = get_jp_proxy_container_ip()
        if not cip:
            return {"ok": False, "error": "无法解析 jp-proxy 容器 IP", "checked_at": int(time.time())}
        actual_url = actual_url.replace("://jp-proxy:", f"://{cip}:", 1)

    t0 = time.time()
    clean_env = {k: v for k, v in os.environ.items() if k.lower() not in ("http_proxy", "https_proxy", "all_proxy", "no_proxy")}
    try:
        p1 = subprocess.run(
            ["curl", "-fsS", "--noproxy", "", "--proxy", actual_url, "--max-time", "10", "https://www.cloudflare.com/cdn-cgi/trace"],
            capture_output=True, text=True, timeout=12, env=clean_env,
        )
        latency_ms = int((time.time() - t0) * 1000)
        if p1.returncode != 0:
            err = (p1.stderr or p1.stdout or f"curl exit {p1.returncode}").strip()
            return {"ok": False, "latency_ms": latency_ms, "error": err[:200], "checked_at": int(time.time())}
        m_ip = re.search(r"^ip=(.+)$", p1.stdout, re.M)
        m_loc = re.search(r"^loc=(.+)$", p1.stdout, re.M)
        m_colo = re.search(r"^colo=(.+)$", p1.stdout, re.M)

        google_ok = False
        try:
            p2 = subprocess.run(
                ["curl", "-sS", "-o", "/dev/null", "-w", "%{http_code}", "--noproxy", "", "--proxy", actual_url, "--max-time", "8", "https://www.gstatic.com/generate_204"],
                capture_output=True, text=True, timeout=10, env=clean_env,
            )
            google_ok = p2.returncode == 0 and p2.stdout.strip() in ("204", "200")
        except Exception:
            google_ok = False
        return {
            "ok": True,
            "ip": m_ip.group(1).strip() if m_ip else "",
            "country": m_loc.group(1).strip() if m_loc else "",
            "colo": m_colo.group(1).strip() if m_colo else "",
            "google_ok": google_ok,
            "latency_ms": latency_ms,
            "checked_at": int(time.time()),
        }
    except Exception as e:
        return {"ok": False, "latency_ms": int((time.time() - t0) * 1000), "error": str(e)[:200], "checked_at": int(time.time())}


def apply_subscriptions(subs_data: dict, reload_mihomo: bool = True):
    _, secret = load_secrets()
    new_yaml = render_mihomo_yaml(subs_data, secret)
    prev_yaml = MIHOMO_CFG.read_text(encoding="utf-8") if MIHOMO_CFG.exists() else None
    prev_subs = SUBS_FILE.read_text(encoding="utf-8") if SUBS_FILE.exists() else None

    (JP_DIR / "providers").mkdir(parents=True, exist_ok=True)
    SUBS_FILE.write_text(json.dumps(subs_data, ensure_ascii=False, indent=2), encoding="utf-8")
    MIHOMO_CFG.write_text(new_yaml, encoding="utf-8")

    if reload_mihomo:
        try:
            mihomo_request("PUT", "/configs?force=true", {"path": "/root/.config/mihomo/config.yaml"}, timeout=20)
        except Exception as e:
            if prev_yaml is not None:
                MIHOMO_CFG.write_text(prev_yaml, encoding="utf-8")
            if prev_subs is not None:
                SUBS_FILE.write_text(prev_subs, encoding="utf-8")
            raise RuntimeError(f"Mihomo 重载配置失败，已自动回滚: {e}")


def resolve_leaf(proxies_map: dict, start_name: str):
    cur = start_name
    seen = set()
    while cur in proxies_map and cur not in seen:
        seen.add(cur)
        nxt = proxies_map[cur].get("now")
        if not nxt:
            break
        cur = nxt
    return cur


def get_accounts_data():
    mgmt_key, _ = load_secrets()
    auth_h = {"Authorization": f"Bearer {mgmt_key}"}
    st, af_data = cpa_request("GET", "/v0/management/auth-files", headers=auth_h, timeout=10)
    if st != 200 or not isinstance(af_data, dict):
        raise RuntimeError(f"获取认证文件失败: HTTP {st}")
    files = af_data.get("files") or []
    _, px_cfg = cpa_request("GET", "/v0/management/proxy-url", headers=auth_h, timeout=5)
    global_proxy = px_cfg.get("proxy-url", "") if isinstance(px_cfg, dict) else ""

    accounts = []
    for f in files:
        fname = f.get("name") or ""
        proxy_url = ""
        if fname and "/" not in fname and "\\" not in fname:
            fpath = AUTHS_DIR / fname
            if fpath.is_file():
                try:
                    raw_j = json.loads(fpath.read_text(encoding="utf-8"))
                    proxy_url = str(raw_j.get("proxy_url") or raw_j.get("proxy-url") or "").strip()
                except Exception:
                    pass
        models = []
        if fname:
            mst, mdata = cpa_request(
                "GET",
                "/v0/management/auth-files/models?name=" + urllib.parse.quote(fname, safe=""),
                headers=auth_h,
                timeout=6,
            )
            if mst == 200 and isinstance(mdata, dict):
                raw_m = mdata.get("models") or []
                models = [m.get("id") if isinstance(m, dict) else str(m) for m in raw_m]
        accounts.append({
            "name": fname,
            "auth_index": f.get("auth_index", ""),
            "provider": f.get("provider") or f.get("type") or "",
            "account": f.get("account") or f.get("email") or f.get("label") or fname,
            "email": f.get("email") or "",
            "label": f.get("label") or "",
            "project_id": f.get("project_id") or "",
            "status": f.get("status") or "",
            "status_message": f.get("status_message") or "",
            "disabled": bool(f.get("disabled")),
            "unavailable": bool(f.get("unavailable")),
            "cooldowns": f.get("cooldowns") or [],
            "success": int(f.get("success") or 0),
            "failed": int(f.get("failed") or 0),
            "updated_at": f.get("updated_at") or f.get("modtime") or "",
            "proxy_url": proxy_url,
            "models": models,
        })
    return accounts, global_proxy


def build_managed_proxies():
    subs_data = load_subs()
    custom_data = load_custom_proxies()
    cache = load_test_cache()
    accounts, global_proxy = get_accounts_data()

    pmap = {}
    try:
        _, px = mihomo_request("GET", "/proxies")
        pmap = px.get("proxies", {})
    except Exception:
        pass

    entries = [
        {
            "id": "builtin_main",
            "label": "🎯 中转站默认入口（跟随主策略组）",
            "url": "http://jp-proxy:7890",
            "group": "🎯 中转站出口",
            "kind": "builtin_main",
            "note": "默认全局入口，受主策略组「🎯 中转站出口」控制（默认全部日本专线自动优选）",
            "editable": False,
        }
    ]
    for l in compute_listener_plan(subs_data):
        entries.append({
            "id": l["id"],
            "label": l["label"],
            "url": l["url"],
            "group": l["group"],
            "kind": l["kind"],
            "note": l["note"],
            "editable": False,
        })
    for cp in custom_data.get("proxies", []):
        entries.append({
            "id": cp["id"],
            "label": cp.get("label") or mask_url(cp.get("url", "")),
            "url": cp.get("url", ""),
            "group": "",
            "kind": "custom",
            "note": cp.get("note", ""),
            "editable": True,
        })

    # Attach live leaf, test snapshot, global flag & bound accounts
    for e in entries:
        u = e["url"].strip()
        e["url_masked"] = mask_url(u)
        e["is_global"] = (u == global_proxy.strip())
        e["leaf"] = resolve_leaf(pmap, e["group"]) if e.get("group") and pmap else ""
        e["test"] = cache.get(u)
        bound = []
        for a in accounts:
            ap = a["proxy_url"].strip()
            if ap and ap == u:
                bound.append({"name": a["name"], "account": a["account"], "provider": a["provider"], "mode": "explicit"})
            elif not ap and e["is_global"]:
                bound.append({"name": a["name"], "account": a["account"], "provider": a["provider"], "mode": "inherit"})
        e["bound_accounts"] = bound
        e["explicit_count"] = sum(1 for b in bound if b["mode"] == "explicit")
        e["inherit_count"] = sum(1 for b in bound if b["mode"] == "inherit")

    return entries, accounts, global_proxy


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        sys.stderr.write(f"[sub-mgr] {self.address_string()} - {fmt % args}\n")

    def _send_json(self, code: int, obj: dict):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _check_auth(self) -> bool:
        mgmt_key, _ = load_secrets()
        got = self.headers.get("X-Management-Key", "").strip()
        if not got:
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                got = auth[7:].strip()
        if not mgmt_key or got != mgmt_key:
            self._send_json(401, {"error": "管理密钥不正确或未提供"})
            return False
        return True

    def _read_json(self):
        ln = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(ln) if ln > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/sidebar-plugin.js":
            if not PLUGIN_JS_FILE.exists():
                return self._send_json(404, {"error": "sidebar-plugin.js not found"})
            raw = PLUGIN_JS_FILE.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return

        if parsed.path == "/healthz":
            return self._send_json(200, {"status": "ok"})

        if parsed.path == "/api/proxies":
            if not self._check_auth():
                return
            try:
                entries, accounts, global_proxy = build_managed_proxies()
                return self._send_json(200, {
                    "proxies": entries,
                    "accounts": accounts,
                    "global_proxy": global_proxy,
                })
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        if parsed.path == "/api/accounts-summary":
            if not self._check_auth():
                return
            try:
                entries, accounts, global_proxy = build_managed_proxies()
                pmap = {}
                try:
                    _, px = mihomo_request("GET", "/proxies")
                    pmap = px.get("proxies", {})
                except Exception:
                    pass
                current_group = pmap.get("🎯 中转站出口", {}).get("now", "")
                current_leaf = resolve_leaf(pmap, "🎯 中转站出口") if pmap else ""
                proxy_choices = [
                    {
                        "id": e["id"],
                        "label": e["label"],
                        "url": e["url"],
                        "kind": e["kind"],
                        "leaf": e["leaf"],
                        "is_global": e["is_global"],
                        "test": e["test"],
                    }
                    for e in entries
                ]
                return self._send_json(200, {
                    "accounts": accounts,
                    "global_proxy": global_proxy,
                    "current_group": current_group,
                    "current_leaf": current_leaf,
                    "proxy_choices": proxy_choices,
                })
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        if parsed.path == "/api/groups":
            if not self._check_auth():
                return
            try:
                _, px = mihomo_request("GET", "/proxies")
                pmap = px.get("proxies", {})
                groups = []
                top = pmap.get("🎯 中转站出口", {})
                order = ["🎯 中转站出口"] + list(top.get("all", []))
                seen = set()
                for gname in order:
                    if gname in seen or gname not in pmap:
                        continue
                    g = pmap[gname]
                    if g.get("type") not in ("Selector", "URLTest", "Fallback", "LoadBalance"):
                        continue
                    seen.add(gname)
                    members = []
                    for mname in g.get("all", []):
                        mobj = pmap.get(mname, {})
                        hist = mobj.get("history") or []
                        delay = hist[-1].get("delay") if hist else None
                        members.append({
                            "name": mname,
                            "type": mobj.get("type", ""),
                            "alive": mobj.get("alive", True),
                            "delay": delay,
                            "now": mobj.get("now"),
                        })
                    groups.append({
                        "name": gname,
                        "type": g.get("type"),
                        "now": g.get("now", ""),
                        "leaf": resolve_leaf(pmap, gname),
                        "members": members,
                    })
                return self._send_json(200, {"groups": groups})
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        if parsed.path == "/api/connections":
            if not self._check_auth():
                return
            try:
                _, data = mihomo_request("GET", "/connections")
                return self._send_json(200, data if isinstance(data, dict) else {"connections": []})
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        if parsed.path == "/api/state":
            if not self._check_auth():
                return
            subs_data = load_subs()
            subs_out = []
            for s in subs_data.get("subscriptions", []):
                sc = dict(s)
                sc["url_masked"] = mask_url(sc.pop("url", ""))
                subs_out.append(sc)
            current_group, current_leaf, top_options = "", "", []
            providers_info = {}
            total_nodes = 0
            try:
                _, px = mihomo_request("GET", "/proxies")
                pmap = px.get("proxies", {})
                top = pmap.get("🎯 中转站出口", {})
                current_group = top.get("now", "")
                top_options = top.get("all", [])
                current_leaf = resolve_leaf(pmap, "🎯 中转站出口")
            except Exception:
                pass
            try:
                _, pr = mihomo_request("GET", "/providers/proxies")
                for k, v in pr.get("providers", {}).items():
                    if not k.startswith("provider_"):
                        continue
                    cnt = len(v.get("proxies", []))
                    total_nodes += cnt
                    providers_info[k] = {"count": cnt, "updatedAt": v.get("updatedAt", "")}
            except Exception:
                pass
            return self._send_json(200, {
                "subscriptions": subs_out,
                "current_group": current_group,
                "current_leaf": current_leaf,
                "top_options": top_options,
                "providers_info": providers_info,
                "provider_count": len(providers_info),
                "total_nodes": total_nodes,
            })

        self._send_json(404, {"error": "not found"})

    def do_POST(self):
        if not self._check_auth():
            return
        parsed = urllib.parse.urlparse(self.path)
        try:
            if parsed.path == "/api/proxies":
                body = self._read_json()
                url = str(body.get("url") or "").strip()
                label = str(body.get("label") or "").strip()
                note = str(body.get("note") or "").strip()
                if not re.match(r"^(https?|socks5h?)://", url, re.I):
                    return self._send_json(400, {"error": "代理地址必须以 http://、https:// 或 socks5:// 开头"})
                cdata = load_custom_proxies()
                if any(p.get("url", "").strip() == url for p in cdata["proxies"]):
                    return self._send_json(400, {"error": "该代理地址已存在"})
                existing = {p.get("id") for p in cdata["proxies"]}
                i = 1
                while f"custom_{i}" in existing:
                    i += 1
                pid = f"custom_{i}"
                cdata["proxies"].append({
                    "id": pid,
                    "label": label or mask_url(url),
                    "url": url,
                    "note": note,
                })
                save_custom_proxies(cdata)
                return self._send_json(200, {"ok": True, "id": pid})

            if parsed.path == "/api/proxies/test":
                body = self._read_json()
                urls = body.get("urls") or ([body["url"]] if body.get("url") else [])
                if not urls:
                    entries, _, _ = build_managed_proxies()
                    urls = [e["url"] for e in entries]
                cache = load_test_cache()
                results = {}
                urls = list(dict.fromkeys(str(u).strip() for u in urls if str(u).strip()))
                with ThreadPoolExecutor(max_workers=6) as pool:
                    results = dict(zip(urls, pool.map(probe_proxy_egress, urls)))
                for u, res in results.items():
                    cache[u] = res
                save_test_cache(cache)
                return self._send_json(200, {"ok": True, "results": results})

            if parsed.path == "/api/proxies/bind":
                body = self._read_json()
                proxy_url = str(body.get("proxy_url") or "").strip()
                account_names = body.get("accounts")
                if not isinstance(account_names, list):
                    return self._send_json(400, {"error": "accounts 必须为列表"})
                mgmt_key, _ = load_secrets()
                auth_h = {"Authorization": f"Bearer {mgmt_key}"}
                current_accounts, _ = get_accounts_data()
                target_set = set(str(x) for x in account_names)
                if target_set - {a["name"] for a in current_accounts}:
                    return self._send_json(400, {"error": "所选账号已不存在，请刷新后重试"})
                updated = []
                # Bind selected accounts to proxy_url; unbind accounts previously explicitly bound to proxy_url if unchecked
                for a in current_accounts:
                    aname = a["name"]
                    cur_px = a["proxy_url"].strip()
                    if aname in target_set:
                        if cur_px != proxy_url:
                            st, resp = cpa_request("PATCH", "/v0/management/auth-files/fields", body={"name": aname, "proxy_url": proxy_url}, headers=auth_h)
                            if st != 200:
                                return self._send_json(502, {"error": f"绑定 {a['account']} 失败: {resp}"})
                            updated.append(a["account"])
                    elif proxy_url and cur_px == proxy_url:
                        st, resp = cpa_request("PATCH", "/v0/management/auth-files/fields", body={"name": aname, "proxy_url": ""}, headers=auth_h)
                        if st != 200:
                            return self._send_json(502, {"error": f"解绑 {a['account']} 失败: {resp}"})
                        updated.append(a["account"])
                if updated:
                    # Wait briefly for CLIProxyAPI's incremental auth reload to re-register models
                    deadline = time.time() + 3.5
                    while time.time() < deadline:
                        time.sleep(0.35)
                        ready = True
                        for a in current_accounts:
                            if a["account"] in updated and a["models"]:
                                mst, md = cpa_request("GET", "/v0/management/auth-files/models?name=" + urllib.parse.quote(a["name"], safe=""), headers=auth_h, timeout=4)
                                if mst != 200 or not isinstance(md, dict) or not (md.get("models") or []):
                                    ready = False
                                    break
                        if ready:
                            break
                return self._send_json(200, {"ok": True, "updated": updated})

            if parsed.path == "/api/proxies/set-global":
                body = self._read_json()
                proxy_url = str(body.get("proxy_url") or "").strip()
                if not proxy_url:
                    return self._send_json(400, {"error": "缺少 proxy_url"})
                mgmt_key, _ = load_secrets()
                st, resp = cpa_request(
                    "PUT",
                    "/v0/management/proxy-url",
                    body={"value": proxy_url},
                    headers={"Authorization": f"Bearer {mgmt_key}"},
                )
                if st != 200:
                    return self._send_json(502, {"error": f"设置全局代理失败: HTTP {st} {resp}"})
                return self._send_json(200, {"ok": True, "global_proxy": proxy_url})

            if parsed.path == "/api/select":
                body = self._read_json()
                name = str(body.get("name", "")).strip()
                if not name:
                    return self._send_json(400, {"error": "缺少目标组名"})
                mihomo_request("PUT", "/proxies/" + urllib.parse.quote("🎯 中转站出口"), {"name": name})
                mihomo_request("DELETE", "/connections")
                return self._send_json(200, {"ok": True, "selected": name})

            if parsed.path == "/api/select-proxy":
                body = self._read_json()
                group = str(body.get("group", "")).strip()
                name = str(body.get("name", "")).strip()
                if not group or not name:
                    return self._send_json(400, {"error": "缺少 group 或 name"})
                mihomo_request("PUT", "/proxies/" + urllib.parse.quote(group, safe=""), {"name": name})
                mihomo_request("DELETE", "/connections")
                return self._send_json(200, {"ok": True, "group": group, "selected": name})

            if parsed.path == "/api/test-model":
                body = self._read_json()
                model = str(body.get("model") or "").strip()
                protocol = str(body.get("protocol") or "openai").strip().lower()
                api_key = str(body.get("api_key") or "").strip()
                if not model:
                    return self._send_json(400, {"error": "请提供模型名称"})
                target_name = str(body.get("name") or "").strip()
                target_index = str(body.get("auth_index") or "").strip()
                if target_name or target_index:
                    accounts, global_proxy = get_accounts_data()
                    account = next((a for a in accounts
                                    if (not target_name or a["name"] == target_name)
                                    and (not target_index or a["auth_index"] == target_index)), None)
                    if account is None:
                        return self._send_json(404, {"error": "未找到指定账号"})
                    mgmt_key, _ = load_secrets()
                    t0 = time.monotonic()
                    st, resp = cpa_request(
                        "POST", "/v8/management/credentials/verify",
                        body={"name": account["name"], "auth_index": account["auth_index"], "model": model},
                        headers={"Authorization": f"Bearer {mgmt_key}"}, timeout=60,
                    )
                    verified = st == 200 and isinstance(resp, dict) and resp.get("verified") is True
                    error = ""
                    if not verified:
                        error = str(resp.get("error") or "账号推理验证失败") if isinstance(resp, dict) else str(resp)
                    effective_proxy = account["proxy_url"] or global_proxy
                    leaf = ""
                    try:
                        _, px = mihomo_request("GET", "/proxies")
                        groups = {"http://jp-proxy:7890": "🎯 中转站出口"}
                        groups.update({l["url"]: l["group"] for l in compute_listener_plan(load_subs())})
                        group = groups.get(effective_proxy)
                        if group:
                            leaf = resolve_leaf(px.get("proxies", {}), group)
                    except Exception:
                        pass
                    return self._send_json(200, {
                        "ok": verified, "status": st, "latency_ms": int((time.monotonic() - t0) * 1000),
                        "model": model, "protocol": "account-verify", "reply": "指定账号推理验证通过" if verified else "",
                        "error": error[:260], "egress_node": leaf, "proxy_url": effective_proxy,
                        "name": account["name"], "auth_index": account["auth_index"],
                    })
                if not api_key:
                    api_key = os.environ.get("CPA_API_KEY", "").strip()
                    if not api_key and CREDS_FILE.exists():
                        try:
                            creds = json.loads(CREDS_FILE.read_text(encoding="utf-8"))
                            api_key = str(creds.get("api_key", "")).strip()
                        except Exception:
                            pass
                t0 = time.time()
                if protocol == "gemini":
                    st, resp = cpa_request(
                        "POST",
                        f"/v1beta/models/{urllib.parse.quote(model, safe='')}:generateContent",
                        body={"contents": [{"role": "user", "parts": [{"text": "Reply with exactly OK."}]}]},
                        headers={"x-goog-api-key": api_key},
                        timeout=35,
                    )
                    reply = ""
                    if st == 200 and isinstance(resp, dict):
                        parts = resp.get("candidates", [{}])[0].get("content", {}).get("parts", [])
                        reply = " ".join(p.get("text", "") for p in parts if not p.get("thought")).strip()
                elif protocol == "claude":
                    st, resp = cpa_request(
                        "POST",
                        "/v1/messages",
                        body={"model": model, "max_tokens": 32, "messages": [{"role": "user", "content": "Reply with exactly OK."}]},
                        headers={"x-api-key": api_key, "anthropic-version": "2023-06-01"},
                        timeout=35,
                    )
                    reply = ""
                    if st == 200 and isinstance(resp, dict):
                        blocks = resp.get("content") or []
                        reply = " ".join(b.get("text", "") for b in blocks if isinstance(b, dict) and b.get("type") == "text").strip()
                else:
                    st, resp = cpa_request(
                        "POST",
                        "/v1/chat/completions",
                        body={"model": model, "max_tokens": 32, "stream": False, "messages": [{"role": "user", "content": "Reply with exactly OK."}]},
                        headers={"Authorization": f"Bearer {api_key}"},
                        timeout=35,
                    )
                    reply = ""
                    if st == 200 and isinstance(resp, dict):
                        reply = str(resp.get("choices", [{}])[0].get("message", {}).get("content", "")).strip()
                latency_ms = int((time.time() - t0) * 1000)
                err_msg = ""
                if st != 200:
                    if isinstance(resp, dict):
                        eobj = resp.get("error")
                        err_msg = (eobj.get("message") if isinstance(eobj, dict) else str(eobj)) or json.dumps(resp, ensure_ascii=False)[:220]
                    else:
                        err_msg = str(resp)[:220]
                leaf = ""
                try:
                    _, px = mihomo_request("GET", "/proxies")
                    leaf = resolve_leaf(px.get("proxies", {}), "🎯 中转站出口")
                except Exception:
                    pass
                return self._send_json(200, {
                    "ok": st == 200,
                    "status": st,
                    "latency_ms": latency_ms,
                    "model": model,
                    "protocol": protocol,
                    "reply": reply[:200],
                    "error": err_msg[:260],
                    "egress_node": leaf,
                })

            if parsed.path == "/api/delay":
                body = self._read_json()
                test_url = urllib.parse.quote("https://www.gstatic.com/generate_204", safe="")
                if body.get("group"):
                    gname = urllib.parse.quote(str(body["group"]).strip(), safe="")
                    _, res = mihomo_request("GET", f"/group/{gname}/delay?url={test_url}&timeout=5000", timeout=20)
                    return self._send_json(200, {"ok": True, "delays": res})
                if body.get("proxy"):
                    pname = urllib.parse.quote(str(body["proxy"]).strip(), safe="")
                    _, res = mihomo_request("GET", f"/proxies/{pname}/delay?url={test_url}&timeout=5000", timeout=12)
                    return self._send_json(200, {"ok": True, "result": res})
                return self._send_json(400, {"error": "请提供 group 或 proxy"})

            if parsed.path == "/api/subscriptions":
                body = self._read_json()
                name = str(body.get("name", "")).strip()
                url = str(body.get("url", "")).strip()
                if not name or not re.match(r"^https?://", url):
                    return self._send_json(400, {"error": "请输入有效的订阅名称和 http(s) 订阅链接"})
                subs_data = load_subs()
                existing_ids = {s.get("id") for s in subs_data["subscriptions"]}
                i = 1
                while f"sub{i}" in existing_ids:
                    i += 1
                sid = f"sub{i}"
                subs_data["subscriptions"].append({
                    "id": sid,
                    "name": name,
                    "url": url,
                    "enabled": True,
                    "interval": max(600, int(body.get("interval") or 21600)),
                    "include_in_jp_auto": bool(body.get("include_in_jp_auto", True)),
                    "jp_filter": DEFAULT_JP_FILTER,
                    "jp_exclude": DEFAULT_JP_EXCLUDE,
                })
                apply_subscriptions(subs_data, reload_mihomo=True)
                return self._send_json(200, {"ok": True, "id": sid})

            if parsed.path == "/api/providers/refresh-all":
                subs_data = load_subs()
                refreshed = []
                for s in subs_data.get("subscriptions", []):
                    if s.get("enabled", True):
                        pid = f"provider_{s['id']}"
                        mihomo_request("PUT", "/providers/proxies/" + urllib.parse.quote(pid), timeout=20)
                        refreshed.append(s["name"])
                return self._send_json(200, {"ok": True, "refreshed": refreshed})

            m = re.match(r"^/api/providers/([a-zA-Z0-9_-]+)/refresh$", parsed.path)
            if m:
                pid = f"provider_{m.group(1)}"
                mihomo_request("PUT", "/providers/proxies/" + urllib.parse.quote(pid), timeout=20)
                return self._send_json(200, {"ok": True})

            self._send_json(404, {"error": "not found"})
        except Exception as e:
            self._send_json(500, {"error": str(e)})

    def do_PATCH(self):
        if not self._check_auth():
            return
        parsed = urllib.parse.urlparse(self.path)
        m_px = re.match(r"^/api/proxies/([a-zA-Z0-9_-]+)$", parsed.path)
        if m_px:
            pid = m_px.group(1)
            try:
                body = self._read_json()
                cdata = load_custom_proxies()
                for p in cdata["proxies"]:
                    if p.get("id") == pid:
                        if "label" in body:
                            p["label"] = str(body["label"]).strip()
                        if "url" in body:
                            u = str(body["url"]).strip()
                            if not re.match(r"^(https?|socks5h?)://", u, re.I):
                                return self._send_json(400, {"error": "无效的代理地址"})
                            p["url"] = u
                        if "note" in body:
                            p["note"] = str(body["note"]).strip()
                        save_custom_proxies(cdata)
                        return self._send_json(200, {"ok": True})
                return self._send_json(404, {"error": "自定义代理不存在"})
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        m = re.match(r"^/api/subscriptions/([a-zA-Z0-9_-]+)$", parsed.path)
        if not m:
            return self._send_json(404, {"error": "not found"})
        sid = m.group(1)
        try:
            body = self._read_json()
            subs_data = load_subs()
            found = False
            for s in subs_data["subscriptions"]:
                if s.get("id") == sid:
                    for k in ("name", "enabled", "include_in_jp_auto", "interval"):
                        if k in body:
                            s[k] = body[k]
                    found = True
                    break
            if not found:
                return self._send_json(404, {"error": "订阅不存在"})
            apply_subscriptions(subs_data, reload_mihomo=True)
            return self._send_json(200, {"ok": True})
        except Exception as e:
            return self._send_json(500, {"error": str(e)})

    def do_DELETE(self):
        if not self._check_auth():
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/connections":
            try:
                mihomo_request("DELETE", "/connections")
                return self._send_json(200, {"ok": True})
            except Exception as e:
                return self._send_json(500, {"error": str(e)})

        m_px = re.match(r"^/api/proxies/([a-zA-Z0-9_-]+)$", parsed.path)
        if m_px:
            pid = m_px.group(1)
            cdata = load_custom_proxies()
            before = len(cdata["proxies"])
            cdata["proxies"] = [p for p in cdata["proxies"] if p.get("id") != pid]
            if len(cdata["proxies"]) == before:
                return self._send_json(404, {"error": "自定义代理不存在"})
            save_custom_proxies(cdata)
            return self._send_json(200, {"ok": True})

        m = re.match(r"^/api/subscriptions/([a-zA-Z0-9_-]+)$", parsed.path)
        if not m:
            return self._send_json(404, {"error": "not found"})
        sid = m.group(1)
        try:
            subs_data = load_subs()
            before = len(subs_data["subscriptions"])
            subs_data["subscriptions"] = [s for s in subs_data["subscriptions"] if s.get("id") != sid]
            if len(subs_data["subscriptions"]) == before:
                return self._send_json(404, {"error": "订阅不存在"})
            apply_subscriptions(subs_data, reload_mihomo=True)
            return self._send_json(200, {"ok": True})
        except Exception as e:
            return self._send_json(500, {"error": str(e)})


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--render-only":
        apply_subscriptions(load_subs(), reload_mihomo=False)
        print("Rendered", MIHOMO_CFG)
        sys.exit(0)
    srv = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    print(f"CLIProxyAPI Extension Backend listening on http://{LISTEN_HOST}:{LISTEN_PORT}", flush=True)
    srv.serve_forever()
