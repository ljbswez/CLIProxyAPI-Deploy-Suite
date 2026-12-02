# 公网 HTTPS 访问部署指南（反向 SSH 隧道 + Caddy 自动证书）

本目录提供将局域网内的 `CLIProxyAPI-Deploy-Suite`（`:8317`）安全暴露为**公网免费受信任 HTTPS 入口**的标准模板，适用于任意公网 VPS（GCP / AWS / Oracle / 轻量云等）。

> **为什么推荐配置 HTTPS（尤其是 Antigravity CLI `agy` 与 CC Switch 隔离终端用户）？**
> - Antigravity CLI (`agy`) 的 Enterprise Gateway 模式（CC Switch 隔离终端默认使用）强制要求非本机回环（`localhost` / `127.0.0.1`）的网关地址必须为 **`https://`**，明文 `http://` 会被 `agy` 直接忽略并回退到本机 Google 账号直连。
> - 使用 Caddy v2.11+ 与 Let's Encrypt `shortlived` 证书配置，**无需购买或新增任何域名**，即可直接为公网 IP（如 `https://203.0.113.10:8317` 与 `https://203.0.113.10`）自动签发并续签全平台受信任的 HTTPS 证书（也可按需改用自有域名）。

## 架构

```text
公网客户端 / CC Switch 隔离终端
  ──(HTTPS :8317 / :443, Let's Encrypt IP 证书)──► VPS Caddy ──(127.0.0.1:18317)──► 反向 SSH 隧道 ──► 本地服务器 gateway (:8317)
```

## 快速配置步骤

### 1. 在本地服务器生成专用隧道密钥

```bash
ssh-keygen -t ed25519 -N "" -C "cliproxyapi-public-tunnel" -f ~/.ssh/cliproxyapi_tunnel_ed25519
cat ~/.ssh/cliproxyapi_tunnel_ed25519.pub
```

### 2. 在公网 VPS 侧配置最小权限公钥与 Caddy HTTPS

1. 将公钥加入 VPS 用户的 `~/.ssh/authorized_keys`，并限制为**仅允许转发 `127.0.0.1:18317`、禁止登录 Shell**：
   ```text
   restrict,port-forwarding,permitlisten="127.0.0.1:18317" ssh-ed25519 AAAA... cliproxyapi-public-tunnel
   ```
2. 在 VPS 防火墙 / 安全组放行 TCP **80**（ACME HTTP-01 自动签发与续签必需）、**443** 与 **8317** 端口。
3. 安装 [Caddy](https://caddyserver.com/)（v2.11+；如使用非 root 运行，执行一次 `sudo setcap 'cap_net_bind_service=+ep' $(which caddy)`）。
4. 复制 `Caddyfile.example`：
   - **纯 IP 直连（默认推荐，无需域名）**：将 `YOUR_VPS_IP` 替换为你的 VPS 公网 IP（如 `203.0.113.10`）。关键配置为全局 `default_sni YOUR_VPS_IP`（兼容按 RFC 6066 不发 SNI 的 Windows Schannel / `agy` 客户端）与 `tls { issuer acme { profile shortlived } }`（Let's Encrypt 官方 IP 证书）。
   - **自有域名**：改用文件底部的 Option B。
5. 启动 Caddy，验证 `curl -fsS https://YOUR_VPS_IP:8317/sub-manager/healthz` 返回 `{"status": "ok"}`。

### 3. 在本地服务器启用常驻反向隧道

1. 固定 VPS 主机指纹：`ssh-keyscan -t ed25519 YOUR_VPS_IP >> ~/.ssh/known_hosts`
2. 复制 `cliproxyapi-public-tunnel.service.example` 到 `~/.config/systemd/user/cliproxyapi-public-tunnel.service`，填入实际路径、VPS 用户名与 IP。
3. 启用并启动：
   ```bash
   systemctl --user daemon-reload
   systemctl --user enable --now cliproxyapi-public-tunnel.service
   ```
4. 浏览器访问 `https://YOUR_VPS_IP:8317/` → 左侧 **使用文档**，页面中的 CC Switch 一键导入链接会自动适配为公网 HTTPS 地址。
