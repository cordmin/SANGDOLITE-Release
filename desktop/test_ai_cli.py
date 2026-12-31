"""Windows 프로그램 자체 점검: 가짜 AI로 답 받기·거절·흔적 지우기·한도 멈춤·설치 알아채기와 설정 저장·접근 막기를 확인 (실제 AI는 부르지 않음)

    python desktop/test_ai_cli.py
"""

import os
import re
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

os.environ['SANGDOLITE_DATA_DIR'] = tempfile.mkdtemp()   # 진짜 설정을 건드리지 않게
import ai_cli
import app

FAKE = r'''
import json, sys
def out(o): print(json.dumps(o), flush=True)
for line in sys.stdin:
    m = json.loads(line); method = m.get('method')
    if method == 'session/new': out({'id': m['id'], 'result': {'sessionId': 's'}})
    elif method == 'session/set_model' and m['params']['modelId'] == 'empty-medium':
        out({'id': m['id'], 'error': {'code': 1, 'message': 'quota exhausted'}})
    elif method == 'session/prompt':
        out({'id': 99, 'method': 'session/request_permission', 'params': {}})
        reply = json.loads(sys.stdin.readline())
        assert reply['result']['outcome']['outcome'] == 'cancelled'
        for t in ('{"a"', ': 1}'):
            out({'method': 'session/update', 'params': {'update': {'sessionUpdate': 'agent_message_chunk', 'content': {'text': t}}}})
        out({'id': m['id'], 'result': {'stopReason': 'end_turn'}})
    else: out({'id': m['id'], 'result': {}})
'''

FAKE_CODEX = r'''
import json, sys
a = sys.argv[1:]
if a == ['login', 'status']:
    print(open(__file__ + '.login').read(), file=sys.stderr); sys.exit()
model = a[a.index('--model') + 1]
if model == 'old': sys.exit('Error: Unknown feature flag: view_image')
assert a[a.index('--sandbox') + 1] == 'read-only' and '--ephemeral' in a and 'shell_tool' in a and 'model_reasoning_effort=medium' in a
def out(**o): print(json.dumps(o), flush=True)
def say(t): out(type='item.completed', item={'type': 'agent_message', 'text': t})
text = sys.stdin.read()
if model == 'empty': out(type='turn.failed', error={'message': "You've hit your usage limit."})
else: say('살펴보겠습니다'); say(text)
'''


def test_codex():
    with tempfile.TemporaryDirectory() as tmp:
        fake = os.path.join(tmp, 'fake.py')
        with open(fake, 'w', encoding='utf-8') as f:
            f.write(FAKE_CODEX)
        ai_cli._command = lambda provider: [sys.executable, '-X', 'utf8', fake]
        ai_cli.WORK_ROOT = os.path.join(tmp, 'work')

        assert ai_cli.ask('codex', '한글 글', 'ok', 'medium') == '한글 글', "보낸 글이나 마지막 답이 다르다"
        for model, word in (('empty', '한도'), ('old', '업데이트')):
            try:
                ai_cli.ask('codex', '글', model, 'medium')
                raise AssertionError(f"{model}: 멈추지 않았다")
            except ai_cli.AiStopError as e:
                assert word in str(e)
        assert os.listdir(ai_cli.WORK_ROOT) == [], "보낸 글이 담긴 임시 폴더가 남았다"

        for text, ok in (('Logged in using ChatGPT', True), ('Logged in using an API key - sk-***', False)):
            with open(fake + '.login', 'w') as f:
                f.write(text)
            assert ai_cli.is_logged_in('codex') is ok, "API 키 로그인은 쓰면 안 된다"


def test_antigravity_models():
    lines = ['gemini-4-carbon-medium\tGemini Carbon (Medium)', 'gemini-helium-medium\tGemini Helium (Medium)', 'gemini-helium-low\tGemini Helium (Low)',
             'gemini-pro-orchestrator-neon\tOrchestrator (Neon)', 'claude-opus-5-5-low\tClaude Opus 5.5 (Low)',
             'claude-sonnet-5-5-xhigh\tClaude Sonnet 5.5 (XHigh)', '안내 글']
    assert ai_cli._antigravity_models('\n'.join(lines)) == [
        ['gemini-helium', 'Gemini Helium', ['medium', 'low']]]


def test_gpt_models():
    items = [{'slug': s, 'display_name': s, 'visibility': v} for s, v in (
        ('gpt-6.3-astra', 'list'), ('gpt-6.2-sol', 'list'), ('gpt-7-luna', 'hide'), ('gpt-6.1-sol', 'list'), ('gpt-6-luna', 'list'))]
    assert [m[0] for m in ai_cli._newest(ai_cli._gpt_models(items))] == ['gpt-6.2-sol', 'gpt-6-luna'], "높은 모델·숨긴 모델·옛 판이 남았다"


def test_newest():
    ids = ['gemini-9-new', 'gemini-4-hydrogen', 'gemini-10-helium', 'gemini-helium', 'gemini-5-helium', 'gemini-4-neon', 'gemini-4.1-neon']
    assert [m[0] for m in ai_cli._newest([[i] for i in ids])] == ['gemini-4.1-neon', 'gemini-10-helium', 'gemini-4-hydrogen', 'gemini-9-new'], "새 판만, 똑똑한 순서로 남아야 한다"


def test_antigravity():
    with tempfile.TemporaryDirectory() as tmp:
        fake = os.path.join(tmp, 'fake.py')
        with open(fake, 'w', encoding='utf-8') as f:
            f.write(FAKE)
        ai_cli._command = lambda provider: [sys.executable, fake]
        ai_cli.WORK_ROOT = os.path.join(tmp, 'work')

        assert ai_cli.ask('antigravity', '글', 'ok', 'medium') == '{"a": 1}'
        assert os.listdir(ai_cli.WORK_ROOT) == [], "보낸 글이 담긴 임시 폴더가 남았다"

        try:
            ai_cli.ask('antigravity', '글', 'empty', 'medium')
            raise AssertionError("한도 소진인데 멈추지 않았다")
        except ai_cli.AiStopError as e:
            assert '한도' in str(e)
        assert os.listdir(ai_cli.WORK_ROOT) == []


def test_install():
    with tempfile.TemporaryDirectory() as tmp:
        exe = os.path.join(tmp, 'no-such-ai.exe')

        class Site(BaseHTTPRequestHandler):      # /ok 는 파일을 만들어 주는 설치 명령, 나머지는 없는 주소
            def do_GET(self):
                self.send_response(200 if self.path == '/ok' else 404)
                self.end_headers()
                self.wfile.write(f"Copy-Item $env:SystemRoot\\System32\\whoami.exe '{exe}'".encode())

            def log_message(self, *args):
                pass

        site = HTTPServer(('127.0.0.1', 0), Site)
        threading.Thread(target=site.serve_forever, daemon=True).start()
        ai_cli.NEW_CONSOLE = ai_cli.NO_WINDOW
        for path, ok in (('/fail', False), ('/ok', True)):
            ai_cli.TOOLS['claude'].update(exe='no-such-ai', paths=[exe], install=f'http://127.0.0.1:{site.server_port}{path}')
            ai_cli.open_install('claude')
            first = ai_cli.get_status('claude')
            assert first['installing'] and not first['installed'], "설치 중인 것을 몰랐다"
            ai_cli._installs['claude'].wait(30)
            done = ai_cli.get_status('claude')
            assert not done['installing'] and done['installed'] is ok and not done['logged_in'], f"{path}: 설치 결과를 잘못 알았다"
        site.shutdown()


FAKE_CLAUDE = r'''
import json, sys
a = sys.argv[1:]
if a == ['auth', 'status']: sys.exit(1)
text = json.loads(sys.stdin.read())['message']['content'][0]['text']
assert a[a.index('--tools') + 1] == '' and '--no-session-persistence' in a
bad = a[a.index('--model') + 1] == 'bad'
print(json.dumps({'type': 'result', 'is_error': bad, 'result': 'Not logged in' if bad else '1. ' + text}))
'''


def test_app():
    client = app.app.test_client()
    with tempfile.TemporaryDirectory() as tmp:
        fake = os.path.join(tmp, 'fake.py')
        with open(fake, 'w', encoding='utf-8') as f:
            f.write(FAKE_CLAUDE)
        ai_cli._command = lambda provider: [sys.executable, '-X', 'utf8', fake]
        ai_cli.WORK_ROOT = os.path.join(tmp, 'work')
        ask = lambda **k: client.post('/api/ai/claude/ask', json={'prompt': '가나다', 'model': 'sonnet', 'effort': 'medium', **k})
        assert ask().json == {'success': True, 'result': '1. 가나다'}
        assert '로그인' in ask(model='bad').json['error'], "로그인이 풀린 것을 알려 주지 않았다"
        assert ask(model='--help').status_code == 400 and ask(effort='x').status_code == 400, "이상한 값이 명령줄에 들어갔다"

    saved = {'sangdolite_api_key': '</script><b>', 'ai_source': 'claude'}
    assert client.post('/api/settings', json=saved).json['success'] and app.load_settings() == saved
    assert client.post('/api/settings', json={'other': 'x'}).status_code == 400
    page = client.get('/').text
    assert 'window.DESKTOP_SETTINGS' in page and '</script><b>' not in page, "설정 값이 화면 코드로 새어 나갔다"
    assert page.index('<body') < page.index('id="titlebar"') < page.index('id="sidebar"'), "제목 줄이 안 붙었다"

    real, ai_cli.open_install = ai_cli.open_install, lambda provider: sys.exit("스토어판에서 설치 명령을 실행했다")
    store, app.updater.is_store = app.updater.is_store, lambda: True
    assert client.post('/api/ai/claude/install').json == {'by_hand': True} and client.get('/api/check_update').json['status'] == 'store'
    ai_cli.open_install, app.updater.is_store = real, store
    assert not app.updater.is_store()

    outside = re.compile(r'(?:src|href)="https?://[^"]+\.(?:js|css)|cdn\.|unpkg')   # 화면 부품은 모두 프로그램 안에 있어야 한다
    for path in ('/', '/privacy.html', '/css/font.css', '/js/app.js', '/js/record-check-ui.js'):
        assert client.get(path).status_code == 200 and not outside.search(client.get(path).text), f"{path}: 인터넷에서 부품을 불러온다"
    for path in re.findall(r'(?:src|href)="((?:vendor|css|js|assets)/[^"?]+)', page) + re.findall(r"'(vendor/[^']+)'", client.get('/js/record-check-ui.js').text):
        assert client.get('/' + path).status_code == 200, f"{path}: 파일이 없다"

    assert client.get('/js/app.js').mimetype == client.get('/js/record-spell-worker.mjs').mimetype == 'text/javascript'
    assert client.get('/vendor/hunspell-wasm/wasm/hunspell.wasm').mimetype == 'application/wasm'
    for path in ('/AGENTS.md', '/desktop/app.py', '/js/../AGENTS.md', '/js/..%5CAGENTS.md', '/.git/config'):
        assert client.get(path).status_code == 404, f"{path}: 화면이 아닌 파일이 보인다"
    assert client.get('/', headers={'Host': 'evil.example'}).status_code == 403
    assert client.post('/api/settings', json={}, headers={'Origin': 'https://evil.example'}).status_code == 403


def test_update():
    """진짜 GitHub 대신 이 컴퓨터에 잠깐 띄운 가짜 사이트로 새 버전 확인과 내려받기를 살펴본다."""
    updater, ran = app.updater, []
    fake = app.Flask('fake')
    fake.add_url_rule('/r/releases/latest', 'latest', lambda: ('', 302, {'Location': f"/r/{latest}"}))
    fake.add_url_rule('/r/<path:p>', 'page', lambda p: {'v1.2.0/notes': '## v1.2.0\n\n- 새 기능\n\n## v1.1.0\n\n- 옛 기능', 'releases/download/v1.2.0/SangdoLiteSetup.exe': 'setup'}.get(p, 'ok'))
    site = app.make_server('127.0.0.1', 0, fake, threaded=True)
    threading.Thread(target=site.serve_forever, daemon=True).start()
    updater.REPO = f'http://127.0.0.1:{site.server_port}/r'
    updater.NOTES = updater.REPO + '/{tag}/notes'
    assert updater.check_update('1.0.0')['status'] == 'development'
    sys.frozen = True
    popen, updater.subprocess.Popen = updater.subprocess.Popen, lambda args, **k: ran.append(args)
    try:
        latest = 'releases/tag/v1.2.0'
        assert updater.check_update('1.1.9') == {'available': True, 'version': 'v1.2.0', 'current': 'v1.1.9', 'notes': ['새 기능']}
        assert updater.check_update('1.2.0')['status'] == updater.check_update('1.10.0')['status'] == 'latest', "더 새 버전을 옛 버전으로 돌리려 했다"
        latest = 'releases'
        assert updater.check_update('1.0.0')['status'] == 'latest', "릴리스가 없을 때를 오류로 봤다"
        latest = 'releases/tag/evil'
        assert updater.check_update('1.0.0')['status'] == 'error'
        updater.install_update('v1.2.0')
        with open(ran[0][0], encoding='utf-8') as f:
            assert f.read() == 'setup' and '/VERYSILENT' in ran[0]
        app.shutil.rmtree(os.path.dirname(ran[0][0]))
        for bad in ('v1.2.0/../x', '', None):
            assert not app.app.test_client().post('/api/install_update', json={'version': bad}).json['success']
        assert len(ran) == 1
    finally:
        updater.subprocess.Popen = popen
        del sys.frozen
        site.shutdown()


if __name__ == "__main__":
    test_antigravity_models()
    test_gpt_models()
    test_newest()
    test_antigravity()
    test_codex()
    test_install()
    test_app()
    test_update()
    print("OK: Windows 프로그램 정상")
