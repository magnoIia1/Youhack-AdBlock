param(
    [switch]$NoArchive
)

$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$sourceDirectory = Join-Path $projectRoot 'src'
$distributionDirectory = Join-Path $projectRoot 'dist'
$resolvedProjectRoot = [System.IO.Path]::GetFullPath($projectRoot).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$resolvedDistribution = [System.IO.Path]::GetFullPath($distributionDirectory)

if (-not $resolvedDistribution.StartsWith($resolvedProjectRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Папка сборки находится за пределами проекта.'
}

if (Test-Path -LiteralPath $distributionDirectory) {
    Remove-Item -LiteralPath $distributionDirectory -Recurse -Force
}
New-Item -ItemType Directory -Path $distributionDirectory | Out-Null

$commonFiles = @(
    'background.js',
    'content.css',
    'content.js',
    'popup.css',
    'popup.html',
    'popup.js',
    'rules.json',
    'rules.side.json',
    'rules.page.json'
)

$targets = @(
    @{ Name = 'chromium'; Manifest = 'manifest.chromium.json' },
    @{ Name = 'firefox'; Manifest = 'manifest.firefox.json' }
)

foreach ($target in $targets) {
    $targetDirectory = Join-Path $distributionDirectory $target.Name
    New-Item -ItemType Directory -Path $targetDirectory | Out-Null

    foreach ($file in $commonFiles) {
        Copy-Item -LiteralPath (Join-Path $sourceDirectory $file) -Destination $targetDirectory
    }
    Copy-Item -LiteralPath (Join-Path $sourceDirectory $target.Manifest) -Destination (Join-Path $targetDirectory 'manifest.json')
    $targetIcons = Join-Path $targetDirectory 'icons'
    New-Item -ItemType Directory -Path $targetIcons -Force | Out-Null
    $officialLogo = Join-Path $sourceDirectory 'icons\youhack-logo.svg'
    Copy-Item -LiteralPath $officialLogo -Destination (Join-Path $targetIcons 'youhack-logo.svg')
    & (Join-Path $projectRoot 'scripts\generate-icons.ps1') -OutputDirectory $targetIcons -LogoPath $officialLogo

    if (-not $NoArchive) {
        $archivePath = Join-Path $distributionDirectory ("youhack-adblock-{0}.zip" -f $target.Name)
        Compress-Archive -Path (Join-Path $targetDirectory '*') -DestinationPath $archivePath -CompressionLevel Optimal
    }
}

Write-Host "Готово: $distributionDirectory"
