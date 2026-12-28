# 构建前端并发布为 Windows 单文件 exe（自带 .NET 运行时，无需安装环境）
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot

Push-Location $root
try {
    npm --prefix web run build
    if ($LASTEXITCODE -ne 0) {
        throw '前端构建失败'
    }

    $out = Join-Path $root 'release'
    if (Test-Path $out) {
        Remove-Item $out -Recurse -Force
    }

    dotnet publish 'host\StardewDashboard.Host' `
        -c Release `
        -r win-x64 `
        --self-contained true `
        -p:PublishSingleFile=true `
        -p:IncludeNativeLibrariesForSelfExtract=true `
        -p:EnableCompressionInSingleFile=true `
        -p:DebugType=none `
        -p:DebugSymbols=false `
        -o $out
    if ($LASTEXITCODE -ne 0) {
        throw '宿主发布失败'
    }

    # 单文件发布仍会附带 WebView2 的 XML 文档，分享时不需要
    Get-ChildItem $out -Filter '*.xml' | Remove-Item -Force

    $src = Join-Path $out 'StardewDashboard.exe'
    $dst = Join-Path $out '星露谷存档仪表盘-byGYT0106.exe'
    Rename-Item $src '星露谷存档仪表盘-byGYT0106.exe'

    $size = [math]::Round((Get-Item $dst).Length / 1MB, 1)
    Write-Output "已生成: $dst ($size MB)"
} finally {
    Pop-Location
}
