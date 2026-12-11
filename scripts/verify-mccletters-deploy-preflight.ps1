param(
  [string]$DistIndex = "apps/web/dist/index.html",
  [string]$ModulePath = "/mccletters/",
  [string]$DeployDestination = ""
)

$ErrorActionPreference = "Stop"

function Fail {
  param([string]$Message)
  [Console]::Error.WriteLine("DEPLOY PREFLIGHT FAILED: $Message")
  exit 1
}

function Normalize-RemotePath {
  param([string]$Path)
  return ($Path -replace "\\", "/").TrimEnd("/")
}

if (-not $ModulePath.StartsWith("/")) {
  $ModulePath = "/$ModulePath"
}
if (-not $ModulePath.EndsWith("/")) {
  $ModulePath = "$ModulePath/"
}

$indexPath = Join-Path (Get-Location) $DistIndex
if (-not (Test-Path -LiteralPath $indexPath)) {
  Fail "Built index file not found at $DistIndex. Run the web build first or pass -DistIndex."
}

$html = Get-Content -Raw -LiteralPath $indexPath
$rootAssetMatches = [regex]::Matches($html, '(src|href)=["''](/assets/[^"'']+)["'']')
if ($rootAssetMatches.Count -gt 0) {
  $examples = ($rootAssetMatches | Select-Object -First 3 | ForEach-Object { $_.Groups[2].Value }) -join ", "
  Fail "Built HTML references root assets: $examples. Rebuild with Vite base '$ModulePath'."
}

$moduleAssetPattern = [regex]::Escape($ModulePath) + "assets/"
if ($html -notmatch $moduleAssetPattern) {
  Fail "Built HTML does not reference '${ModulePath}assets/'. Confirm Vite base and build output before deploy."
}

if ($DeployDestination) {
  $dest = Normalize-RemotePath $DeployDestination
  $moduleName = $ModulePath.Trim("/")
  $expectedPrefix = "/home/ctrak/public_html/$moduleName"

  if ($dest -eq "/home/ctrak/public_html/assets") {
    Fail "Destination $dest is the parent site's root assets folder."
  }
  if ($dest -notlike "$expectedPrefix*") {
    Fail "Destination $dest is outside the module-owned folder $expectedPrefix."
  }
}

Write-Output "MCC deploy preflight passed."
Write-Output "- Dist index: $DistIndex"
Write-Output "- Required module assets prefix: ${ModulePath}assets/"
if ($DeployDestination) {
  Write-Output "- Deploy destination: $(Normalize-RemotePath $DeployDestination)"
}
