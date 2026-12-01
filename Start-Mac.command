#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
bash scripts/bootstrap.sh "$@"
result=$?
if [[ $result -ne 0 ]]; then
  echo '启动失败。请检查网络，或先从 https://nodejs.org/ 安装 Node.js 24 后重试。'
  read -r -p '按回车退出。' _
fi
exit "$result"
