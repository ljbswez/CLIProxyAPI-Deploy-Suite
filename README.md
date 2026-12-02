# CLIProxyAPI Deploy Suite

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/ljbswez/CLIProxyAPI-Deploy-Suite/actions/workflows/ci.yml/badge.svg)](https://github.com/ljbswez/CLIProxyAPI-Deploy-Suite/actions/workflows/ci.yml)
[![Docker Compose](https://img.shields.io/badge/Docker%20Compose-Ready-2496ED.svg)](compose.yaml)

面向局域网 / 自托管场景的 **[CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI) v8 全容器化增强部署套件**。

通过统一单端口网关（`:8317`）、Mihomo 多端口代理池引擎与无侵入式管理面板侧边栏插件，实现 **客户端免本机代理直连**、**按账号分配独立代理出口**、**订阅分组可视化管理**、**一键出口/模型实测** 与 **GitHub 插件商店防限流配置**。

---

## 核心特性

- **统一单入口 & 免本机代理**：对外仅暴露单一端口 `8317`（同时承载 WebUI、`/v1/*` OpenAI 兼容接口、`/v1beta/*` Gemini 原生接口、SSE 流式与 WebSocket），局域网客户端无需开启本机代理。
- **无侵入式侧边栏增强（「中转增强」分组）**：`gateway` 会在返回 `/management.html` 时自动注入侧边栏插件，适配官方暗/亮色主题并自动复用管理密钥，官方管理面板更新后依然生效：
  - **账号管理**：查看全部渠道账号与可用模型、每行直接下拉为不同账号绑定独立代理出口、一键在线验证账号与模型连通性、内置 OAuth 添加向导。
  - **代理管理**（3 个分段 Tab）：
    - **代理池与账号绑定**：为每个启用的订阅分组自动分配独立 Mihomo 内部端口（`jp-proxy:7891`、`7892`…），支持手动添加外部 `HTTP/HTTPS/SOCKS5` 代理、一键检测真实出口 IP / 国家地区 / 延迟 / Google 连通性、勾选批量绑定账号。
    - **订阅导入与分组**：可视化导入 / 启停 / 刷新 / 删除远程 Clash 订阅链接，**支持直接上传或粘贴本地 Clash/Mihomo `.yaml` 文件**（自动提取 `proxies:` 段落并以 `type: file` 接入 Mihomo），支持原地更新文件并自动分配专属代理端口。
    - **节点测速与实时连接**：按组延迟测速、点击切换单节点、实时查看活跃代理连接。
  - **API Key 管理**：创建/编辑/启停/删除多租户分发 API Key，支持名称备注、有效期（7天/30天/90天/自定义）、RPM/RPD 限流、总请求配额、通配符模型白名单/黑名单（同时过滤 `/v1/models` 列表），以及实时调用统计与清零，由 `gateway` 实时拦截生效。
  - **使用文档**：自动带入当前地址与模型列表，支持 **CC Switch 全 4 客户端一键导入（Antigravity / Gemini / Claude / Codex）**、**Antigravity CLI (`agy`)**、Gemini CLI / Codex CLI / Claude Code / OpenAI 兼容客户端配置复制与在线试调。
- **插件商店防 GitHub 匿名限流**：支持通过独立受保护文件 `data/github.env`（`600` 权限，不写入 `config.yaml` 也不在 WebUI 明文暴露）注入 `GITHUB_TOKEN`，将共享代理出口下的 GitHub API 额度从 60 次/小时提升至 5000 次/小时。
- **Antigravity CLI (`agy`) 原生兼容与公网 HTTPS 模板**：默认内置 `oauth.model-alias.antigravity` 裸模型别名映射（兼容 `agy` 剥离 `-high/-low` 后缀的请求），并提供 [deploy/public-tunnel](deploy/public-tunnel/README.md) 反向 SSH 隧道 + Caddy 自动 Let's Encrypt HTTPS 模板，满足 CC Switch 隔离终端对非 `localhost` 网关的 HTTPS 要求。
- **零外部依赖轻量镜像**：`gateway` 基于 `node:20-alpine`（纯内置模块），`sub-manager` 基于 `python:3.12-alpine` + `curl`（零 pip 第三方依赖）。

---

## 系统架构

```mermaid
flowchart LR
    Client["浏览器 / CC Switch / Gemini CLI / OpenAI 客户端"] -->|HTTP / SSE / WS :8317| GW["gateway (Node.js :8317)\n自动注入 sidebar-plugin.js"]
    GW -->|"/sub-manager/*"| SUB["sub-manager (Python :8319)\n账号/代理池/订阅/测速 API"]
    GW -->|"/* (API & 管理后台)"| CPA["cli-proxy-api (v8 :8317)\n模型中转与插件宿主"]
    CPA -->|"默认 :7890 / 按账号 :7891+"| JP["jp-proxy (Mihomo)\n多端口订阅代理池"]
    SUB -->|"控制器 :9090 & 出口探测"| JP
    SUB -->|"管理 API"| CPA
```

---

## 快速开始（Docker Compose 一键部署）

### 前置要求

- Linux / macOS / WSL2，已安装 Docker 与 Docker Compose v2（`docker compose version`）
- `python3` 或 `openssl`（用于 `init.sh` 生成随机密钥）

### 第 1 步：克隆仓库并初始化配置

```bash
git clone https://github.com/ljbswez/CLIProxyAPI-Deploy-Suite.git
cd CLIProxyAPI-Deploy-Suite

# 初始化目录、随机密钥与默认配置（可传 --host 指定局域网 IP）
chmod +x scripts/init.sh
./scripts/init.sh --host 192.168.1.100
```

初始化完成后会生成 `./data/access-credentials.json`（权限 `600`），内含：
- `management_key`：管理后台登录密钥（CLIProxyAPI 首次启动时会自动将 `data/config.yaml` 中的明文密钥转为 bcrypt 哈希）
- `api_key`：客户端调用 API Key

### 第 2 步：（可选但强烈推荐）配置插件商店 GitHub Token

如果后续要在管理后台的「插件商店」在线安装插件，建议在 GitHub 创建一个**无任何仓库写入权限的只读 Fine-grained PAT**，写入 `./data/github.env`（避免共享代理出口触发 60 次/小时匿名限流）：

```bash
umask 077
echo 'GITHUB_TOKEN=github_pat_your_readonly_token' > ./data/github.env
```

### 第 3 步：启动全部服务

```bash
docker compose up -d --build
docker compose ps
```

打开浏览器访问 `http://<你的服务器IP>:8317/`，输入 `management_key` 即可进入统一管理后台：
1. 在左侧 **中转增强 → 代理管理 → 订阅导入与分组** 中添加你的 Clash 订阅链接（或手动添加外部代理）。
2. 在左侧 **中转增强 → 账号管理** 中完成 OAuth 授权并为各账号分配独立代理出口。
3. 在左侧 **中转增强 → 使用文档** 中一键导入 CC Switch 或复制客户端配置。

---

## 客户端接入示例

### Antigravity CLI（`agy`）

Antigravity CLI 支持通过 `"modelProvider": "gemini"` + `GOOGLE_GEMINI_BASE_URL` 直连中转站（不修改本地 `settings.json` 即可临时使用）：

```bash
export GOOGLE_GEMINI_BASE_URL="http://<你的服务器IP>:8317"
export GEMINI_API_KEY="<你的 api_key>"
agy --settings '{"modelProvider":"gemini"}' --model "gemini-4-neon-high"
```

如需持久化配置，在 `~/.gemini/antigravity-cli/settings.json` 中设置 `"modelProvider": "gemini"`（并可在 `customModelsConfig.customModels` 中注册中转站模型），同时在 Shell 配置文件中导出上述两个环境变量（`agy` 不读取 `.env` 文件）。移除 `modelProvider` 即可切回 Google 账号登录。

### Gemini CLI / CC Switch（Gemini 原生协议）

- `GOOGLE_GEMINI_BASE_URL`：`http://<你的服务器IP>:8317`（末尾不要加 `/v1` 或 `/v1beta`）
- `GEMINI_API_KEY`：`data/access-credentials.json` 中的 `api_key`

### OpenAI 兼容客户端（Cherry Studio / Cursor / OpenCode 等）

- **Base URL**：`http://<你的服务器IP>:8317/v1`
- **API Key**：`data/access-credentials.json` 中的 `api_key`

### Windows PowerShell 辅助 OAuth 脚本

如果你在 Windows 上辅助完成远程主机的 Gemini CLI OAuth 登录，可运行：

```powershell
.\scripts\gemini-login.ps1 -CredentialsPath .\data\access-credentials.json
```

---

## 目录结构

```text
CLIProxyAPI-Deploy-Suite/
├── compose.yaml                  # 4 容器编排（gateway / cli-proxy-api / sub-manager / jp-proxy）
├── .env.example                  # 端口、镜像版本、UID/GID 环境变量模板
├── config/
│   ├── config.example.yaml       # CLIProxyAPI v8 脱敏配置模板
│   └── jp-proxy.example.yaml     # Mihomo 脱敏基础配置模板
├── gateway/
│   ├── Dockerfile
│   └── gateway.js                # 统一反向代理（SSE/WS + 自动注入侧边栏脚本）
├── sub-manager/
│   ├── Dockerfile
│   ├── server.py                 # 账号/代理池/订阅/测速后端（Python 标准库）
│   └── sidebar-plugin.js         # 原生风格 WebUI 侧边栏扩展
├── deploy/systemd/               # 可选：宿主机 systemd 服务单元模板
└── scripts/
    ├── init.sh                   # 一键初始化目录与随机凭据
    ├── gemini-login.ps1          # Windows PowerShell Gemini OAuth 辅助脚本
    └── package-release.sh        # 源码 Release 打包脚本（.tar.gz / .zip / SHA256SUMS）
```

---

## 安全注意事项

- 所有运行态数据、账号凭据、订阅链接、密钥均位于 `./data/` 与 `.env`，已在 `.gitignore` 中严格忽略，**切勿提交到任何 Git 仓库**。
- `data/github.env` 仅通过 Docker `env_file` 注入容器环境变量，不会写入 `config.yaml`，也不会在管理后台配置页暴露。
- 默认仅建议在受信任的内网/局域网或反向代理 HTTPS + 访问控制后使用。更多详情见 [SECURITY.md](SECURITY.md)。

---

## 致谢与上游项目

本项目为部署与管理增强套件，核心能力依赖以下优秀开源项目（均遵循其各自开源协议）：

- [router-for-me/CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI)（MIT License）
- [router-for-me/Cli-Proxy-API-Management-Center](https://github.com/router-for-me/Cli-Proxy-API-Management-Center)
- [MetaCubeX/mihomo](https://github.com/MetaCubeX/mihomo)

---

## License

本项目采用 [MIT License](LICENSE) 开源。
