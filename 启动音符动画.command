#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null 2>&1; then
  print '未找到 Node.js/npm，请先安装 Node.js 20.19 或更新版本。'
  read -k 1
  exit 1
fi
npm run dev -- --port 5173 --strictPort --open
