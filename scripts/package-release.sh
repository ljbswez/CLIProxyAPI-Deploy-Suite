#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-v1.0.0}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
NAME="CLIProxyAPI-Deploy-Suite-${VERSION}"

mkdir -p "${DIST_DIR}"
cd "${ROOT_DIR}"

git archive --format=tar.gz --prefix="${NAME}/" -o "${DIST_DIR}/${NAME}.tar.gz" HEAD
git archive --format=zip --prefix="${NAME}/" -o "${DIST_DIR}/${NAME}.zip" HEAD

(
  cd "${DIST_DIR}"
  sha256sum "${NAME}.tar.gz" "${NAME}.zip" > "SHA256SUMS-${VERSION}.txt"
)

echo "Built release artifacts in ${DIST_DIR}:"
ls -lh "${DIST_DIR}/${NAME}.tar.gz" "${DIST_DIR}/${NAME}.zip" "${DIST_DIR}/SHA256SUMS-${VERSION}.txt"
