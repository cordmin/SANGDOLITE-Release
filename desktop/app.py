"""
생활기록부 도우미 Windows 프로그램

웹판과 똑같은 화면(위 폴더의 index.html)을 창에 띄우고, 사용자가 구독 중인 AI에 연결해 준다.
내 API 키로 쓰는 길은 웹판 코드(js/app.js) 그대로다. 학생부 점검도 화면 안에서만 하고 여기로 넘어오지 않는다.
"""

import ctypes
import json
import logging
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import threading

import webview
from flask import Flask, abort, jsonify, request, send_from_directory
from werkzeug.serving import make_server

import ai_cli
import updater

APP_VERSION = '3.0.0'   # 설치 파일을 만들 때도 이 값을 읽는다 (build_setup.ps1)

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = getattr(sys, '_MEIPASS', os.path.dirname(HERE))
DATA_DIR = os.environ.get('SANGDOLITE_DATA_DIR') or os.path.join(os.environ['APPDATA'], '생활기록부도우미LITE')
SETTINGS_FILE = os.path.join(DATA_DIR, 'settings.json')
SETTING_KEYS = {'sangdolite_api_key', 'hide_tour', 'ai_source', 'ai_effort', *(f'ai_model_{p}' for p in ai_cli.TOOLS)}
PROVIDER = f"<any({', '.join(ai_cli.TOOLS)}):provider>"

# 컴퓨터마다 확장자 정보가 달라, 맞춤법 검사 파일이 막히지 않게 직접 정해 둔다
for kind, ext in (('text/javascript', '.js'), ('text/javascript', '.mjs'), ('application/wasm', '.wasm'), ('text/css', '.css')):
    mimetypes.add_type(kind, ext)

app = Flask(__name__, static_folder=None)


@app.before_request
def only_this_window():
    """다른 웹페이지가 이 프로그램의 주소로 요청을 보내 설정을 보거나 AI를 쓰는 것을 막는다"""
    here = request.host_url.rstrip('/')
    if request.host.split(':')[0] not in ('127.0.0.1', 'localhost') or request.headers.get('Origin', here) != here:
        abort(403)


def load_settings():
    try:
        with open(SETTINGS_FILE, encoding='utf-8') as f:
            return {k: v for k, v in json.load(f).items() if k in SETTING_KEYS and isinstance(v, str)}
    except FileNotFoundError:
        return {}
    except (OSError, ValueError, AttributeError) as e:
        logger.warning(f"설정을 읽지 못해 처음 상태로 엽니다: {e}")
        return {}


# ── 화면 ─────────────────────────────────────────────────────────────
@app.get('/')
@app.get('/index.html')
def index():
    with open(os.path.join(ROOT, 'index.html'), encoding='utf-8') as f:
        page = f.read()
    settings = json.dumps(load_settings(), ensure_ascii=False).replace('<', '\\u003c')
    page = page.replace('<head>', f"<head>\n    <script>window.DESKTOP_SETTINGS = {settings}; const APP_VERSION = '{APP_VERSION}';</script>", 1)
    with open(os.path.join(getattr(sys, '_MEIPASS', HERE), 'frame.html'), encoding='utf-8') as f:   # 제목 줄·업데이트·사용 안내
        page = re.sub(r'<body[^>]*>', lambda body: body[0] + '\n' + f.read(), page, count=1)
    return page, {'Cache-Control': 'no-store'}


@app.get('/privacy.html')
def privacy():
    return send_from_directory(ROOT, 'privacy.html')


@app.get('/<any(css, js, assets, vendor):top>/<path:name>')
def page_file(top, name):
    return send_from_directory(os.path.join(ROOT, top), name)


# ── 설정과 AI 연결 ───────────────────────────────────────────────────
@app.post('/api/settings')
def save_settings():
    data = request.get_json()
    if not isinstance(data, dict) or not set(data) <= SETTING_KEYS or not all(isinstance(v, str) for v in data.values()):
        abort(400)
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(SETTINGS_FILE + '.tmp', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    os.replace(SETTINGS_FILE + '.tmp', SETTINGS_FILE)   # 쓰다가 꺼져도 앞서 저장한 설정은 남는다
    return jsonify(success=True)


@app.get(f'/api/ai/{PROVIDER}')
def ai_status(provider):
    return jsonify(ai_cli.get_status(provider))


@app.post(f'/api/ai/{PROVIDER}/install')
def ai_install(provider):
    if updater.is_store():   # 스토어 규칙(10.2.2): 인터넷에서 받은 명령을 실행하지 않고 공식 안내만 보여 준다
        return jsonify(by_hand=True)
    ai_cli.open_install(provider)
    return jsonify(by_hand=False)


@app.post(f'/api/ai/{PROVIDER}/login')
def ai_login(provider):
    ai_cli.open_login(provider)
    return jsonify(success=True)


@app.post(f'/api/ai/{PROVIDER}/ask')
def ai_ask(provider):
    """{prompt, model, effort} → {success, result} 또는 {success: false, error}. '[안내] '로 시작하는 말은 화면에 그대로 보여 준다."""
    data = request.get_json()
    if not re.fullmatch(r'\w[\w.\-]*', data['model']) or data['effort'] not in ai_cli.EFFORTS:   # 명령줄에 들어가는 값
        abort(400)
    try:
        text = ai_cli.ask(provider, data['prompt'], data['model'], data['effort']).strip()
        return jsonify(success=True, result=text) if text else jsonify(success=False, error='[안내] AI가 빈 답을 보냈습니다. 다시 시도해 주세요.')
    except ai_cli.AiStopError as e:
        return jsonify(success=False, error=f'[안내] {e}')
    except subprocess.TimeoutExpired:
        return jsonify(success=False, error=f'[안내] AI가 {ai_cli.TIMEOUT_SEC // 60}분 안에 답하지 않았습니다. 잠시 뒤 다시 시도해 주세요.')
    except Exception:
        logger.exception("문장 만들기 실패")
        return jsonify(success=False, error='[안내] AI가 답을 주지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.')


# ── 업데이트 ─────────────────────────────────────────────────────────
@app.get('/api/check_update')
def check_update():
    return jsonify(updater.check_update(APP_VERSION))


@app.post('/api/install_update')
def install_update():
    try:
        updater.install_update(request.get_json().get('version'))
    except Exception as e:
        logger.exception("업데이트 설치 실패")
        return jsonify(success=False, error=str(e))
    threading.Timer(0.5, window_api.exit_app).start()   # 답을 돌려준 뒤 창을 닫아야 설치가 진행된다
    return jsonify(success=True)


# ── 창 ───────────────────────────────────────────────────────────────
class WindowApi:
    """화면(frame.html)이 부르는 창 제어. 테두리 없는 창이라 제목 줄과 크기 조절을 직접 만든다. 서논술형 채점 프로그램과 같다."""

    def __init__(self):
        self._win = None
        self._min = (1100, 640)      # 이보다 좁으면 휴대폰용 화면으로 바뀐다
        self._maximized = False
        self._normal_bounds = None   # 최대화 직전 위치·크기
        self._allow_exit = False

    def minimize(self):
        self._win.minimize()

    def is_maximized(self):
        return self._maximized

    def toggle_maximize(self):
        if self._maximized:
            self._apply_bounds(*self._normal_bounds)
        else:
            self._normal_bounds = (self._win.x, self._win.y, self._win.width, self._win.height)
            self._apply_bounds(*self._work_area())
        self._maximized = not self._maximized
        self._sync_maximize_button()

    def _sync_maximize_button(self):
        self._win.evaluate_js(f"setMaximized({json.dumps(self._maximized)})")

    # 테두리 없는 창은 윈도우 최대화를 쓰면 작업 표시줄까지 덮는다. 작업 표시줄을 뺀 크기로 직접 맞춘다.
    def _work_area(self):
        class MONITORINFO(ctypes.Structure):
            _fields_ = [('cbSize', ctypes.c_ulong), ('rcMonitor', ctypes.c_long * 4),
                        ('rcWork', ctypes.c_long * 4), ('dwFlags', ctypes.c_ulong)]
        user32 = ctypes.windll.user32
        hwnd = self._win.native.Handle.ToInt32()
        info = MONITORINFO(cbSize=ctypes.sizeof(MONITORINFO))
        user32.GetMonitorInfoW(user32.MonitorFromWindow(hwnd, 2), ctypes.byref(info))
        scale = user32.GetDpiForWindow(hwnd) / 96
        left, top, right, bottom = info.rcWork
        return left / scale, top / scale, (right - left) / scale, (bottom - top) / scale

    def _apply_bounds(self, x, y, w, h):
        self._win.move(int(x), int(y))
        self._win.resize(int(w), int(h))

    def get_bounds(self):
        return {'x': self._win.x, 'y': self._win.y, 'w': self._win.width, 'h': self._win.height, 'min_w': self._min[0], 'min_h': self._min[1]}

    def set_bounds(self, x, y, w, h):
        self._apply_bounds(x, max(0, y), max(self._min[0], w), max(self._min[1], h))
        if self._maximized:   # 직접 크기를 바꿨으면 최대화 상태가 아니다
            self._maximized = False
            self._sync_maximize_button()

    def exit_app(self):
        self._allow_exit = True
        self._win.destroy()

    def _on_closing(self):
        if self._allow_exit or not self._win.events.loaded.is_set():   # 화면이 아직 안 떴으면 물어볼 수 없으니 그냥 닫는다
            return True
        # 닫기 처리 중에 화면 답을 기다리면 창이 멈추므로 따로 부른다
        threading.Thread(target=self._win.evaluate_js, args=('openExit()',), daemon=True).start()
        return False


window_api = WindowApi()


if __name__ == '__main__':
    # ponytail: 창을 둘 띄우면 먼저 연 창이 받는 중이던 답이 끊길 수 있음. 문제가 되면 창마다 폴더를 나눌 것
    shutil.rmtree(ai_cli.WORK_ROOT, ignore_errors=True)
    server = make_server('127.0.0.1', 0, app, threaded=True)   # 0 = 비어 있는 번호를 알아서 고름
    threading.Thread(target=server.serve_forever, daemon=True).start()

    webview.settings['ALLOW_DOWNLOADS'] = True   # 엑셀·PDF 내려받기
    screen = webview.screens[0]
    window_api._min = (min(1100, screen.width), min(640, screen.height - 48))
    w, h = min(1360, screen.width), min(860, screen.height - 48)
    x, y = screen.x + (screen.width - w) // 2, screen.y + (screen.height - 48 - h) // 2
    window_api._win = webview.create_window(
        '생활기록부 도우미 LITE', f'http://127.0.0.1:{server.server_port}', js_api=window_api,
        x=x, y=y, width=w, height=h, min_size=window_api._min, frameless=True, easy_drag=False, text_select=True)
    window_api._win.events.closing += window_api._on_closing

    def fit():
        # 테두리를 없애면서 창이 조금 줄어들므로, 뜬 뒤에 한 번 더 정확히 맞춘다
        window_api._win.events.shown.wait()
        window_api._apply_bounds(x, y, w, h)

    webview.start(fit, icon=os.path.join(getattr(sys, '_MEIPASS', HERE), 'icon.ico'))
