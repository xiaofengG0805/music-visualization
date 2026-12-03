$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Test-Node($Exe) {
  if (-not $Exe -or -not (Test-Path -LiteralPath $Exe -PathType Leaf)) { return $false }
  & $Exe -e 'const [a,b]=process.versions.node.split(/[.]/).map(Number);process.exit(a>=24||(a===22&&b>=12)?0:1)' 2>$null
  return ($LASTEXITCODE -eq 0)
}
try {
  $node = Get-Command node -ErrorAction SilentlyContinue
  $exe = if ($node) { $node.Source } else { $null }
  if ($env:WORKBENCH_SKILL_FORCE_NODE -eq '1' -or -not (Test-Node $exe)) {
    $runtime = if ($env:WORKBENCH_SKILL_RUNTIME) { $env:WORKBENCH_SKILL_RUNTIME } else { Join-Path $env:LOCALAPPDATA 'score-motion-workbench-skill/node24' }
    $exe = Join-Path $runtime 'node.exe'
    if (-not (Test-Node $exe)) {
      Write-Host 'Preparing portable Node.js 24 in user cache; no administrator rights required...'
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
      $parent = Split-Path $runtime -Parent
      New-Item -ItemType Directory -Force $parent | Out-Null
      $stage = Join-Path $parent ('download.' + [guid]::NewGuid().ToString('N'))
      New-Item -ItemType Directory $stage | Out-Null
      try {
        $sums = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 'https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt').Content
        $match = [regex]::Match($sums, "(?m)^([a-f0-9]{64})\s+(node-(v24\.\d+\.\d+)-win-$arch\.zip)\s*$")
        if (-not $match.Success) { throw 'Cannot select official Node.js 24 release.' }
        $name = $match.Groups[2].Value
        $version = $match.Groups[3].Value
        $zip = Join-Path $stage $name
        Invoke-WebRequest -UseBasicParsing -TimeoutSec 180 "https://nodejs.org/dist/$version/$name" -OutFile $zip
        if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $match.Groups[1].Value) { throw 'Node.js SHA-256 mismatch; execution stopped.' }
        Expand-Archive -LiteralPath $zip -DestinationPath $stage
        $unpacked = Join-Path $stage ([IO.Path]::GetFileNameWithoutExtension($name))
        if (-not (Test-Node (Join-Path $unpacked 'node.exe'))) { throw 'Node.js cannot run on this computer.' }
        if (Test-Path $runtime) { throw "Runtime directory already exists; inspect before replacing: $runtime" }
        Move-Item -LiteralPath $unpacked -Destination $runtime
      } finally { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    }
  }
  $env:PATH = (Split-Path $exe -Parent) + ';' + $env:PATH
  & $exe (Join-Path $PSScriptRoot 'workbench.mjs') @args
  exit $LASTEXITCODE
} catch {
  Write-Error $_.Exception.Message
  exit 1
}
