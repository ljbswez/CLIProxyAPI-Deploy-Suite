# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Changed
- **Direct Public IP HTTPS Template (`deploy/public-tunnel/`)**: Switched the default Caddy template to Let's Encrypt `shortlived` IP certificate mode (`https://YOUR_VPS_IP:8317` & `:443` with `default_sni YOUR_VPS_IP`), enabling zero-domain trusted HTTPS for Antigravity CLI (`agy`) and Windows Schannel clients while keeping custom domain support as Option B.

## [v1.2.1] - 2026-12-03

### Added
- **Public HTTPS Reverse Tunnel Templates (`deploy/public-tunnel/`)**: Added Caddy automatic Let's Encrypt HTTPS `Caddyfile.example`, resilient `/sub-manager/healthz`-backed `tunnel.py`, systemd unit template, and full setup guide.
- **Antigravity CLI (`agy`) Bare Model Aliases**: Added default `oauth.model-alias.antigravity` mappings in `config/config.example.yaml` (`gemini-4-neon`, `gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.7-flash`, `gemini-4-argon`).

### Fixed
- Included Base64 `config` (`"modelProvider": "gemini"`) in CC Switch `app=agy` one-click import links and documented the HTTPS / CC Switch Local Proxy requirement for Antigravity Enterprise Gateway isolated terminals.

## [v1.2.0] - 2026-12-03

### Added
- **Local Clash/Mihomo YAML Import (`type: file` provider)**:
  - Upload or paste local `.yaml` / `.yml` Clash configuration files directly in **代理管理 → 订阅导入与分组** (automatically extracts `proxies:` from full Clash profiles, creates a dedicated Mihomo listener port, and supports in-place file replacement).

## [v1.1.0] - 2026-12-02

### Added
- **API Key Management (`API Key` sidebar page + gateway policy engine)**:
  - Create, edit, enable/disable, delete, and reset usage for downstream API keys with names & notes, synced automatically with CLIProxyAPI `access.api-keys`.
  - Real-time enforcement in `gateway.js` for disabled/expired status, RPM/RPD rate limits, total request quotas, and wildcard model allow/deny lists (including `/v1/models` filtering).
  - Live per-key usage stats (`today_requests`, `total_requests`, `success_requests`, `error_requests`, `last_used_at`, `last_model`).
- **CC Switch 4-client integration**: Added `Antigravity (agy)` alongside `Gemini CLI`, `Claude Code`, and `Codex CLI` with a 4-button batch quick-import bar.

## [v1.0.1] - 2026-12-02

### Added
- Added **Antigravity CLI (`agy`)** quick-start tab in the WebUI sidebar ("使用文档与快速接入") with PowerShell, Bash, and `~/.gemini/antigravity-cli/settings.json` (`modelProvider` + `customModelsConfig`) templates.
- Added Antigravity CLI quick-start instructions to `README.md`.

## [v1.0.0] - 2026-12-02

### Added
- All-in-one Docker Compose 4-container deployment (`gateway`, `cli-proxy-api`, `sub-manager`, `jp-proxy`).
- Unified Node.js LAN reverse proxy (`gateway/gateway.js`) with SSE streaming, WebSocket upgrade tunneling, and automatic on-the-fly `<script src="/sub-manager/sidebar-plugin.js">` injection for `/management.html`.
- Python standard-library backend (`sub-manager/server.py`) supporting:
  - Accounts summary, per-account proxy assignment, and live model/account verification.
  - Managed multi-port Mihomo proxy pool (`7891+`) + custom external proxy management, real egress probing (IP / country / latency / Google 204), and batch account binding.
  - Clash subscription management, group delay testing, and live connection viewer.
- Native-styled WebUI sidebar extension (`sub-manager/sidebar-plugin.js`) with dark/light theme sync and `ccswitch://` one-click client import.
- GitHub API token injection support via `./data/github.env` to avoid 60 req/hr unauthenticated rate limits in the plugin store.
- One-click initializer (`scripts/init.sh`), Windows Gemini OAuth helper (`scripts/gemini-login.ps1`), systemd unit templates, release packager (`scripts/package-release.sh`), and GitHub Actions CI workflow.
