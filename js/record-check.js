// ─────────────────────────────────────────────────────────────
// 생활기록부 보조 점검 (규칙·계산)
// 나이스에서 내려받은 엑셀을 읽어 「2026학년도 학교생활기록부 기재요령(중학교)」에 맞는지 살펴봄.
// 모든 계산은 브라우저 안에서만 하고, 어디로도 보내지 않음.
// 글자 수(바이트)는 app.js의 getByteLength를 그대로 씀 (한글 3, 영문·숫자·띄어쓰기 1, 엔터 1바이트).
// ─────────────────────────────────────────────────────────────

const RC_SETUK = '과목별 세부능력 및 특기사항';
const RC_PERSONAL = '개인별 세부능력 및 특기사항';
const RC_JAYUL = '자율·자치활동';
const RC_CLUB = '동아리활동';
const RC_CAREER = '진로활동';
const RC_FREE = '자유학기활동';
const RC_HAENG = '행동특성 및 종합의견';

// 영역별 최대 글자 수(바이트) — 2026 기재요령(중학교) '영역별 입력 가능 최대 글자수' 표 (학년 단위)
const RC_DEFAULT_SETTINGS = {
    limits: { [RC_SETUK]: 1500, [RC_PERSONAL]: 1500, [RC_JAYUL]: 1500, [RC_CLUB]: 1500, [RC_CAREER]: 1500, [RC_FREE]: 3000, [RC_HAENG]: 900, '기타': 1500 },
    off: []            // 끈 점검 항목 (RC_TYPES 열쇠)
};

// 점검 종류 (화면 탭 순서)
const RC_TYPES = {
    forbid: '기재 요령',
    length: '최대 글자수',
    spell: '맞춤법',
    loan: '외래어',   // 사전이 모르는 말 중 국립국어원 외래어 목록에 있는 말 (밑줄만, 고칠 점 문구 없음)
    ending: '종결 어미',
    similar: '똑같은 문장',
    empty: '미입력 항목'
};

// ───────── 점검 지침 ─────────
// 아래가 정해 둔 점검 지침. 화면에서는 고칠 수 없고, 바꾸려면 여기를 고침.
// words·wrong: 찾을 낱말을 쉼표로 이어 씀. 낱말 속 띄어쓰기는 '띄어 써도 붙여 써도 찾음'.
// find: 낱말로 나타낼 수 없는 '자동 규칙'(정규식). findNote 는 쉬운 설명
// level: 'no' = 기재 불가, 'check' = 확인 필요. allowIn: 이 영역에서는 넘어감, skip: 찾은 말이 이 낱말이면 넘어감

// 기재 점검 내용 (2026 기재요령 '학교생활기록부 작성 시 유의사항'·영역별 기재요령)
const RC_DEFAULT_FORBID = [
    { level: "no", label: "대회", words: "대회, 경진, 경시, 올림피아드, 공모전", why: "'대회'라는 말과 대회 참가·준비 사실은 수상경력 말고는 쓸 수 없습니다. 행사로 이름만 바꿔 써도 안 됩니다." },
    { level: "no", label: "수상 사실", words: "입상, 표창, 감사장, 공로상, 최우수상, 우수상, 장려상, 금상, 은상", find: "수상(?!자|스키|하)", findNote: "'수상'이라는 말도 찾습니다. 단, '수상자', '수상스키', '수상하다'는 뺍니다.", why: "상을 받은 사실은 수상경력에만 씁니다." },
    { level: "no", label: "교외상", words: "대통령 상, 국무총리 상, 장관 상, 교육감 상, 도지사 상, 시장 상, 군수 상, 구청장 상, 국회의원 상, 이사장 상, 회장 상", why: "교외 기관·단체에서 받은 상은 쓸 수 없습니다." },
    { level: "no", label: "공인어학시험", words: "토익, 토플, 텝스, 오픽, TOEIC, TOEFL, TEPS, IELTS, OPIc, HSK, JLPT, JPT, DELF, DALF, TestDaF, TORFL, DELE, 상공회의소 한자, 한자 능력 검정, 실용 한자, 한자 급수, 상무 한검, 한자 자격 검정", find: "\\bZD\\b|\\bDSH\\b|\\bDSD\\b", findNote: "독일어 시험 ZD·DSH·DSD도 찾습니다. 다른 영어 낱말 속에 섞인 글자는 뺍니다.", why: "공인어학시험 참여 사실과 성적은 쓸 수 없습니다." },
    { level: "no", label: "인증시험", words: "인증 시험, 검정 시험, 급수 시험, 급수 취득", find: "\\d\\s*급\\s*(?:취득|합격)", findNote: "'3급 취득', '2급 합격'처럼 숫자 + 급 + 취득·합격도 찾습니다.", why: "교내외 인증시험 참여 사실이나 성적은 쓸 수 없습니다." },
    { level: "no", label: "자격증", words: "자격증, 컴퓨터 활용 능력, 한국사 능력 검정, 워드 프로세서", find: "[가-힣]+기능사|\\bITQ\\b|\\bGTQ\\b|\\bMOS\\b", findNote: "'제빵기능사', '조리기능사'처럼 '기능사'로 끝나는 모든 자격증과 ITQ·GTQ·MOS도 찾습니다.", why: "자격증 이름과 취득 사실은 쓸 수 없습니다." },
    { level: "no", label: "해외 활동", words: "어학 연수, 해외 연수, 해외 봉사, 해외 탐방, 해외 캠프, 해외 활동", why: "어학연수·봉사 같은 해외 활동은 쓸 수 없습니다." },
    { level: "no", label: "사교육", words: "과외, 인터넷 강의, 인강", find: "(?<!대)학원", findNote: "'학원'도 찾습니다. 단, '대학원'은 뺍니다.", why: "사교육과 관련된 내용은 쓸 수 없습니다." },
    { level: "no", label: "특허·지식재산권", words: "특허, 실용신안, 지식 재산권, 상표 출원, 상표 등록, 디자인 출원, 디자인 등록", why: "특허·실용신안·상표·디자인 출원이나 등록 사실은 쓸 수 없습니다." },
    { level: "no", label: "도서 출간", words: "저서, 책 출간, 책을 출간, 책 출판, 책을 출판, 도서 출간, 도서 출판, 시집 발간, 소설 출간, 출간함, 출간했, 출간하여", why: "책을 펴낸 사실은 쓸 수 없습니다." },
    { level: "no", label: "논문·학회 발표", words: "학회지, 학회 발표, 학회에서 발표, 학술지 게재, 학술지에 게재, 논문 게재, 논문 투고, 논문 등재", why: "논문 투고·등재, 학회 발표 사실은 쓸 수 없습니다." },
    { level: "no", label: "부모·친인척 지위", words: "", find: "(?:아버지|어머니|부모님?|아빠|엄마|부친|모친|친척|삼촌|외삼촌|이모|고모|큰아버지|작은아버지|할아버지|할머니)[가-힣\\s]{0,10}?(?:의사|변호사|판사|검사|교수|대표|사장|회장|임원|국회의원|CEO|공무원|교사|회사|기업|병원|직장|근무|운영|직업|직위)", findNote: "아버지·어머니·부모님·삼촌 같은 가족 낱말 뒤 10글자 안에 의사·변호사·교수·대표·공무원·회사·병원·근무·직업 같은 말이 오면 찾습니다.", why: "부모·친인척의 직업·직장·직위를 짐작할 수 있는 내용은 쓸 수 없습니다." },
    { level: "no", label: "장학생·장학금", words: "장학금, 장학생", why: "장학생·장학금 관련 내용은 쓸 수 없습니다." },
    { level: "no", label: "대학 이름", words: "", find: "[가-힣]{2,}대학교|[가-힣]{2,}대(?:학)?\\s*(?:교수|병원|부설)", findNote: "'서울대학교'처럼 '대학교'로 끝나는 모든 대학 이름과, '○○대 교수', '○○대 병원', '○○대 부설'을 찾습니다. '○○대학교'처럼 이름을 가린 건 뺍니다.", why: "구체적인 대학 이름은 쓸 수 없습니다." },
    { level: "no", label: "K-MOOC·KOCW", words: "K-MOOC, KMOOC, MOOC, KOCW, 무크", why: "K-MOOC·MOOC·KOCW 관련 내용은 쓸 수 없습니다." },
    { level: "no", label: "방과후학교", words: "방과 후 학교, 방과 후 수업, 방과 후 교실, 방과 후 활동, 방과 후 프로그램", why: "방과후학교 활동은 쓸 수 없습니다." },
    { level: "no", label: "소논문·연구보고서", words: "소논문, 연구 보고서, R&E", why: "소논문·연구보고서의 제목·주제·참여 인원 같은 실적은 쓸 수 없습니다. 세특에는 작성 관련 사항도 쓸 수 없습니다." },
    { level: "check", label: "기관·단체·상호명", words: "", find: "[가-힣A-Za-z]{2,}(?:재단|협회|연구원|연구소|박물관|미술관|과학관|기념관|센터|주식회사|생태원|수목원|식물원|천문대)|㈜", findNote: "'○○재단', '○○협회', '○○연구소', '○○박물관', '○○과학관', '○○센터', '○○생태원', '○○수목원'처럼 끝나는 모든 기관 이름과 '㈜'를 찾습니다.", why: "구체적인 기관·단체·상호 이름은 쓸 수 없습니다. 교육부·교육청 같은 교육관련기관은 써도 됩니다." },
    { level: "check", label: "강사 이름", words: "", find: "(?<![가-힣])[가-힣]{2,4}\\s*(?:강사|작가|박사|교수)(?:님)?(?:의|을|를|와|과|에게|이|가)?\\s*(?:강연|특강|강의|초청)", findNote: "'홍길동 강사의 특강', '김○○ 작가 초청 강연'처럼 이름(2~4글자) + 강사·작가·박사·교수 + 강연·특강·강의·초청을 찾습니다.", why: "강의를 한 강사의 이름은 쓸 수 없습니다." },
    { level: "no", label: "영재교육기관 이름", words: "", find: "[가-힣]{2,}(?:교육청|교육지원청|대학교|대학|중학교|초등학교|고등학교)\\s*(?:부설\\s*)?[가-힣]{0,4}영재\\s*(?:교육원|학급|학교)", findNote: "'천안교육지원청 영재교육원', '○○대학교 부설 과학영재교육원'처럼 기관 이름이 붙은 영재교육원·영재학급을 찾습니다.", why: "영재교육 이수내용에도 기관 이름은 쓰지 않습니다. '영재교육원', '영재학급'처럼만 쓰세요." },
    { level: "no", label: "영재교육(세특 제외)", words: "영재 교육원, 영재 학급, 영재 학교, 영재 교육", why: "영재교육 내용은 과목별 세특의 '영재교육 기록사항'에만 쓸 수 있습니다.", allowIn: [RC_SETUK, RC_PERSONAL] },
    { level: "check", label: "성적·등급·석차", words: "모의고사, 모의평가, 내신 등급, 석차, 백분위", find: "[1-9]\\s*등급|전교\\s*\\d+\\s*등", findNote: "'1등급'~'9등급', '전교 3등'처럼 숫자가 들어간 등급·등수도 찾습니다.", why: "시험 성적·등급·석차는 특기사항에 쓰지 않습니다. (학생건강체력평가 1등급은 체육 세특에 쓸 수 있습니다.)" },
    { level: "check", label: "영어 낱말", words: "", find: "\\b[A-Za-z][A-Za-z]+\\b", findNote: "영어로 된 모든 낱말을 찾습니다. 단, CEO·PD·UCC·IT·POP·CF·TV·PAPS·SNS·PPT·AI는 뺍니다.", why: "문자는 한글로 씁니다. 외국인 이름, 책 이름 같은 고유명사나 CEO·SNS·AI 같은 일반화된 말은 써도 됩니다.", skip: "CEO|PD|UCC|IT|POP|CF|TV|PAPS|SNS|PPT|AI" }
];

// 맞춤법 점검 내용 (자주 틀리는 말 → 바른 말)
// 사전이 놓치는 띄어쓰기·문맥 표현과 짧은 어절만 보완 규칙으로 유지함.
const RC_DEFAULT_SPELL = [
    {
        "wrong": "몇 일",
        "right": "며칠"
    },
    {
        "wrong": "됬",
        "right": "됐"
    },
    {
        "wrong": "구지",
        "right": "굳이"
    },
    {
        "wrong": "문안하",
        "right": "무난하"
    },
    {
        "wrong": "할께",
        "right": "할게"
    },
    {
        "wrong": "않 하",
        "right": "안 하"
    },
    {
        "wrong": "않 되",
        "right": "안 되"
    },
    {
        "wrong": "바램",
        "right": "바람"
    }
];

// 예전 저장 지침에 남은 동일한 기본 예시만 정리함. 수정한 교정안과 새 규칙은 유지함.
const RC_RETIRED_SPELL = [{"wrong":"금새","right":"금세"},{"wrong":"역활","right":"역할"},{"wrong":"희안","right":"희한"},{"wrong":"오랫만","right":"오랜만"},{"wrong":"일일히","right":"일일이"},{"wrong":"깨끗히","right":"깨끗이"},{"wrong":"곰곰히","right":"곰곰이"},{"wrong":"틈틈히","right":"틈틈이"},{"wrong":"꼼꼼이","right":"꼼꼼히"},{"wrong":"솔직이","right":"솔직히"},{"wrong":"일찌기","right":"일찍이"},{"wrong":"더우기","right":"더욱이"},{"wrong":"갯수","right":"개수"},{"wrong":"촛점","right":"초점"},{"wrong":"댓가","right":"대가"},{"wrong":"어의없","right":"어이없"},{"wrong":"내노라","right":"내로라"},{"wrong":"설겆이","right":"설거지"},{"wrong":"뵈요","right":"봬요"},{"wrong":"왠만","right":"웬만"},{"wrong":"웬지","right":"왠지"},{"wrong":"어떻해","right":"어떡해"},{"wrong":"할려고","right":"하려고"},{"wrong":"넓따","right":"널따"},{"wrong":"짧다랗","right":"짤따랗"},{"wrong":"가르켜","right":"가르쳐"}];

// 늘 살펴보는 표기 규칙 (점검 지침과 상관없이 고정)
const RC_SPELL_FIXED = [
    [/([을할볼될갈올알줄낼칠쓸])수\s?있/g, '$1 수 있'],
    [/ {2,}/g, '띄어쓰기 한 번'], [/ +([.,])/g, '$1'],
    // 기재요령: 서술형 항목에 특수문자·문단 구분 기호(번호)는 쓰지 않음
    [/^[ \t]*(?:\d{1,2}[.)](?!\d)|[①-⑳]|[-•▪](?=\s))[ \t]*/gm, '번호·기호'], // ★ 같은 특수문자는 아래 규칙에서 한 번만 잡음
    [/[★☆♥♡◆◇■□▶▷◀◁※♣♠◎]/g, '특수문자']
];
// 흔히 쓰는 영어 약어: 점검 지침과 상관없이 기재 점검에서 넘어감
const RC_EN_OK = /^(?:UFO|DIY)$/;
// 바로 고쳐 줄 수 없는 것(설명만 보여 줌)
const RC_SPELL_NOTE = {
    '띄어쓰기 한 번': '띄어쓰기가 두 번 이상 들어갔습니다.',
    '번호·기호': '문단 앞 번호나 기호는 쓰지 않습니다.',
    '특수문자': '서술형 항목에는 특수문자를 쓰지 않습니다.'
};

// 영역별 입력 가능 최대 글자수 (2026 기재요령 중학교 162쪽 중 보조 점검이 실제로 살펴보는 영역만). key 영역의 글자 수로 점검함
const RC_DEFAULT_LIMITS = [
    { group: '창의적 체험활동상황', item: '자율·자치활동 특기사항', max: '500', key: RC_JAYUL },
    { group: '창의적 체험활동상황', item: '동아리활동 특기사항', max: '500', key: RC_CLUB },
    { group: '창의적 체험활동상황', item: '진로활동 특기사항', max: '500', key: RC_CAREER },
    { group: '자유학기활동상황', item: '진로탐색활동 특기사항', max: '1000', key: RC_FREE },
    { group: '자유학기활동상황', item: '주제선택활동 특기사항', max: '1000', key: RC_FREE },
    { group: '자유학기활동상황', item: '예술·체육활동 특기사항', max: '1000', key: RC_FREE },
    { group: '자유학기활동상황', item: '동아리활동 특기사항', max: '1000', key: RC_FREE },
    { group: '교과학습발달상황', item: '과목별 세부능력 및 특기사항', max: '500', key: RC_SETUK },
    { group: '교과학습발달상황', item: '개인별 세부능력 및 특기사항', max: '500', key: RC_PERSONAL },
    { group: '행동특성 및 종합의견', item: '행동특성 및 종합의견', max: '300', key: RC_HAENG }
];

const RC_DEFAULT_GUIDE = { forbid: RC_DEFAULT_FORBID, spell: RC_DEFAULT_SPELL, limits: RC_DEFAULT_LIMITS };
let RC_GUIDE = RC_DEFAULT_GUIDE;   // 지금 쓰는 지침
let RC_FORBID_RULES = [];          // 지침을 정규식으로 바꾼 것
let RC_SPELL_RULES = [];

// 쉼표 낱말 목록 + 자동 규칙 → 찾기 규칙 하나로 (낱말 속 기호는 글자 그대로, 띄어쓰기는 '띄어 써도 붙여 써도')
function rcPattern(words, find) {
    const list = String(words || '').split(',').map(w => w.trim()).filter(Boolean)
        .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*'));
    return [find, ...list].filter(Boolean).join('|');
}

// 지침(자료)을 점검에 쓰는 모양으로 바꿈. 잘못된 찾을 말은 건너뜀
function rcLimitNumber(value) {
    const text = String(value ?? '').trim();
    // 예전 저장값(500자, 1,000자, 과목별 500자)을 숫자로 이관함.
    const match = text.match(/^(?:과목별\s*)?([0-9]+(?:,[0-9]{3})*)\s*자?$/);
    const n = match ? Number(match[1].replace(/,/g, '')) : NaN;
    return Number.isSafeInteger(n) && n > 0 ? String(n) : '';
}

function rcApplyGuide(guide) {
    const original = guide && Array.isArray(guide.forbid) ? guide : RC_DEFAULT_GUIDE;
    const savedLimits = original.limits || [];
    const fixedLimits = RC_DEFAULT_LIMITS.map(base => {
        const sameArea = savedLimits.filter(row => row.key === base.key);
        const saved = sameArea.find(row => row.item === base.item) || (sameArea.length === 1 ? sameArea[0] : null);
        return { ...base, max: rcLimitNumber(saved?.max) || base.max };
    });
    const g = { ...original, limits: fixedLimits, spell: (original.spell || []).filter(row => row.find || !RC_RETIRED_SPELL.some(old => old.wrong === row.wrong && old.right === row.right)) };
    const re = (s, flags) => { try { return s ? new RegExp(s, flags) : null; } catch (e) { return null; } };
    RC_GUIDE = g;
    RC_FORBID_RULES = g.forbid.map(r => ({ ...r, re: re(rcPattern(r.words, r.find), 'gi'), skip: r.skip ? re('^(?:' + r.skip + ')$', 'i') : null })).filter(r => r.re);
    RC_SPELL_RULES = (g.spell || []).map(r => [re(rcPattern(r.wrong, r.find), 'g'), r.right]).filter(([r]) => r).concat(RC_SPELL_FIXED);
    // 한글 글자 수 × 3바이트. 자유학기는 세부 활동별 기준도 각각 적용함.
    const limits = { ...RC_BASE_LIMITS }, got = {};
    for (const row of g.limits || []) {
        const n = parseInt(String(row.max || '').replace(/[^0-9]/g, ''), 10);
        if (row.key && n) {
            got[row.key] = limits[row.key] = Math.max(got[row.key] || 0, n * 3);
            if (row.key === RC_FREE) limits[row.key + '|' + row.item.replace(/\s*특기사항.*$/, '')] = n * 3;
        }
    }
    RC_DEFAULT_SETTINGS.limits = limits;
}
const RC_BASE_LIMITS = { ...RC_DEFAULT_SETTINGS.limits };
rcApplyGuide(RC_DEFAULT_GUIDE);

function rcEscape(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ───────── 엑셀 읽기 ─────────
// 나이스 엑셀은 위쪽에 제목 줄이 몇 줄 있고, 그 아래 '성명' 같은 머리글 줄이 있음.
// 긴 글은 여러 줄로 나뉘어 있기도 해서, 이름 없이 글만 있는 줄은 바로 위 학생 글에 이어 붙임.
const RC_HEAD = {
    grade: /^학년$/, cls: /^반$/, clsnum: /^반\/번호$/, term: /^학기$/, num: /^번호?$/, name: /^(?:성명|이름)$/,
    subject: /^과목(?:명)?$/, part: /^(?:영역|활동명|구분)$/,
    text: /^(?:(?:과목별|개인별)?세부능력(?:및)?특기사항|(?:행동특성및)?종합의견|특기사항)$/
};

function rcGuessArea(...hints) {
    const s = hints.filter(Boolean).join(' ');
    if (/행동|행특|종합\s*의견/.test(s)) return RC_HAENG;
    if (/자유\s*학기|진로\s*탐색|주제\s*선택|예술\s*[·･]?\s*체육/.test(s)) return RC_FREE;
    if (/개인별/.test(s)) return RC_PERSONAL;
    if (/자율|자치/.test(s)) return RC_JAYUL;
    if (/동아리|스포츠/.test(s)) return RC_CLUB;
    if (/진로/.test(s)) return RC_CAREER;
    if (/세특|세부|교과|과목/.test(s)) return RC_SETUK;
    return null;
}

function rcParseRows(rows, sheetName = '', fileName = '') {
    const cell = (r, c) => (c == null || !r ? '' : String(r[c] ?? '').trim());
    const headOf = r => {
        const found = {};
        (r || []).forEach((v, c) => {
            const t = rcNorm(String(v ?? ''));
            for (const [k, re] of Object.entries(RC_HEAD)) if (found[k] == null && re.test(t)) found[k] = c;
        });
        return found;
    };
    const hasStudentColumns = f => f.name != null && (f.num != null || f.clsnum != null);
    let headRow = -1, col = {};
    for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const found = headOf(rows[i]);
        if (hasStudentColumns(found)) { headRow = i; col = found; break; }
    }
    // 중간에 칸 배치가 다른 머리글이 나오면(< 체육·예술 > 아래) 거기서부터 따로 읽음
    for (let j = headRow + 2; headRow >= 0 && j < rows.length; j++) {
        const f = headOf(rows[j]);
        if (!hasStudentColumns(f) || f.text == null || JSON.stringify(f) === JSON.stringify(col)) continue;
        const head = rcParseRows(rows.slice(0, j), sheetName, fileName), rest = rcParseRows(rows.slice(j), sheetName, fileName);
        rest.forEach(r => { r.grade ||= head[0]?.grade || ''; r.cls ||= head[0]?.cls || ''; });
        return [...head, ...rest];
    }
    // 나이스 창체·자유학기는 머리글이 두 줄 (번호·성명 | 영역·특기사항)
    const headRows = headRow >= 0 ? [rows[headRow] || []] : [];
    const next = rows[headRow + 1] || [];
    if (headRow >= 0 && !next.some(v => RC_HEAD.name.test(rcNorm(String(v ?? ''))))) {
        let more = false;
        next.forEach((v, c) => {
            const t = rcNorm(String(v ?? ''));
            for (const k of ['part', 'text']) if (t.length <= 12 && col[k] == null && RC_HEAD[k].test(t)) { col[k] = c; more = true; }
        });
        if (more) { headRows.push(next); headRow++; }
    }
    const headWords = new Set(headRows.flat().map(v => rcNorm(String(v ?? ''))).filter(Boolean));
    const data = rows.slice(headRow + 1);

    // 학생 식별 열과 나이스 기록 열의 머리글로 양식을 판단함. 성명 칸 값은 비워도 됨.
    const recordHead = headRows.map(row => cell(row, col.text)).find(value => RC_HEAD.text.test(rcNorm(value)));
    if (!recordHead || (rcNorm(recordHead) === '특기사항' && col.part == null && col.subject == null && col.grade == null)) return [];
    const sheetArea = rcGuessArea(recordHead, sheetName, fileName);
    const out = [];
    let last = null, carry = {}, fixedSubject = '';
    const RC_CLASS_CELL = /^([1-6])\s*학년\s*(\d{1,2})\s*반$/;
    for (const r of rows.slice(0, headRow)) for (const v of r || []) {   // 머리글 위 '1학년 1반'
        const m = String(v ?? '').trim().match(RC_CLASS_CELL);
        if (m) { carry.grade = m[1]; carry.cls = m[2]; }
        // 과목별 세특 양식: 머리글 위 '교과목 : 과학', '2026학년도 2학기 주간 1학년 …'
        const sm = String(v ?? '').trim().match(RC_SUBJ_LINE);
        if (sm) fixedSubject = sm[1];
        const gm = rcGradeLine(String(v ?? ''));
        if (gm) carry.grade = gm;
    }
    for (const r of data) {
        const text = /^희망\s*분야$/.test(cell(r, col.text)) ? '' : cell(r, col.text);   // 진로활동 희망분야는 특기사항이 아님
        // 나이스 엑셀은 인쇄 쪽 모양 그대로라 쪽마다 '1학년 1반', 머리글, '1 / 55 ○○중학교'가 다시 나옴
        if (!text) {
            const cm = (r || []).map(v => String(v ?? '').trim().match(RC_CLASS_CELL)).find(Boolean);
            if (cm) { carry.grade = cm[1]; carry.cls = cm[2]; continue; }
            if ((r || []).some(v => String(v ?? '').trim() === '/')) continue;
        }
        if ([col.name, col.text, col.part, col.subject].some(c => headWords.has(rcNorm(cell(r, c))))) continue;
        if (/^<.*>$/.test(rcNorm(cell(r, col.subject)))) continue;   // < 체육·예술(음악/미술) >
        // 합쳐진 칸 때문에 비어 보이는 학년·반·번호·이름·과목은 위 줄 값을 이어 씀
        const newKind = !!(cell(r, col.subject) || cell(r, col.part)); // 같은 학생의 다른 과목·영역 줄
        const cn = cell(r, col.clsnum).match(/^(\d+)\s*\/\s*(\d+)$/);   // '반/번호' 칸의 '1/3'
        const num = cn?.[2] || cell(r, col.num);
        const numberedRow = /^\d+(?:\.0+)?$/.test(num);
        const rowCls = cn?.[1] || cell(r, col.cls);
        const rowGrade = cell(r, col.grade);
        if (numberedRow && (num !== carry.num || (rowCls && rowCls !== carry.cls) || (rowGrade && rowGrade !== carry.grade))) carry.name = '';
        for (const k of ['grade', 'cls', 'term', 'num', 'name', 'subject', 'part']) { const v = cell(r, col[k]); if (v) carry[k] = v; }
        if (cn) { carry.cls = cn[1]; carry.num = cn[2]; }
        let name = cell(r, col.name);
        if (!name) {
            if (!numberedRow && (!newKind || !(carry.name || carry.num))) {
                // 동아리마다 따로 있는 엑셀 줄('(동아리)(1시간) …')은 줄을 바꿔 잇고, 쪽 넘김으로 잘린 글은 그대로 이어 붙임
                if (text && last) last.text += (new RegExp('^' + RC_AUTO_HEAD.source).test(text) ? '\n' : '') + text;
                continue;
            }
            name = carry.name || '';
        }
        if (RC_HEAD.name.test(rcNorm(name))) continue; // 중간에 다시 나오는 머리글 줄
        const rec = {
            grade: carry.grade || '', cls: carry.cls || '', num: cell(r, col.name) && col.num != null ? cell(r, col.num) : carry.num || '', name,
            subject: col.subject != null ? carry.subject || '' : fixedSubject,
            area: rcGuessArea(col.part != null ? carry.part : '') || sheetArea || (col.subject != null ? RC_SETUK : '기타'),
            text, term: carry.term || ''
        };
        if (col.part != null && carry.part && (rec.area === RC_FREE || !rcGuessArea(carry.part))) rec.subject = rec.subject || rcNorm(carry.part);
        // 쪽이 넘어가며 이름이 다시 찍힌 줄: 같은 학생·영역·과목·학기면 앞 글에 이어 붙임
        if (last && ['cls', 'num', 'name', 'area', 'subject', 'term'].every(k => last[k] === rec[k])) { last.text += text; continue; }
        out.push(last = rec);
    }
    return rcSplitSubjects(out).map(({ term, ...rec }) => rec);
}

// 학생 한 칸에 모든 과목이 든 세특 '국어(자유학기): …⏎과학(자유학기): …' → 과목마다 따로 점검
// 과목 머리는 글 맨 앞·줄 맨 앞·문장 끝 바로 뒤에 옴 (쪽이 넘어가면 줄바꿈 없이 '…함.과학(자유학기):'로 붙기도 함)
const RC_SUBJ_HEAD = /(?:^|\n|(?<=[.!?]))[ \t]*(?:\(([12])\s*학기\)\s*)?([가-힣A-Za-z][가-힣A-Za-z0-9ⅠⅡⅢ·]{0,12})(?:\s*\([^()\n]{1,12}\))?\s*[:：][ \t]*/g;
function rcSplitSubjects(recs) {
    return recs.flatMap(rec => {
        const heads = rec.area === RC_SETUK && !rec.subject ? [...rec.text.matchAll(RC_SUBJ_HEAD)] : [];
        if (!heads.length || heads[0].index !== 0) return [rec];
        return heads.map((m, i) => ({
            ...rec, subject: m[1] ? `${m[2]}(${m[1]}학기)` : m[2],
            text: rec.text.slice(m.index + m[0].length, heads[i + 1]?.index ?? rec.text.length).trim()
        }));
    });
}

const rcNorm = t => t.replace(/\s+/g, '');
const RC_SUBJ_LINE = /교\s*과\s*목\s*[:：]\s*(.+?)\s*(?:\(\d+\))?\s*$/;   // '교과목 : 국어(4)'
// '2026학년도 2학기 주간 1학년 1강의실' → '1'
const rcGradeLine = t => /학년도/.test(t) && t.length < 60 ? t.match(/(?:^|\s)([1-6])\s*학년(?!도)/)?.[1] || '' : '';

// ───────── 점검 ─────────
function rcSpellWords(text) {
    // 사전이 '교수님의'처럼 '님'이 붙은 말을 몰라서 '님' 앞부분만 확인함
    return [...new Set((text.normalize('NFC').match(/[\p{L}\p{N}]+/gu) || [])
        .map(word => word.replace(/(?<=^[가-힣]{2,})님[가-힣]{0,3}$/, ''))
        .filter(word => /^[가-힣]{2,}$/.test(word)))];
}

function rcCheckOne(rec, settings, byteLen) {
    const issues = [];
    const text = rec.text.replace(/\r\n?/g, '\n');
    const add = (type, level, what, why, fix) => issues.push({ type, level, what, why, fix });

    if (!text.trim()) {
        // 교과학습발달상황 두 항목은 안 쓴 경우가 많아서 비어 있어도 오류로 보지 않음
        if (rec.area !== RC_SETUK && rec.area !== RC_PERSONAL) add('empty', 'no', '', '기록이 비어 있습니다.');
        return issues;
    }

    const bytes = byteLen(text);
    const limit = settings.limits[rec.area + '|' + rec.subject] || settings.limits[rec.area] || settings.limits['기타'];
    if (bytes > limit) add('length', 'no', '', `글자 수가 ${bytes - limit}바이트 넘칩니다. (지금 ${bytes} / 최대 ${limit}바이트)`);

    for (const rule of RC_FORBID_RULES) {
        if (rule.allowIn && rule.allowIn.includes(rec.area)) continue;
        let prev = null; // '경진대회'처럼 같은 규칙 낱말이 바로 붙어 나오면 하나로 합침
        for (const m of text.matchAll(rule.re)) {
            if (rule.skip && rule.skip.test(m[0])) continue;
            // '방과후학교스포츠클럽'은 정규교육과정 밖의 학교스포츠클럽 활동이라 방과후학교 수강과 다름 (나이스가 동아리 머리말에 붙임)
            if (/^\s*스포츠\s*클럽/.test(text.slice(m.index + m[0].length))) continue;
            if (RC_EN_OK.test(m[0])) continue;
            // '학과 및 자격증 등을 조사'처럼 알아본 것은 넘어가고, 같은 문장에 취득·합격 같은 말이 있을 때만 잡음
            if (m[0] === '자격증') {
                const from = Math.max(text.lastIndexOf('.', m.index), text.lastIndexOf('\n', m.index)) + 1;
                const end = text.slice(m.index).search(/[.\n]/);
                if (!/취득|합격|획득|보유|소지|응시|땄|따[고서기는]/.test(text.slice(from, end < 0 ? text.length : m.index + end))) continue;
            }
            if (prev && prev.end === m.index) { prev.issue.what += m[0]; prev.end += m[0].length; continue; }
            add('forbid', rule.level, m[0], rule.why);
            prev = { issue: issues[issues.length - 1], end: m.index + m[0].length };
        }
    }

    for (const [re, right] of RC_SPELL_RULES) {
        for (const m of text.matchAll(re)) {
            // '탐구지에'의 '구지'처럼 낱말 가운데에 걸린 것은, 사전이 그 낱말 전체를 알면 넘어감 ('안됬다'는 사전이 몰라서 계속 잡음)
            if (settings.spellings && /[가-힣]/.test(text[m.index - 1] || '') && /^[가-힣]/.test(m[0])) {
                const word = (text.slice(0, m.index).match(/[\p{L}\p{N}]+$/u) || [''])[0] + (text.slice(m.index).match(/^[\p{L}\p{N}]+/u) || [''])[0];
                if (/^[가-힣]{2,}$/.test(word) && !(word in settings.spellings)) continue;
            }
            const fix = m[0].replace(re, right);
            add('spell', 'check', m[0], RC_SPELL_NOTE[right] || `'${m[0].trim()}' → '${fix.trim()}'`, RC_SPELL_NOTE[right] ? null : fix);
        }
    }

    if (!(settings.off || []).includes('spell')) for (const word of rcSpellWords(text)) {
        const suggestions = settings.spellings?.[word];
        if (!suggestions || issues.some(issue => (issue.type === 'spell' || issue.type === 'forbid') && (word.includes(issue.what) || issue.what.includes(word)))) continue; // 이미 잡힌 말은 한 번만
        // 사전 미등록·교정 후보만으로는 오류 근거가 되지 않음. 알려진 오타와 교정 가능한 활용형만 표시.
        const known = RC_RETIRED_SPELL.find(rule => word.includes(rule.wrong));
        const fix = known ? word.replace(known.wrong, known.right) : word.replace(/햇(?=다|음|으|던|는)/g, '했');
        if (fix === word || (!known && !suggestions.includes(fix))) continue;
        add('spell', 'check', word, `'${word}' → '${fix}'`, fix);
    }

    // 문장 끝맺음: 특기사항은 '~함.', '~임.'처럼 명사형으로 끝내고 마침표를 찍음
    const sentences = rcStripAutoHead(text).split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    sentences.forEach((s, i) => {
        const tail = s.slice(-12);
        if (/[다요]\.?$/.test(s)) add('ending', 'check', tail, "'~다.'로 끝났습니다. '~함.', '~임.'처럼 끝맺어 주세요.");
        else if (/[!?]$/.test(s)) add('ending', 'check', tail, '느낌표·물음표 대신 마침표로 끝맺어 주세요.');
        else if (i === sentences.length - 1 && !/\.$/.test(s)) add('ending', 'check', tail, '마지막 문장에 마침표가 빠졌습니다.');
    });

    return issues;
}

// 문단과 문장을 원문 그대로 비교함. 양끝 공백과 줄바꿈 형식만 정리함.
// 나이스가 동아리·주제선택 활동 앞에 자동으로 붙이는 머리말 '(동아리 이름)(18시간)', '(… : 방과후학교스포츠클럽)(1시간)'
// ('(애니연구 : 자율동아리)'처럼 시간 없이 붙기도 함). 같은 동아리 학생끼리 똑같고 마침표도 없어서, 똑같은 문장·문장 끝 점검에서는 빼고 봄
const RC_AUTO_HEAD = /\((?:[^()\n]|\([^()\n]*\))*\)\s*\(\d+\s*시간\)|\((?:[^()\n]|\([^()\n]*\))*:\s*[가-힣\s]*(?:동아리|스포츠\s*클럽)\s*\)/g;
const rcStripAutoHead = text => text.replace(RC_AUTO_HEAD, '\n');

function rcExactPassages(text) {
    const paragraphs = rcStripAutoHead(text).replace(/\r\n?/g, '\n').split(/\n+/).map(s => s.trim()).filter(Boolean);
    const sentences = paragraphs.flatMap(p => p.split(/(?<=[.!?])(?=\s|[가-힣])/).map(s => s.trim()).filter(Boolean));
    // '1.', '★'처럼 글자가 거의 없는 조각은 비교하지 않음 (번호만 같아도 똑같은 문장으로 잡히던 문제)
    return new Set([...paragraphs, ...sentences].filter(p => (p.match(/[가-힣A-Za-z]/g) || []).length >= 5));
}

function rcCheckAll(records, settings, byteLen) {
    const off = new Set(settings.off || []);
    const results = records.map(rec => {
        const issues = rcCheckOne(rec, settings, byteLen).filter(i => !off.has(i.type));
        const dict = off.has('spell') ? [] : rcDictMarks(rec.text, settings.spellings, issues), loans = new Set(settings.loans || []);
        return { rec, issues, marks: dict.filter(w => !loans.has(w)), loanMarks: dict.filter(w => loans.has(w)) };
    });
    if (off.has('similar')) return results;
    // 같은 영역·과목의 다른 학생끼리 비교. ponytail: 수천 명이면 문장 색인으로 바꿀 것
    const groups = new Map();
    results.forEach(r => {
        if (!r.rec.text.trim()) return;
        const k = r.rec.area + '|' + r.rec.subject;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push({ ...r, passages: rcExactPassages(r.rec.text) });
    });
    for (const list of groups.values()) {
        const same = list.map(() => new Map()); // 학생별: 겹치는 문장 → 같은 문장이 있는 학생들
        const note = (k, passage, other) => { if (!same[k].has(passage)) same[k].set(passage, []); same[k].get(passage).push(other); };
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            if (['grade', 'cls', 'num', 'name'].every(key => (a.rec[key] || '') === (b.rec[key] || ''))) continue;
            const shared = [...a.passages].filter(p => b.passages.has(p)).sort((x, y) => y.length - x.length);
            const matches = shared.filter((p, index) => !shared.slice(0, index).some(longer => longer.includes(p)));
            for (const passage of matches) { note(i, passage, b.rec); note(j, passage, a.rec); }
        }
        // 같은 문장이 여러 학생에게 있으면 '○○ 외 n명'으로 한 번만 알려 줌
        same.forEach((map, k) => map.forEach((others, passage) => list[k].issues.push({ type: 'similar', level: 'check', what: passage, others,
            why: `${rcWho(others[0])}${others.length > 1 ? ` 외 ${others.length - 1}명` : ''} 기록에 100% 동일한 문장 또는 문단이 있습니다.` })));
    }
    return results;
}

// 화면·엑셀용: 똑같은 문장 안내를 학생당 한 줄로 합침. people: 겹치는 학생마다 같은 문장들 (이름에 커서를 올리면 그 문장만 강조)
function rcMergeSimilar(issues) {
    const dup = issues.filter(i => i.type === 'similar');
    if (!dup.length) return issues;
    const people = new Map();
    for (const i of dup) for (const rec of i.others || []) {
        const who = rcWho(rec);
        if (!people.has(who)) people.set(who, { who, rec, passages: [] });
        people.get(who).passages.push(i.what);
    }
    const list = [...people.values()];
    return [...issues.filter(i => i.type !== 'similar'), { type: 'similar', level: 'check', what: '', people: list,
        why: `다른 학생 기록에도 동일한 문장이 있습니다. (${list.map(p => p.who).join(', ')})` }];
}

// 사전이 모르는 낱말: 문구·개수 없이 화면에 밑줄만 그음 (이미 고칠 점으로 잡힌 말은 빼고)
// 동아리 이름은 일부러 붙여 쓰기도 해서 밑줄을 긋지 않음:
// 나이스가 붙이는 동아리 머리말 '(힐링컬러링반)(18시간)', '(… : 방과후학교스포츠클럽)(1시간)', 줄 맨 앞 '(노래가사감상반)' 속 낱말
function rcDictMarks(text, spellings, issues) {
    if (!spellings) return [];
    const nfc = text.normalize('NFC');
    const activities = new Set([...(nfc.match(RC_AUTO_HEAD) || []), ...(nfc.match(/^[ \t]*\([^()\n]{1,40}\)/gm) || [])].flatMap(rcSpellWords));
    return rcSpellWords(text).filter(word => spellings[word] && !activities.has(word)
        && !issues.some(issue => (issue.type === 'spell' || issue.type === 'forbid') && issue.what.trim() && (word.includes(issue.what.trim()) || issue.what.includes(word))));
}

function rcWho(rec) {
    const where = [rec.grade && rec.grade + '학년', rec.cls && rec.cls + '반', rec.num && rec.num + '번'].filter(Boolean).join(' ');
    return [where, rec.name].filter(Boolean).join(' ');
}

// 기록 글에 문제 부분을 표시한 HTML. dict: 사전이 모르는 낱말(밑줄만, '과학고등학교' 속 '학고'처럼 낱말 중간에는 안 그음)
function rcHighlight(text, issues, dict = [], loan = []) {
    const words = [...new Set(issues.map(i => i.what).filter(w => w && (w.trim() || w.length > 1)))];
    dict = [...dict, ...loan];
    const marks = [...words, ...dict.filter(w => !words.includes(w))].sort((a, b) => b.length - a.length);
    let html = rcEscape(text);
    if (!marks.length) return html.replace(/\n/g, '<br>');
    const levelOf = w => (!words.includes(w) ? (loan.includes(w) ? 'dict rc-loan' : 'dict') : issues.some(i => i.what === w && i.level === 'no') ? 'no' : 'check');
    const re = new RegExp(marks.map(w => {
        const plain = rcEscape(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return words.includes(w) ? plain : `(?<![가-힣])${plain}(?=님|[^가-힣]|$)`;
    }).join('|'), 'g');
    const raw = new Map(marks.map(w => [rcEscape(w), w]));
    return html.replace(re, m => `<mark class="rc-mark rc-${levelOf(raw.get(m))}">${m}</mark>`).replace(/\n/g, '<br>');
}

if (typeof module !== 'undefined') module.exports = { RC_DEFAULT_SETTINGS, RC_DEFAULT_GUIDE, rcApplyGuide, rcPattern, RC_TYPES, rcParseRows, rcCheckOne, rcCheckAll, rcMergeSimilar, rcHighlight, rcGuessArea };
