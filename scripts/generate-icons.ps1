param(
    [Parameter(Mandatory = $true)]
    [string]$OutputDirectory,

    [Parameter(Mandatory = $true)]
    [string]$LogoPath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$chromeCandidates = @(
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)
$browserPath = $chromeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $browserPath) {
    throw 'Для генерации PNG-иконок нужен Chrome или Edge.'
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$temporaryRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
$temporaryDirectory = Join-Path $temporaryRoot ("youhack-adblock-icons-{0}" -f [Guid]::NewGuid().ToString('N'))
$resolvedTemporaryDirectory = [System.IO.Path]::GetFullPath($temporaryDirectory)
if (-not $resolvedTemporaryDirectory.StartsWith($temporaryRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Временная папка вышла за пределы системной временной директории.'
}
New-Item -ItemType Directory -Path $temporaryDirectory | Out-Null

try {
    $logoData = [Convert]::ToBase64String([System.IO.File]::ReadAllBytes($LogoPath))
    $htmlPath = Join-Path $temporaryDirectory 'icon.html'
    $masterPath = Join-Path $temporaryDirectory 'icon-master.png'
    $profilePath = Join-Path $temporaryDirectory 'chrome-profile'
    $html = @"
<!doctype html>
<meta charset="utf-8">
<style>
html,body{margin:0;width:512px;height:512px;overflow:hidden;background:transparent}
.icon{width:512px;height:512px;display:flex;align-items:center;justify-content:center;background:transparent}
img{display:block;width:500px;height:auto}
</style>
<div class="icon"><img src="data:image/svg+xml;base64,$logoData" alt=""></div>
"@
    [System.IO.File]::WriteAllText($htmlPath, $html, [System.Text.UTF8Encoding]::new($false))
    $pageUrl = 'file:///' + $htmlPath.Replace('\', '/')

    & $browserPath `
        '--headless=new' `
        '--disable-gpu' `
        '--no-first-run' `
        '--no-default-browser-check' `
        '--hide-scrollbars' `
        '--force-device-scale-factor=1' `
        '--window-size=512,512' `
        '--default-background-color=00000000' `
        "--user-data-dir=$profilePath" `
        "--screenshot=$masterPath" `
        $pageUrl | Out-Null

    if (-not (Test-Path -LiteralPath $masterPath)) {
        throw 'Браузер не создал исходную PNG-иконку.'
    }

    $master = [System.Drawing.Image]::FromFile($masterPath)
    try {
        foreach ($size in @(16, 32, 48, 128)) {
            $bitmap = [System.Drawing.Bitmap]::new($size, $size)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            try {
                $graphics.Clear([System.Drawing.Color]::Transparent)
                $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
                $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
                $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $graphics.DrawImage($master, 0, 0, $size, $size)
                $bitmap.Save((Join-Path $OutputDirectory ("icon{0}.png" -f $size)), [System.Drawing.Imaging.ImageFormat]::Png)
            }
            finally {
                $graphics.Dispose()
                $bitmap.Dispose()
            }
        }
    }
    finally {
        $master.Dispose()
    }
}
finally {
    if (Test-Path -LiteralPath $temporaryDirectory) {
        Remove-Item -LiteralPath $temporaryDirectory -Recurse -Force
    }
}
