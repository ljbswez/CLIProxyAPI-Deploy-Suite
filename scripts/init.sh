#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA_DIR="${ROOT_DIR}/data"
FORCE=0
PUBLIC_HOST_ARG=""
GITHUB_TOKEN_ARG=""

usage() {
  cat <<'EOF'
Usage: ./scripts/init.sh [options]

Initialize runtime directories, random credentials, and starter configuration files
for CLIProxyAPI-Deploy-Suite without overwriting existing secrets (unless --force is set).

Options:
  --host <ip-or-domain>   Optional LAN/public host recorded in data/access-credentials.json
  --github-token <token>  Optional GitHub token saved to data/github.env (chmod 600)
  --force                 Overwrite existing data/config.yaml and data/jp-proxy/config.yaml
  -h, --help              Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --host)
      PUBLIC_HOST_ARG="${2:-}"
      shift 2
      ;;
    --github-token)
      GITHUB_TOKEN_ARG="${2:-}"
      shift 2
      ;;
    --force)
      FORCE=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

rand_urlsafe() {
  local bytes="${1:-24}"
  if command -v python3 >/dev/null 2>&1; then
    python3 -c "import secrets; print(secrets.token_urlsafe(${bytes}))"
  elif command -v openssl >/dev/null 2>&1; then
    openssl rand -base64 "${bytes}" | tr '+/' '-_' | tr -d '=\n'
  else
    head -c "${bytes}" /dev/urandom | od -An -tx1 | tr -d ' \n'
  fi
}

mkdir -p \
  "${DATA_DIR}/auths" \
  "${DATA_DIR}/logs" \
  "${DATA_DIR}/plugins" \
  "${DATA_DIR}/static" \
  "${DATA_DIR}/jp-proxy/providers"

chmod 700 "${DATA_DIR}" "${DATA_DIR}/auths" "${DATA_DIR}/jp-proxy"

if [[ ! -f "${ROOT_DIR}/.env" ]]; then
  cp "${ROOT_DIR}/.env.example" "${ROOT_DIR}/.env"
  UID_VAL="$(id -u)"
  GID_VAL="$(id -g)"
  sed -i.bak "s/^PUID=.*/PUID=${UID_VAL}/; s/^PGID=.*/PGID=${GID_VAL}/" "${ROOT_DIR}/.env" && rm -f "${ROOT_DIR}/.env.bak"
  if [[ -n "${PUBLIC_HOST_ARG}" ]]; then
    sed -i.bak "s/^PUBLIC_HOST=.*/PUBLIC_HOST=${PUBLIC_HOST_ARG}/" "${ROOT_DIR}/.env" && rm -f "${ROOT_DIR}/.env.bak"
  fi
  echo "[OK] Created ${ROOT_DIR}/.env (PUID=${UID_VAL}, PGID=${GID_VAL})"
else
  echo "[SKIP] ${ROOT_DIR}/.env already exists"
fi

MGMT_KEY="$(rand_urlsafe 24)"
API_KEY="sk-cpa-$(rand_urlsafe 24)"
MIHOMO_SECRET="$(rand_urlsafe 24)"
HOST_DISPLAY="${PUBLIC_HOST_ARG:-127.0.0.1}"

if [[ ! -f "${DATA_DIR}/config.yaml" || "${FORCE}" -eq 1 ]]; then
  cp "${ROOT_DIR}/config/config.example.yaml" "${DATA_DIR}/config.yaml"
  python3 - "${DATA_DIR}/config.yaml" "${MGMT_KEY}" "${API_KEY}" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
txt = p.read_text(encoding="utf-8")
txt = txt.replace("CHANGE_ME_MANAGEMENT_SECRET", sys.argv[2])
txt = txt.replace("sk-cpa-CHANGE_ME_CLIENT_API_KEY", sys.argv[3])
p.write_text(txt, encoding="utf-8")
PY
  chmod 600 "${DATA_DIR}/config.yaml"
  echo "[OK] Generated ${DATA_DIR}/config.yaml"
else
  echo "[SKIP] ${DATA_DIR}/config.yaml already exists"
fi

if [[ ! -f "${DATA_DIR}/jp-proxy/config.yaml" || "${FORCE}" -eq 1 ]]; then
  cp "${ROOT_DIR}/config/jp-proxy.example.yaml" "${DATA_DIR}/jp-proxy/config.yaml"
  python3 - "${DATA_DIR}/jp-proxy/config.yaml" "${MIHOMO_SECRET}" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
txt = p.read_text(encoding="utf-8")
txt = txt.replace("CHANGE_ME_MIHOMO_SECRET", sys.argv[2])
p.write_text(txt, encoding="utf-8")
PY
  chmod 600 "${DATA_DIR}/jp-proxy/config.yaml"
  echo "[OK] Generated ${DATA_DIR}/jp-proxy/config.yaml"
else
  echo "[SKIP] ${DATA_DIR}/jp-proxy/config.yaml already exists"
fi

if [[ ! -f "${DATA_DIR}/access-credentials.json" || "${FORCE}" -eq 1 ]]; then
  python3 - "${DATA_DIR}/access-credentials.json" "http://${HOST_DISPLAY}:8317/v1" "${MGMT_KEY}" "${API_KEY}" <<'PY'
import json, pathlib, sys
data = {
    "base_url": sys.argv[2],
    "management_key": sys.argv[3],
    "api_key": sys.argv[4],
}
p = pathlib.Path(sys.argv[1])
p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
PY
  chmod 600 "${DATA_DIR}/access-credentials.json"
  echo "[OK] Saved ${DATA_DIR}/access-credentials.json (chmod 600)"
else
  echo "[SKIP] ${DATA_DIR}/access-credentials.json already exists"
fi

if [[ -n "${GITHUB_TOKEN_ARG}" ]]; then
  umask 077
  printf 'GITHUB_TOKEN=%s\n' "${GITHUB_TOKEN_ARG}" > "${DATA_DIR}/github.env"
  chmod 600 "${DATA_DIR}/github.env"
  echo "[OK] Saved ${DATA_DIR}/github.env (chmod 600)"
fi

cat <<EOF

Initialization complete!
  - Credentials file : ${DATA_DIR}/access-credentials.json
  - Next step        : docker compose up -d --build
  - Management UI    : http://${HOST_DISPLAY}:8317/
EOF
