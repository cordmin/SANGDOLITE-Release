# 선생님들께 나눠 줄 설치 파일을 만든다. Python, PyInstaller, Inno Setup 6 이 필요하다.
#   powershell -ExecutionPolicy Bypass -File desktop\build_setup.ps1
# 결과: desktop\Output\SangdoLiteSetup.exe → GitHub 릴리스(v<버전>)에 이 이름 그대로 올리면 쓰던 프로그램들이 새 버전을 알아본다.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$ver = [regex]::Match((Get-Content app.py -Raw -Encoding UTF8), "APP_VERSION = '(\d+\.\d+\.\d+)'").Groups[1].Value
if (-not $ver) { throw 'app.py 에서 버전을 찾지 못했습니다.' }
# 업데이트 창의 '업데이트 내역'은 이 파일에서 읽는다 (updater.py)
if (-not (Select-String RELEASE_NOTES.md -Pattern "^## v$ver$" -Quiet)) { throw "RELEASE_NOTES.md 에 v$ver 내용이 없습니다." }

python test_ai_cli.py
if ($LASTEXITCODE) { throw '점검을 통과하지 못했습니다.' }
python build_notices.py
if ($LASTEXITCODE) { throw '라이선스 목록을 만들지 못했습니다.' }
python -m PyInstaller --noconfirm app.spec
if ($LASTEXITCODE) { throw 'exe 를 만들지 못했습니다.' }

$iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 이 없습니다. https://jrsoftware.org 에서 설치해 주세요.' }
& $iscc "/DMyAppVersion=$ver" installer.iss
if ($LASTEXITCODE) { throw '설치 파일을 만들지 못했습니다.' }
Write-Host "완료: desktop\Output\SangdoLiteSetup.exe (v$ver)"
