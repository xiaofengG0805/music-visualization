#!/usr/bin/env bash
set -euo pipefail
skill_dir="$(cd -- "$(dirname -- "$0")/.." && pwd)"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
runtime_ok() { "$1" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>=24||(a===22&&b>=12)?0:1)' >/dev/null 2>&1; }
if [[ "${WORKBENCH_SKILL_FORCE_NODE:-0}" != 1 ]] && command -v node >/dev/null 2>&1 && runtime_ok "$(command -v node)"; then
  exec node "$skill_dir/scripts/workbench.mjs" "$@"
fi
runtime_dir="${WORKBENCH_SKILL_RUNTIME:-${XDG_CACHE_HOME:-$HOME/.cache}/score-motion-workbench-skill/node24}"
if [[ -x "$runtime_dir/bin/node" ]] && runtime_ok "$runtime_dir/bin/node"; then
  export PATH="$runtime_dir/bin:$PATH"
  exec "$runtime_dir/bin/node" "$skill_dir/scripts/workbench.mjs" "$@"
fi
case "$(uname -s)" in Darwin) platform=darwin ;; Linux) platform=linux ;; *) echo '此系统需要手动准备 Node.js 24。'; exit 1 ;; esac
case "$(uname -m)" in arm64|aarch64) arch=arm64 ;; x86_64) arch=x64 ;; *) echo '不支持此处理器，请手动准备 Node.js 24。'; exit 1 ;; esac
mkdir -p -- "$(dirname -- "$runtime_dir")"
stage="$(mktemp -d "$(dirname -- "$runtime_dir")/download.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
echo '正在准备便携 Node.js 24，仅写入用户缓存，无需管理员权限……'
curl --fail --location --connect-timeout 20 --max-time 60 'https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt' -o "$stage/sums.txt"
filename="$(awk -v suffix="-$platform-$arch.tar.gz" '$2 ~ (suffix "$") {print $2; exit}' "$stage/sums.txt")"
[[ "$filename" =~ ^node-v24\.[0-9]+\.[0-9]+-(darwin|linux)-(arm64|x64)\.tar\.gz$ ]] || { echo '无法确定 Node.js 版本。'; exit 1; }
version="${filename#node-}"; version="${version%%-$platform-*}"
curl --fail --location --connect-timeout 20 --max-time 180 "https://nodejs.org/dist/$version/$filename" -o "$stage/$filename"
expected="$(awk -v file="$filename" '$2==file {print $1}' "$stage/sums.txt")"
if command -v shasum >/dev/null 2>&1; then actual="$(shasum -a 256 "$stage/$filename" | awk '{print $1}')"; else actual="$(sha256sum "$stage/$filename" | awk '{print $1}')"; fi
[[ "$expected" == "$actual" ]] || { echo 'Node.js SHA-256 不符，停止执行。'; exit 1; }
mkdir "$stage/node"
tar -xzf "$stage/$filename" -C "$stage/node" --strip-components=1
runtime_ok "$stage/node/bin/node" || { echo '便携 Node.js 无法在此电脑运行。'; exit 1; }
if [[ -e "$runtime_dir" ]]; then echo "运行环境目录已存在，请核实后处理：$runtime_dir"; exit 1; fi
mv -- "$stage/node" "$runtime_dir"
export PATH="$runtime_dir/bin:$PATH"
"$runtime_dir/bin/node" "$skill_dir/scripts/workbench.mjs" "$@"
