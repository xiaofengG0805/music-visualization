#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
runtime_ok() { "$1" -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>=24||(a===22&&b>=12)?0:1)' >/dev/null 2>&1; }
if [[ "${WORKBENCH_PORTABLE_NODE:-0}" != 1 ]] && command -v node >/dev/null 2>&1 && runtime_ok "$(command -v node)"; then
  exec node scripts/start.mjs "$@"
fi
if [[ -x .runtime/node/bin/node ]] && runtime_ok "$PWD/.runtime/node/bin/node"; then
  export PATH="$PWD/.runtime/node/bin:$PATH"
  exec node scripts/start.mjs "$@"
fi
case "$(uname -s)" in Darwin) platform=darwin ;; Linux) platform=linux ;; *) echo '请安装 Node.js 24 后重试：https://nodejs.org/'; exit 1 ;; esac
case "$(uname -m)" in arm64|aarch64) arch=arm64 ;; x86_64) arch=x64 ;; *) echo '不支持此处理器，请手动安装 Node.js 24。'; exit 1 ;; esac
mkdir -p .runtime
stage="$(mktemp -d "$PWD/.runtime/download.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
echo '首次启动：正在从 nodejs.org 下载便携运行环境，无需管理员权限……'
base=https://nodejs.org/dist/latest-v24.x
curl --fail --location --retry 2 --connect-timeout 20 "$base/SHASUMS256.txt" -o "$stage/SHASUMS256.txt"
filename="$(awk -v suffix="-$platform-$arch.tar.gz" '$2 ~ (suffix "$") {print $2; exit}' "$stage/SHASUMS256.txt")"
[[ "$filename" =~ ^node-v24\.[0-9]+\.[0-9]+-(darwin|linux)-(arm64|x64)\.tar\.gz$ ]] || { echo '无法确定运行环境版本，请手动安装 Node.js 24。'; exit 1; }
# Use the immutable version URL once the index has selected a release.
version="${filename#node-}"; version="${version%%-$platform-*}"
curl --fail --location --retry 2 --connect-timeout 20 "https://nodejs.org/dist/$version/$filename" -o "$stage/$filename"
expected="$(awk -v file="$filename" '$2==file {print $1}' "$stage/SHASUMS256.txt")"
if command -v shasum >/dev/null 2>&1; then actual="$(shasum -a 256 "$stage/$filename" | awk '{print $1}')"; else actual="$(sha256sum "$stage/$filename" | awk '{print $1}')"; fi
[[ "$expected" == "$actual" ]] || { echo '运行环境校验失败，请重试。'; exit 1; }
mkdir "$stage/node"
tar -xzf "$stage/$filename" -C "$stage/node" --strip-components=1
runtime_ok "$stage/node/bin/node" || { echo '运行环境不能在此电脑启动。'; exit 1; }
rm -rf .runtime/node
mv "$stage/node" .runtime/node
export PATH="$PWD/.runtime/node/bin:$PATH"
node scripts/start.mjs "$@"
