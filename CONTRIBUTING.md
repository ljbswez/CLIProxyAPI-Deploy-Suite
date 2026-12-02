# Contributing to CLIProxyAPI Deploy Suite

感谢你关注并参与本项目！欢迎提交 Issue、Feature Request 与 Pull Request。

## 本地开发与验证

1. Fork 并克隆仓库，创建功能分支：
   ```bash
   git checkout -b feat/your-feature
   ```
2. 修改代码后，请至少通过以下基础校验：
   ```bash
   python3 -m py_compile sub-manager/server.py
   node --check gateway/gateway.js
   node --check sub-manager/sidebar-plugin.js
   bash -n scripts/init.sh scripts/package-release.sh
   docker compose config -q
   ```
3. **严禁提交任何敏感信息**：包括但不限于真实 API Key、bcrypt 哈希、OAuth 凭据、机场订阅链接、GitHub Token、个人内网 IP 或 `data/` 目录下的任何运行文件。

## 提交规范

推荐使用简洁清晰的 Conventional Commits 风格：
- `feat: ...` 新功能
- `fix: ...` 问题修复
- `docs: ...` 文档更新
- `chore: ...` 构建/脚本/CI 维护
