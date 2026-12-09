#!/bin/zsh
# Run the checks before replacing the existing local workbench on port 5173.
cd -- "${0:A:h}/../.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

stop_with_error() {
  print -u2 -- "$1"
  print '按任意键退出。'
  read -k 1
  exit 1
}

command -v npm >/dev/null 2>&1 || stop_with_error '未找到 Node.js/npm。'
npm run build || stop_with_error '构建失败，未停止原服务。'
npm test -- --run || stop_with_error '自动化测试失败，未停止原服务。'
npm run test:serpentine || stop_with_error '蛇形排版回归失败，未停止原服务。'

print '检查通过，正在启动当前项目。'
exec "$PWD/启动音符动画.command"
