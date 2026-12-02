# Security Policy

## 凭据与隐私保护原则

1. 本仓库仅包含部署编排、无状态服务代码与脱敏配置模板，**不包含任何真实密钥、代理订阅链接或 OAuth 认证文件**。
2. 运行时生成的 `data/config.yaml`、`data/access-credentials.json`、`data/github.env`、`data/jp-proxy/` 与 `data/auths/` 均应保持 `600` / `700` 权限，仅限当前运行用户读写。
3. 如需在公网暴露服务，请务必前置 HTTPS（如 Caddy / Nginx）并配置 IP 白名单或额外鉴权层，勿直接将明文 HTTP `:8317` 暴露到公网。

## 漏洞报告

如果你在本项目的网关、侧边栏扩展或部署脚本中发现安全问题，请勿在公开 Issue 中直接披露可利用细节，请通过 GitHub Security Advisory（Private Vulnerability Reporting）联系仓库维护者。
