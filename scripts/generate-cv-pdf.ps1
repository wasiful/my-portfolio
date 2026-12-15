$ErrorActionPreference = "Stop"

$edgeCandidates = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$edge = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $edge) {
    throw "Microsoft Edge was not found. Install Edge to generate the CV PDF."
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$source = Join-Path $projectRoot "cv-source\index.html"
$output = Join-Path $projectRoot "static\Wasiful-Alam-CV.pdf"
$sourceUri = ([System.Uri]$source).AbsoluteUri
$userData = Join-Path $env:TEMP ("wasiful-cv-" + [guid]::NewGuid().ToString("N"))

if (Test-Path $output) {
    Remove-Item -LiteralPath $output -Force
}

try {
    & $edge --headless=new --disable-gpu --disable-extensions --disable-plugins --no-first-run --no-pdf-header-footer "--user-data-dir=$userData" "--print-to-pdf=$output" $sourceUri

    $deadline = (Get-Date).AddSeconds(30)
    $stableSize = $false
    while ((Get-Date) -lt $deadline) {
        if (Test-Path $output) {
            $size = (Get-Item -LiteralPath $output).Length
            if ($size -gt 1000) {
                Start-Sleep -Milliseconds 500
                if ((Get-Item -LiteralPath $output).Length -eq $size) {
                    $stableSize = $true
                    break
                }
            }
        }
        Start-Sleep -Milliseconds 500
    }

    if (-not $stableSize) {
        throw "Edge did not create the expected PDF at $output."
    }

    $pdf = [System.IO.File]::ReadAllBytes($output)
    $tailLength = [Math]::Min(1024, $pdf.Length)
    $pdfTail = [System.Text.Encoding]::ASCII.GetString($pdf, $pdf.Length - $tailLength, $tailLength)
    if ([System.Text.Encoding]::ASCII.GetString($pdf, 0, 5) -ne "%PDF-" -or $pdfTail -notmatch "%%EOF") {
        throw "The generated CV file is not a valid PDF."
    }
}
finally {
    if (Test-Path $userData) {
        Remove-Item -LiteralPath $userData -Recurse -Force
    }
}

Write-Output "Generated $output"
