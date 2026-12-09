#!/bin/zsh
# One-time migration: one working directory, one desktop entry, one server.
set -eu
project_root="${0:A:h:h:h}"
legacy_root="$HOME/.codex/.chatgpt-projects/g-p-69ec3093500881919d1612bca00f8593/note-playback-animation"
desktop_launcher="$HOME/Desktop/音符动画工作台.command"
desktop_temp=''

fail() {
  print -u2 -- "$1"
  if [[ -t 0 ]]; then
    print '按任意键退出。'
    read -k 1 || true
  fi
  exit 1
}
trap '[[ -z "$desktop_temp" ]] || rm -f -- "$desktop_temp"' EXIT
[[ -f "$project_root/package.json" && -x "$project_root/启动音符动画.command" ]] || fail '请保留脚本在最新版项目目录内。'
if [[ -L "$legacy_root" ]]; then
  [[ "${legacy_root:A}" == "$project_root" ]] || fail '旧入口指向其他目录，已停止整理。'
elif [[ -e "$legacy_root" ]]; then
  [[ -d "$legacy_root/src" && -f "$legacy_root/package.json" ]] || fail '旧目录不是预期的工作台，已停止整理。'
fi

typeset -a listener_pids=()
typeset -U listener_pids
for port in 5173 5174; do
  port_pids=(${(f)"$(lsof -nP -t -iTCP:$port -sTCP:LISTEN 2>/dev/null || true)"})
  for listener_pid in "${port_pids[@]}"; do
    [[ -n "$listener_pid" ]] || continue
    listener_cwd="$(lsof -a -p "$listener_pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"
    if [[ "$listener_cwd" == "$project_root" || "$listener_cwd" == "$legacy_root" ]]; then
      listener_pids+=("$listener_pid")
    elif [[ "$port" == 5173 ]]; then
      fail "5173 正被其他项目使用：$listener_cwd。请先关闭该服务。"
    fi
  done
done
print "唯一维护目录：$project_root"
print "桌面启动器：$desktop_launcher"
print '旧项目将完整移入归档，原地址改为指向最新版的链接。'
print '工作台统一使用：http://127.0.0.1:5173/'
[[ "${1:-}" != --check ]] || exit 0
[[ -w "$HOME/Desktop" && -w "${legacy_root:h}" ]] || fail '当前终端不能修改桌面或旧入口，请在访达中双击运行此脚本。'
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v npm >/dev/null 2>&1 || fail '未找到 Node.js/npm。'
cd -- "$project_root"
npm run build || fail '构建未通过，未整理旧项目。'
npm test -- --run || fail '测试未通过，未整理旧项目。'

# Stage the exact desktop entry and backup before changing either entry point.
mkdir -p -- "${project_root:h}/归档"
archive_root="$(mktemp -d "${project_root:h}/归档/旧工作台-$(date +%Y%m%d-%H%M%S)-XXXXXX")"
if [[ -e "$desktop_launcher" || -L "$desktop_launcher" ]]; then
  cp -p -- "$desktop_launcher" "$archive_root/音符动画工作台.command.original" || fail '无法备份桌面启动器，未替换入口。'
fi
desktop_temp="$(mktemp "$HOME/Desktop/.music-workbench.XXXXXX")"
printf '#!/bin/zsh\nexec %q\n' "$project_root/启动音符动画.command" > "$desktop_temp"
chmod 755 "$desktop_temp"
zsh -n "$desktop_temp" || fail '启动器校验失败，未替换入口。'

for listener_pid in "${listener_pids[@]}"; do
  kill -TERM "$listener_pid" || fail '无法停止原服务，文件仍保留；请关闭原工作台终端后重试。'
done
for attempt in {1..50}; do
  active=false
  for listener_pid in "${listener_pids[@]}"; do
    kill -0 "$listener_pid" 2>/dev/null && active=true
  done
  [[ "$active" == true ]] || break
  sleep 0.1
done
[[ "$active" != true ]] || fail '原服务尚未退出，请稍后重新运行。'

if [[ -d "$legacy_root" && ! -L "$legacy_root" ]]; then
  mv -- "$legacy_root" "$archive_root/旧项目" || fail '旧项目归档失败，未替换入口。'
  if ! ln -s -- "$project_root" "$legacy_root"; then
    mv -- "$archive_root/旧项目" "$legacy_root"
    fail '创建统一入口失败，旧项目已还原。'
  fi
elif [[ ! -e "$legacy_root" && ! -L "$legacy_root" ]]; then
  ln -s -- "$project_root" "$legacy_root" || fail '创建统一入口失败。'
fi
[[ "${legacy_root:A}" == "$project_root" ]] || fail '旧入口校验失败，备份已保留。'
mv -f -- "$desktop_temp" "$desktop_launcher" || fail '桌面入口替换失败，备份已保留。'
desktop_temp=''
print "整理完成。原文件完整归档在：$archive_root"
print '以后继续双击桌面的「音符动画工作台」，即打开这同一个最新版。'
exec "$project_root/启动音符动画.command"
