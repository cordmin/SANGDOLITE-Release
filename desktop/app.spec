# -*- mode: python ; coding: utf-8 -*-
# 화면은 웹판과 같은 파일을 그대로 넣는다. 저장소의 다른 파일(.git, .dorms-check 등)은 절대 넣지 않는다.
datas = [('../index.html', '.'), ('../privacy.html', '.'), ('icon.ico', '.'), ('frame.html', '.')]
datas += [(f'../{name}', name) for name in ('css', 'js', 'assets', 'vendor')]

a = Analysis(
    ['app.py'],
    datas=datas,
    hiddenimports=['webview.platforms.winforms', 'webview.platforms.edgechromium'],
    excludes=['torch', 'scipy', 'matplotlib', 'IPython', 'tkinter', 'pandas', 'numpy', 'PIL', 'sqlite3',
              'unittest', 'pydoc_data', 'lxml', 'aiohttp', 'yaml', 'openpyxl'],
    optimize=2,
)
pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, a.binaries, a.datas, [], name='생활기록부도우미LITE', console=False, upx=False, icon='icon.ico')
