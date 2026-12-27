#!/bin/zsh
cd "$(dirname "$0")/.." && exec .venv/bin/python dashboard/server.py --port ${1:-8787}
