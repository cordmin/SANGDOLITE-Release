<p align="center">
  <img src="docs/readme/thumbnail.png" alt="중학교 생활기록부 도우미 LITE" width="640">
</p>

<p align="center">
  활동 이름이나 짧은 메모만 넣으면<br>
  <b>생활기록부 문장 후보를 여러 개 만들어 주는</b> 선생님용 도구예요.
</p>

<p align="center">
  <a href="https://cordmin.github.io/SANGDOLITE-Release/"><img src="https://img.shields.io/badge/%EB%B0%94%EB%A1%9C_%EC%8B%9C%EC%9E%91%ED%95%98%EA%B8%B0-2563eb?style=for-the-badge" alt="바로 시작하기"></a>
</p>

<p align="center">
  👉 <b><a href="https://cordmin.github.io/SANGDOLITE-Release/">https://cordmin.github.io/SANGDOLITE-Release/</a></b><br>
  <sub>설치 없이 크롬·엣지에서 바로 열려요</sub>
</p>

---

## 할 수 있는 일

| ✍️ 문장 만들기 | ✅ 생활기록부 보조 점검 |
|---|---|
| 활동 이름이나 관찰 메모를 넣으면 문장 후보가 1~50개 나와요. 마음에 드는 문장을 복사하거나 엑셀로 받아요. | 나이스에서 받은 생기부 엑셀·PDF를 넣으면 기재 요령, 맞춤법, 똑같은 문장, 글자 수 넘침을 한 번에 찾아 줘요. |
| <img src="docs/readme/screen-generate.jpg" alt="문장 만들기 화면"> | <img src="docs/readme/screen-check.jpg" alt="보조 점검 화면"> |

**쓸 수 있는 영역** · 자율활동 · 진로활동 · 동아리활동 · 과목별 세부 특기사항 · 행동특성 및 종합의견

<sub>화면 속 학생 이름과 기록은 모두 지어낸 예시예요.</sub>

## 처음 쓰는 법

1. 위 주소로 들어가요.
2. 왼쪽 아래 <b>[API키 설정]</b>에 내 Gemini API 키를 넣고 저장해요. 키는 [Google AI Studio](https://aistudio.google.com/apikey)에서 만들어요. *(처음 한 번만)*
3. 왼쪽 메뉴에서 영역을 고르고, 활동이나 관찰 내용을 짧게 넣어요.
4. <b>[✨ 문장 생성하기]</b>를 누르고, 마음에 드는 문장을 <b>[복사]</b>하거나 <b>[결과 내려받기]</b>로 엑셀에 받아요.

> 보조 점검은 왼쪽 메뉴 <b>[생활기록부 보조 점검]</b>에 파일을 끌어다 놓으면 끝이에요. API 키가 없어도 돼요.

## 꼭 알아 두세요

- 🔒 **학생 이름·학번 같은 개인정보는 넣지 마세요.** 넣은 내용은 내 API 키로 Google Gemini에 바로 보내져요.
- 📝 **만든 문장은 초안이에요.** 사실과 맞는지 읽고 다듬어서 기록해 주세요. 글자 수도 고른 값과 조금 다를 수 있어요.
- 🔄 **새로고침하면 입력과 결과가 사라져요.** 필요한 문장은 미리 복사하거나 내려받아 두세요.
- 🔑 **API 키는 이 브라우저에만 저장돼요.** 공용 컴퓨터라면 다 쓴 뒤 설정 창의 휴지통을 눌러 지워 주세요.
- 📂 보조 점검에 넣은 파일은 내 브라우저 안에서만 읽고, 어디로도 보내지 않아요.

API 사용 요금과 데이터 조건은 키를 만든 내 Google 계정을 따라요. 더 자세한 내용은 사이트 왼쪽 아래 <b>[개인정보 처리방침]</b>에 있어요.

<details>
<summary><b>🛠 고치거나 직접 올리려는 분께</b></summary>

<br>

- **어떤 앱인가요?** 서버 없이 도는 정적 웹 앱이에요. 각자의 API 키로 브라우저에서 바로 Gemini를 불러요.
- **내 컴퓨터에서 열기** · 이 폴더에서 아래를 실행하고 http://127.0.0.1:8010/ 을 열어요. 맞춤법 사전 때문에 `index.html` 을 더블클릭해서는 안 열려요.

  ```
  python -m http.server 8010 --bind 127.0.0.1
  ```

- **작성 지침** · `js/guide-default.js` 한 곳에만 있어요 (지금 **v2.1.9**). 다른 코드에 숨은 규칙은 없어요. 바뀐 내용은 [VERSION_HISTORY.md](VERSION_HISTORY.md), 확정본은 `docs/guide-versions/`.
- **보조 점검 규칙** · `js/record-check.js` · 맞춤법 사전 출처는 [HUNSPELL.md](HUNSPELL.md)
- **올릴 때** · `index.html`, `css`, `js`, `assets`, `vendor` 를 함께 올려요. 사전과 라이선스 파일도 빼면 안 돼요.
- 개인 API 키나 진짜 학생 자료는 저장소에 올리지 마세요.

</details>

<p align="center"><sub>사용한 오픈소스와 라이선스는 사이트 왼쪽 아래 <b>[LICENSES]</b>에서 볼 수 있어요.</sub></p>
