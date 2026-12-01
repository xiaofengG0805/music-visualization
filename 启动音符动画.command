#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

stop_with_error() {
  print -u2 -- "$1"
  print '按任意键退出。'
  read -k 1
  exit 1
}

workbench_root="$PWD"
old_workbench_root="$HOME/.codex/.chatgpt-projects/g-p-69ec3093500881919d1612bca00f8593/note-playback-animation"
typeset -a listener_pids=()
typeset -U listener_pids
# Retire the temporary preview too; never leave two workbench servers running.
for port in 5173 5174; do
  port_pids=(${(f)"$(lsof -nP -t -iTCP:$port -sTCP:LISTEN 2>/dev/null)"})
  for listener_pid in "${port_pids[@]}"; do
    [[ -n "$listener_pid" ]] || continue
    listener_cwd="$(lsof -a -p "$listener_pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"
    if [[ "$listener_cwd" == "$workbench_root" || "$listener_cwd" == "$old_workbench_root" ]]; then
      listener_pids+=("$listener_pid")
    elif [[ "$port" == 5173 ]]; then
      stop_with_error "5173 端口由其他项目占用：$listener_cwd。请先关闭该服务。"
    fi
  done
done
for listener_pid in "${listener_pids[@]}"; do
  [[ -n "$listener_pid" ]] || continue
  kill -TERM "$listener_pid" || stop_with_error '无法停止旧工作台；请关闭原来的启动终端后重试。'
done
for attempt in {1..50}; do
  active=false
  for listener_pid in "${listener_pids[@]}"; do
    kill -0 "$listener_pid" 2>/dev/null && active=true
  done
  [[ "$active" == true ]] || break
  sleep 0.1
done
print "正在从 $workbench_root 启动修复版工作台。"
bash scripts/bootstrap.sh || stop_with_error '本地服务启动失败，请查看上方错误。'
