#!/bin/bash
cd -- "$(dirname -- "$0")/app" || exit 1
bash scripts/bootstrap.sh "$@"
result=$?
if [[ $result -ne 0 && "${1:-}" != --check ]]; then
  echo '启动失败，请查看上方提示。'
  read -r -p '按回车退出。' _
fi
exit "$result"
