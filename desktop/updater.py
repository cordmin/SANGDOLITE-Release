"""
새 버전 확인과 설치. 서논술형 채점 프로그램의 services/updater.py 와 같은 방식이다.

GitHub 릴리스(v<버전>)에 올린 설치 파일을 받아 조용히 설치한다. 설치하는 동안의 안내 창은 installer.iss 가 띄운다.
"""

import ctypes
import logging
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request

logger = logging.getLogger(__name__)

REPO = 'https://github.com/cordmin/SANGDOLITE-Release'
NOTES = 'https://raw.githubusercontent.com/cordmin/SANGDOLITE-Release/{tag}/desktop/RELEASE_NOTES.md'
SETUP_ASSET = 'SangdoLiteSetup.exe'   # installer.iss 의 OutputBaseFilename 과 같아야 한다
SAFE_TAG = re.compile(r'v\d+\.\d+\.\d+')


def _numbers(version):
    return [int(n) for n in version.lstrip('v').split('.')]


def release_notes(text, tag):
    """RELEASE_NOTES.md 에서 그 버전(## v1.0.1) 아래의 '- ' 줄만 꺼낸다."""
    notes, inside = [], False
    for line in text.splitlines():
        if line.startswith('## '):
            inside = line[3:].strip() == tag
        elif inside and line.startswith('- '):
            notes.append(line[2:].strip())
    return notes


def fetch_notes(tag):
    try:
        with urllib.request.urlopen(NOTES.format(tag=tag), timeout=5) as r:
            return release_notes(r.read().decode('utf-8'), tag)
    except Exception as e:   # 못 읽으면 내역 없이 묻는다
        logger.warning(f"업데이트 내역 확인 실패: {e}")
        return []


def is_store():
    """Microsoft Store에서 받은 프로그램인지. Windows가 스토어 포장(msix)으로 켠 프로그램에만 이름표를 붙여 준다."""
    return ctypes.windll.kernel32.GetCurrentPackageFullName(ctypes.byref(ctypes.c_uint32(0)), None) != 15700   # 15700 = 이름표 없음


def check_update(current):
    """releases/latest 는 최신 버전 쪽으로 넘어간다. API를 안 써서 학교처럼 여럿이 한 주소를 써도 안 막힌다."""
    if is_store():   # 스토어판은 Microsoft Store가 업데이트한다
        return {'available': False, 'status': 'store'}
    if not getattr(sys, 'frozen', False):
        return {'available': False, 'status': 'development'}
    try:
        with urllib.request.urlopen(f'{REPO}/releases/latest', timeout=5) as r:
            tag = r.geturl().rstrip('/').rsplit('/', 1)[-1]
        if tag == 'releases':   # 아직 한 번도 릴리스를 올리지 않았음
            return {'available': False, 'status': 'latest'}
        if not SAFE_TAG.fullmatch(tag):
            raise ValueError(f"버전 이름이 이상합니다: {tag}")
        if _numbers(tag) <= _numbers(current):
            return {'available': False, 'status': 'latest'}
        return {'available': True, 'version': tag, 'current': f'v{current}', 'notes': fetch_notes(tag)}
    except Exception as e:
        logger.warning(f"업데이트 확인 실패: {e}")
        return {'available': False, 'status': 'error'}


def install_update(tag):
    """설치 파일을 받아 실행한다. 부른 쪽이 창을 닫으면 설치가 진행되고, 끝나면 설치 파일이 프로그램을 다시 켠다."""
    if not SAFE_TAG.fullmatch(tag if isinstance(tag, str) else ''):
        raise ValueError("업데이트할 수 없는 버전입니다.")
    path = os.path.join(tempfile.mkdtemp(prefix='sangdolite_setup_'), SETUP_ASSET)
    # 연결이 끊기면 멈춰 있지 않고 다시 시도할 수 있게 시간 제한을 둔다
    with urllib.request.urlopen(f'{REPO}/releases/download/{tag}/{SETUP_ASSET}', timeout=30) as r, open(path, 'wb') as f:
        shutil.copyfileobj(r, f)

    # 지금 프로그램이 쓰던 부품 위치가 설치 파일과 새 프로그램에 섞여 들어가지 않게 한다
    ctypes.windll.kernel32.SetDllDirectoryW(None)
    subprocess.Popen([path, '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/CLOSEAPPLICATIONS'],
                     env={**os.environ, 'PYINSTALLER_RESET_ENVIRONMENT': '1'},
                     creationflags=subprocess.DETACHED_PROCESS)
