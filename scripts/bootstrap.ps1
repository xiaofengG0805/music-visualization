$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Set-Location (Split-Path $PSScriptRoot -Parent)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Test-Node($Exe) {
  if (-not $Exe) { return $false }
  & $Exe -e 'const [a,b]=process.versions.node.split(/[.]/).map(Number);process.exit(a>=24||(a===22&&b>=12)?0:1)' 2>$null
  return ($LASTEXITCODE -eq 0)
}
try {
  $node = Get-Command node -ErrorAction SilentlyContinue
  $exe = if ($node) { $node.Source } else { $null }
  $portable = Join-Path $PWD '.runtime/node/node.exe'
  if ($env:WORKBENCH_PORTABLE_NODE -eq '1' -or -not (Test-Node $exe)) {
    if ((Test-Path $portable) -and (Test-Node $portable)) { $exe = $portable }
    else {
      Write-Host 'First start: downloading portable Node.js from nodejs.org (no admin required)...'
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
      New-Item -ItemType Directory -Force '.runtime' | Out-Null
      $stage = Join-Path $PWD ('.runtime/download.' + [guid]::NewGuid().ToString('N'))
      New-Item -ItemType Directory $stage | Out-Null
      try {
        $sums = (Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt').Content
        $match = [regex]::Match($sums, "(?m)^([a-f0-9]{64})\s+(node-(v24\.\d+\.\d+)-win-$arch\.zip)\s*$")
        if (-not $match.Success) { throw 'Cannot select Node.js release. Install Node.js 24 from https://nodejs.org/ and retry.' }
        $name = $match.Groups[2].Value
        $version = $match.Groups[3].Value
        $zip = Join-Path $stage $name
        Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$version/$name" -OutFile $zip
        if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $match.Groups[1].Value) { throw 'Node.js checksum mismatch. Please retry.' }
        Expand-Archive -LiteralPath $zip -DestinationPath $stage
        $unpacked = Join-Path $stage ([IO.Path]::GetFileNameWithoutExtension($name))
        if (-not (Test-Node (Join-Path $unpacked 'node.exe'))) { throw 'Node.js cannot run on this computer.' }
        if (Test-Path '.runtime/node') { Remove-Item -Recurse -Force '.runtime/node' }
        Move-Item -LiteralPath $unpacked -Destination '.runtime/node'
        $exe = $portable
      } finally { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
    }
  }
  $env:PATH = (Split-Path $exe -Parent) + ';' + $env:PATH
  & $exe scripts/start.mjs @args
  exit $LASTEXITCODE
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host 'Check your network, or install Node.js 24 from https://nodejs.org/ and try again.'
  exit 1
}
