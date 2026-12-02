# Changelog

All notable changes to this project will be documented in this file.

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
