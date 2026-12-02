#!/usr/bin/env python3
"""Resilient reverse SSH tunnel wrapper with lightweight /sub-manager/healthz checks."""

import os
import subprocess
import sys
from http.client import HTTPException
from urllib.request import ProxyHandler, build_opener

PUBLIC_HEALTH_URL = os.environ.get("TUNNEL_PUBLIC_HEALTH_URL", "https://YOUR_DOMAIN_OR_IP.sslip.io/sub-manager/healthz")
LOCAL_HEALTH_URL = os.environ.get("TUNNEL_LOCAL_HEALTH_URL", "http://127.0.0.1:8317/sub-manager/healthz")
FALLBACK_PROXY = os.environ.get("TUNNEL_HEALTH_PROXY", "").strip()

DIRECT = build_opener(ProxyHandler({}))
EXTERNAL = (
    build_opener(ProxyHandler({"https": FALLBACK_PROXY, "http": FALLBACK_PROXY}))
    if FALLBACK_PROXY
    else None
)


def healthy(opener, url: str) -> bool:
    if opener is None or not url:
        return False
    try:
        with opener.open(url, timeout=8) as response:
            return response.status == 200
    except (OSError, HTTPException, ValueError, AttributeError):
        return False


def run() -> int:
    command = sys.argv[1:]
    if not command:
        print("Usage: tunnel.py <ssh command...>", file=sys.stderr)
        return 2
    print("Starting CLIProxyAPI reverse SSH tunnel...", flush=True)
    with subprocess.Popen(command) as ssh:
        failures = 0
        try:
            while True:
                try:
                    return ssh.wait(timeout=20)
                except subprocess.TimeoutExpired:
                    pass
                if healthy(DIRECT, PUBLIC_HEALTH_URL) or healthy(EXTERNAL, PUBLIC_HEALTH_URL) or not healthy(DIRECT, LOCAL_HEALTH_URL):
                    failures = 0
                    continue
                failures += 1
                print(f"Public health check failed ({failures}/3)", flush=True)
                if failures >= 3:
                    print("Reconnecting reverse SSH tunnel...", flush=True)
                    return 1
        finally:
            if ssh.poll() is None:
                ssh.terminate()
                try:
                    ssh.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    ssh.kill()


if __name__ == "__main__":
    raise SystemExit(run())
