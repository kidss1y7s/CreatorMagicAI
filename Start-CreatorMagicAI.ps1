$root = "$env:USERPROFILE\Desktop\CreatorMagicAI"

Set-Location $root

$server = New-Object Net.HttpListener
$server.Prefixes.Add("http://127.0.0.1:5500/")
$server.Start()

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "   CREATORMAGIC AI SERVER RUNNING" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "Website: http://127.0.0.1:5500" -ForegroundColor Yellow
Write-Host "Keep this window open." -ForegroundColor Green

Start-Process "http://127.0.0.1:5500"

while ($server.IsListening) {

    $context = $server.GetContext()

    $path = [Uri]::UnescapeDataString(
        $context.Request.Url.AbsolutePath.TrimStart('/')
    )

    if (!$path) {
        $path = "index.html"
    }

    $file = Join-Path $root $path

    if (Test-Path -LiteralPath $file -PathType Leaf) {

        $bytes = [IO.File]::ReadAllBytes($file)

        $mime = switch ([IO.Path]::GetExtension($file).ToLower()) {
            ".html" { "text/html; charset=utf-8" }
            ".css"  { "text/css; charset=utf-8" }
            ".js"   { "application/javascript; charset=utf-8" }
            ".json" { "application/json" }
            ".png"  { "image/png" }
            ".jpg"  { "image/jpeg" }
            ".svg"  { "image/svg+xml" }
            default { "application/octet-stream" }
        }

        $context.Response.StatusCode = 200
        $context.Response.ContentType = $mime

    } else {

        $bytes = [Text.Encoding]::UTF8.GetBytes("404 File Not Found")
        $context.Response.StatusCode = 404
        $context.Response.ContentType = "text/plain"
    }

    $context.Response.ContentLength64 = $bytes.Length

    $context.Response.OutputStream.Write(
        $bytes, 0, $bytes.Length
    )

    $context.Response.Close()
}