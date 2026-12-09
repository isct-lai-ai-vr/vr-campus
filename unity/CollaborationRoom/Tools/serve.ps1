param(
    [int]$Port = 8080,
    [string]$Root = $PSScriptRoot,
    [switch]$Open,
    # -Raw: send compressed files as plain bytes without Content-Encoding, like GitHub Pages does
    #       (tests the build's decompression fallback before publishing)
    [switch]$Raw
)

$Root = [System.IO.Path]::GetFullPath($Root).TrimEnd('\')
$mime = @{
    '.html' = 'text/html; charset=utf-8'; '.js' = 'application/javascript'; '.css' = 'text/css'
    '.json' = 'application/json'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.ico' = 'image/x-icon'
    '.svg' = 'image/svg+xml'; '.wasm' = 'application/wasm'; '.data' = 'application/octet-stream'
    '.txt' = 'text/plain; charset=utf-8'; '.mem' = 'application/octet-stream'
}

function Get-Mime([string]$name) {
    $ext = [System.IO.Path]::GetExtension($name).ToLowerInvariant()
    if ($mime.ContainsKey($ext)) { return $mime[$ext] }
    return 'application/octet-stream'
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
$url = "http://localhost:$Port/"
Write-Host "Serving $Root"
Write-Host "Open $url   (Ctrl+C to stop)"
if ($Open) { Start-Process $url }

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        try {
            $req = $ctx.Request; $res = $ctx.Response
            $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
            # folders serve their index.html, like GitHub Pages
            if ($rel -eq '' -or $rel.EndsWith('/')) { $rel = $rel + 'index.html' }
            $full = [System.IO.Path]::GetFullPath((Join-Path $Root ($rel -replace '/', '\')))
            if (-not ($full -eq $Root -or $full.StartsWith($Root + '\', [System.StringComparison]::OrdinalIgnoreCase))) {
                $res.StatusCode = 403
            }
            elseif (Test-Path -LiteralPath $full -PathType Container) {
                # /room -> /room/ so that relative URLs (Build/...) resolve inside the folder
                $res.StatusCode = 301
                $res.RedirectLocation = $req.Url.AbsolutePath + '/'
            }
            elseif (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
                $res.StatusCode = 404
            }
            else {
                $inner = $full
                $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
                if ($Raw) { }
                elseif ($ext -eq '.gz') { $res.AddHeader('Content-Encoding', 'gzip'); $inner = $full.Substring(0, $full.Length - 3) }
                elseif ($ext -eq '.br') { $res.AddHeader('Content-Encoding', 'br'); $inner = $full.Substring(0, $full.Length - 3) }
                elseif ($ext -eq '.unityweb') {
                    # Unity 6 names compressed files *.unityweb; detect gzip by magic bytes, otherwise assume brotli
                    $fs = [System.IO.File]::OpenRead($full); $b0 = $fs.ReadByte(); $b1 = $fs.ReadByte(); $fs.Close()
                    if ($b0 -eq 0x1f -and $b1 -eq 0x8b) { $res.AddHeader('Content-Encoding', 'gzip') } else { $res.AddHeader('Content-Encoding', 'br') }
                    $inner = $full.Substring(0, $full.Length - 9)
                }
                $res.ContentType = Get-Mime $inner
                $bytes = [System.IO.File]::ReadAllBytes($full)
                $res.ContentLength64 = $bytes.Length
                $res.StatusCode = 200
                if ($req.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
            }
            Write-Host ("{0} {1} {2}" -f $res.StatusCode, $req.HttpMethod, $req.Url.AbsolutePath)
        }
        catch {
            Write-Host "Request error: $($_.Exception.Message)"
        }
        finally {
            try { $ctx.Response.Close() } catch {}
        }
    }
}
finally {
    $listener.Stop()
}
