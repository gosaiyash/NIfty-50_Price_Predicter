from __future__ import annotations

import argparse
import sys
from pathlib import Path
import uvicorn

# Ensure the project build root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))


import socket
import urllib.request
import json


def is_port_in_use(host: str, port: int) -> bool:
    """Check if a network port is already in use."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) == 0


def find_available_port(host: str, start_port: int, max_attempts: int = 50) -> int:
    """Find the next available port starting from start_port."""
    for p in range(start_port, start_port + max_attempts):
        if not is_port_in_use(host, p):
            return p
    raise RuntimeError(f"Could not find an available port after {max_attempts} attempts starting from {start_port}.")


def is_stockpredict_running(host: str, port: int) -> bool:
    """Check if StockPredict web server is already responding on the port."""
    try:
        req = urllib.request.Request(f"http://{host}:{port}/api/health", headers={"User-Agent": "StockPredict-Probe"})
        with urllib.request.urlopen(req, timeout=0.8) as resp:
            data = json.loads(resp.read().decode())
            return data.get("status") == "ok"
    except Exception:
        return False


def main():
    parser = argparse.ArgumentParser(description="StockPredict Web Application Server")
    parser.add_argument("--host", default="127.0.0.1", help="Host address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port (default: 8000)")
    parser.add_argument("--reload", action="store_true", help="Enable automatic reload")
    args = parser.parse_args()

    port = args.port
    if is_port_in_use(args.host, port):
        if is_stockpredict_running(args.host, port):
            print("=" * 65)
            print(f"[Notice] StockPredict Web is ALREADY RUNNING on http://{args.host}:{port}")
            print(f"-> You can view it right now in your browser at: http://{args.host}:{port}")
            print("=" * 65)
        else:
            print(f"[Warning] Port {port} is occupied by another process.")

        # Automatically select the next available port
        new_port = find_available_port(args.host, port + 1)
        print(f"-> Automatically switching to available port: {new_port}")
        port = new_port

    print("=" * 65)
    print("[StockPredict Web Application]")
    print(f"-> API & Web Server running at: http://{args.host}:{port}")
    print(f"-> Interactive Swagger API Docs: http://{args.host}:{port}/api/docs")
    print("=" * 65)

    uvicorn.run(
        "stockpredict_web.backend.app:app",
        host=args.host,
        port=port,
        reload=args.reload,
    )


if __name__ == "__main__":
    main()
