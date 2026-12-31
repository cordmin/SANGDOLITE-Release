const keywordDB = {
    '행동특성': { 
        pos: {
            '학교생활': ['규칙준수', '근면성실', '책임감'],
            '교우관계': ['친화력', '배려심', '지도력'],
            '인성태도': ['차분함', '인내심', '겸손함']
        },
        neg: {
            '학교생활': ['무질서', '불성실', '잦은지각'],
            '교우관계': ['소극적', '이기적', '수동적'],
            '인성태도': ['예민함', '끈기부족', '고집센']
        }
    }
};

const FILLER_ROW = '<tr class="filler-row" style="height: 100%;"><td class="excel-num"></td><td></td><td class="excel-byte"></td></tr>';

let area = '자율';
let charLimit = 250;
const CHAR_OPTIONS = { '행동특성': [150, 300] }; // 영역별 생성 글자 수 선택지 (나머지 영역은 250자·500자)
// 화면에 보이는 영역 이름 (2026 기재요령 용어)
const AREA_NAMES = { '자율': '자율활동', '진로': '진로활동', '동아리': '동아리활동', '과세특': '과목별 세부능력 및 특기사항', '행동특성': '행동특성 및 종합의견' };
const selectedKeywords = new Map(); // 단어 → 'pos'(좋은 태도) | 'neg'(아쉬운 태도)
let rawGeneratedText = ""; 

// 메뉴별 입력·결과를 따로 기억 (메뉴를 오가도 내용 유지)
const tabStates = { '자율': {}, '진로': {}, '동아리': {}, '과세특': {}, '행동특성': {} };

let selectedAutonomyBadges = [];

const presetsByArea = {
    '자율': [
        '정·부반장 선거', '학급자치활동', '학교폭력예방교육', '장애인식개선교육', '체육한마당',
        '흡연예방교육', '생명존중교육', '다문화이해교육'
    ],
    '진로': [
        '진로심리검사', '진로적성검사', '직업인초청강연', '직업인과의만남',
        '진로융합체험', '현장직업체험', '진로체험의날', '나의 꿈 발표'
    ]
};

function validateStudentCount(input, commit = false) {
    if (input.value === '' && !commit) return;
    input.value = /^\d+$/.test(input.value)
        ? String(Math.min(50, Math.max(1, Number(input.value))))
        : (input.value === '' ? '1' : (input.dataset.validCount || '1'));
    input.dataset.validCount = input.value;
}

window.onload = function() { 
    lucide.createIcons();
    renderAutonomyPresets();
    renderSelectedAutonomyBadges();
    selArea('자율', document.querySelector('.area-btn')); 
};

function renderAutonomyPresets() {
    const container = document.getElementById('preset-group-container');
    if (!container) return;
    document.querySelector('main').classList.toggle('autonomy-layout', area in presetsByArea);
    container.innerHTML = '';
    (presetsByArea[area] || []).forEach(text => {
        const btn = document.createElement('button');
        const isSelected = selectedAutonomyBadges.some(b => b.text === text);
        btn.className = `w-full py-1.5 px-1 text-center rounded-lg text-[12px] font-bold transition-all border shrink-0 truncate ${isSelected ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'}`;
        btn.innerText = text;
        btn.onclick = () => togglePresetAutonomyBadge(text);
        container.appendChild(btn);
    });
}

function togglePresetAutonomyBadge(text) {
    const existingIndex = selectedAutonomyBadges.findIndex(b => b.text === text);
    if (existingIndex > -1) {
        selectedAutonomyBadges.splice(existingIndex, 1);
    } else {
        selectedAutonomyBadges.push({ id: Date.now() + Math.random(), text: text });
    }
    renderSelectedAutonomyBadges();
    renderAutonomyPresets();
}

function addCustomAutonomyBadge() {
    const input = document.getElementById('custom-autonomy-input');
    const val = input.value.trim();
    if (!val) return;
    selectedAutonomyBadges.push({ id: Date.now() + Math.random(), text: val });
    input.value = '';
    renderSelectedAutonomyBadges();
    renderAutonomyPresets();
}

function updateAutonomyBadgeText(id, newText) {
    const badge = selectedAutonomyBadges.find(b => b.id === id);
    if (badge) {
        badge.text = newText.trim() || '자율활동';
    }
    renderAutonomyPresets();
}

function removeAutonomyBadge(id) {
    selectedAutonomyBadges = selectedAutonomyBadges.filter(b => b.id !== id);
    renderSelectedAutonomyBadges();
    renderAutonomyPresets();
}

function renderSelectedAutonomyBadges() {
    const container = document.getElementById('selected-autonomy-badges');
    if (!container) return;
    container.dataset.emptyMessage = `${AREA_NAMES[area]} 내용을 위에서 선택하거나 직접 추가해 주세요`;
    container.innerHTML = '';

    selectedAutonomyBadges.forEach(b => {
        const chip = document.createElement('div');
        chip.className = "relative min-w-0";

        const textBox = document.createElement('span');
        textBox.className = "block w-full min-h-[32px] px-1 py-1.5 rounded-lg bg-white border border-slate-300 text-[12px] text-center font-bold text-slate-800 cursor-text whitespace-pre-wrap break-words";
        textBox.contentEditable = "true";
        textBox.spellcheck = false;
        textBox.innerText = b.text;
        textBox.onblur = (e) => updateAutonomyBadgeText(b.id, e.target.innerText.trim());

        const closeBtn = document.createElement('button');
        closeBtn.className = "absolute -top-0.5 -right-1.5 w-3 h-3 rounded-full bg-red-500 text-white text-[7px] leading-none flex items-center justify-center hover:bg-red-600 transition-colors shadow-sm";
        closeBtn.innerText = "✕";
        closeBtn.onclick = () => removeAutonomyBadge(b.id);

        chip.appendChild(textBox);
        chip.appendChild(closeBtn);
        container.appendChild(chip);
    });
}

function showModal(title, msg, type = 'info') {
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-desc').innerHTML = msg;
    // 오류 창만 그림과 제목을 보여주고, 안내 창은 문구만 보여줌
    document.getElementById('modal-icon').classList.toggle('hidden-element', type !== 'error');
    document.getElementById('modal-title').classList.toggle('hidden-element', type !== 'error');
    const modal = document.getElementById('custom-modal');
    if (!modal.open) modal.showModal();
}
function closeModal() { document.getElementById('custom-modal').close(); }

function showConfirm(title, message, confirmText = '나가기', preview = '') {
    const dialog = document.getElementById('confirm-dialog');
    if (dialog.open) return Promise.resolve(false);
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-desc').textContent = message;
    document.getElementById('confirm-submit').textContent = confirmText;
    const detail = document.getElementById('confirm-preview');
    detail.innerHTML = preview;
    detail.hidden = !preview;
    dialog.returnValue = '';
    return new Promise(resolve => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
        dialog.showModal();
    });
}

function translateError(errStr) {
    const note = errStr.split('[안내] ')[1]; // Windows 프로그램이 이미 쉬운 말로 적어 준 것
    if (note) return note;
    const err = errStr.toLowerCase();
    if(err.includes("quota") || err.includes("429")) return "일일 AI 사용량을 초과했거나 요청이 너무 많습니다.<br>잠시 후 다시 시도해 주세요.";
    if(err.includes("network") || err.includes("통신 실패") || err.includes("fetch") || err.includes("failed to fetch")) return "Gemini API에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.";
    if(err.includes("safety") || err.includes("blocked")) return "입력하신 내용 중에 AI 안전 필터(욕설, 폭력성 등)에 걸리는 단어가 포함된 것 같습니다.<br>내용을 순화하여 다시 작성해 주세요.";
    if(err.includes("api key") || err.includes("no_api_key")) return "[프로그램 설정]에서 내 Gemini API 키를 확인해 주세요.";
    return `알 수 없는 오류가 발생했습니다.<br><span class="text-xs text-slate-400 mt-2 block">(${errStr})</span>`;
}

function selArea(v, el) { 
    setWorkVisible(true);
    toggleDrawer(false);
    if (area) {
        tabStates[area] = {
            case: document.getElementById('case-inp').value,
            subj: document.getElementById('subj-inp').value,
            autonomyBadges: [...selectedAutonomyBadges],
            resultHtml: document.getElementById('result-tbody').innerHTML,
            resultText: rawGeneratedText
        };
    }

    area = v; 
    renderCharOptions();
    document.querySelectorAll('.area-btn').forEach(b => b.classList.remove('active-main'));
    el.classList.add('active-main');

    const keySec = document.getElementById('keyword-section');
    const caseGrp = document.getElementById('case-group');
    const autoBadgeSec = document.getElementById('autonomy-badge-section');

    const caseLabel = document.getElementById('case-label');
    const caseInp = document.getElementById('case-inp');
    const subjInp = document.getElementById('subj-inp');

    rawGeneratedText = tabStates[area].resultText || "";
    if (rawGeneratedText) renderTable(rawGeneratedText.split('\n'));
    else document.getElementById('result-tbody').innerHTML = FILLER_ROW;

    document.getElementById('student-count').value = 1;
    document.getElementById('student-count').dataset.validCount = '1';

    if (area === '자율' || area === '진로') {
        autoBadgeSec.classList.remove('hidden-element');
        caseGrp.classList.add('hidden-element');
        caseGrp.classList.remove('merged');
        keySec.classList.add('hidden-element');

        document.getElementById('autonomy-label').innerText = `${AREA_NAMES[area]} 내용 선택`;
        selectedAutonomyBadges = tabStates[area].autonomyBadges || [];
        renderSelectedAutonomyBadges();
        renderAutonomyPresets();
    } else if (area === '행동특성') {
        autoBadgeSec.classList.add('hidden-element');
        caseGrp.classList.remove('hidden-element');
        caseGrp.classList.remove('merged');
        keySec.classList.remove('hidden-element');

        caseLabel.innerText = '학생 관찰 기록 (필수)';
        caseInp.placeholder = '예시: 매사에 성실함, 책임감이 강함, 수업 시간에 산만함, 운동 좋아함';
    } else {
        autoBadgeSec.classList.add('hidden-element');
        caseGrp.classList.remove('hidden-element');
        keySec.classList.add('hidden-element');

        // 동아리·과세특: 이름 칸 + 활동 내용 칸을 한 상자로 보여줌
        const isClub = area === '동아리';
        caseGrp.classList.add('merged');
        document.getElementById('merge-name-cell').innerText = isClub ? '동아리 이름' : '과목 이름';
        document.getElementById('merge-body-title').innerText = isClub ? '동아리활동 내용' : '교과 학습 및 활동 내용';
        caseLabel.innerText = isClub ? '동아리활동 정보 입력' : '교과 정보 입력';
        subjInp.placeholder = isClub ? '예시: 과학영화 감상반, 농구반, 건강 걷기반' : '예시: 국어, 영어, 수학, 과학';
        caseInp.placeholder = isClub ? '예시: 또래 상담 멘토링, 영화 감상문 발표, 점자책 만들기' : '예시: 밀도, 순물질과 혼합물, 거울과 렌즈 (키워드로만 입력해도 OK)';
    }

    document.getElementById('case-inp').value = tabStates[area].case || '';
    document.getElementById('subj-inp').value = tabStates[area].subj || '';

    updateKeywords();
}

// 영역에 맞는 글자 수 선택지로 바꿈. 고른 값이 새 선택지에 없으면 첫 값으로
function renderCharOptions() {
    const opts = CHAR_OPTIONS[area] || [250, 500];
    if (!opts.includes(charLimit)) charLimit = opts[0];
    const sel = document.getElementById('char-select');
    sel.innerHTML = opts.map(n => `<option value="${n}">${n}자 (약 ${n * 3}byte)</option>`).join('');
    sel.value = charLimit;
}

function selChar(v) {
    charLimit = v;
}

function updateKeywords() {
    selectedKeywords.clear();
    const box = document.getElementById('keyword-pairs');
    box.innerHTML = '';
    if (!keywordDB[area]) return;
    const pos = keywordDB[area].pos || {};
    const neg = keywordDB[area].neg || {};
    // 같은 분류의 같은 순서 단어끼리 짝 (예: 규칙준수 ↔ 무질서)
    for (const category of Object.keys(pos)) {
        (pos[category] || []).forEach((p, i) => {
            const n = (neg[category] || [])[i];
            if (n) box.appendChild(makeKeywordPair(p, n));
        });
    }
}

function pickKeywords(side) {
    return [...selectedKeywords].filter(([, s]) => s === side).map(([kw]) => kw).join(', ');
}

function makeKeywordPair(p, n) {
    const pair = document.createElement('div');
    pair.className = 'kw-pair';
    pair.innerHTML = '<span class="kw-slide"></span>';
    [['pos', p], ['neg', n]].forEach(([side, kw]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = kw;
        btn.onclick = () => {
            const off = pair.dataset.pick === side; // 이미 고른 쪽을 다시 누르면 취소
            selectedKeywords.delete(p); selectedKeywords.delete(n);
            if (off) { delete pair.dataset.pick; return; }
            pair.classList.toggle('kw-instant', !pair.dataset.pick);
            void pair.offsetWidth;
            pair.dataset.pick = side; pair.dataset.side = side;
            selectedKeywords.set(kw, side);
        };
        pair.appendChild(btn);
    });
    return pair;
}

async function runAI() {
    if (!AI_SUBS[aiSource()] && !lsGet(LS_KEY)) { openAi(); showToast(DESKTOP ? '문장을 만들 AI를 먼저 연결해 주세요.' : '문장을 만들려면 내 Gemini API 키를 먼저 넣어 주세요.'); return; }
    let cases = "";
    if (area === '자율' || area === '진로') {
        if (selectedAutonomyBadges.length === 0) {
            showModal('입력 확인', `${AREA_NAMES[area]} 내용을 최소 1개 이상 선택하거나<br>직접 입력해 주세요.`, 'info');
            return;
        }
        cases = selectedAutonomyBadges.map(b => b.text.trim()).filter(t => t.length > 0).join(', ');
    } else {
        cases = document.getElementById('case-inp').value.trim();
        if(!cases) {
            showModal('입력 확인', '활동 내용이나 관찰 기록을<br>먼저 입력해 주세요.', 'info');
            return;
        }
    }

    const btn = document.getElementById('run-btn');
    const loadBar = document.getElementById('loading-bar');
    const loadPercent = document.getElementById('loading-percent');

    btn.disabled = true;

    loadBar.style.width = '6%';
    loadPercent.innerText = '0%';

    const countInput = document.getElementById('student-count');
    validateStudentCount(countInput, true);
    const sentenceCount = Number(countInput.value);

    const chunkSize = 5;
    const chunks = [];

    // 입력 칸 전체가 한 덩어리 재료(가르친 활동 전체 / 한 학생의 여러 행동)이므로
    // 줄 수와 상관없이 모든 요청에 전체 내용을 그대로 보냄. 5문장씩 나눠 요청.
    for (let i = 0; i < sentenceCount; i += chunkSize) {
        chunks.push({ sentenceCount: Math.min(chunkSize, sentenceCount - i), cases });
    }

    const totalChunks = chunks.length;
    let completedCount = 0;
    let allResults = [];
    let accumulatedText = "";

    for (let i = 0; i < totalChunks; i++) {
        const chunk = chunks[i];

        const startPercent = Math.round((completedCount / sentenceCount) * 100);
        const targetPercent = Math.round(((completedCount + chunk.sentenceCount) / sentenceCount) * 100);
        const maxSimulated = startPercent + Math.round((targetPercent - startPercent) * 0.88);

        let currentDisplay = Math.max(startPercent, 6);
        loadBar.style.width = currentDisplay + '%';
        loadPercent.innerText = currentDisplay + '%';

        const progressInterval = setInterval(() => {
            if (currentDisplay < maxSimulated) {
                const step = Math.max(1, Math.ceil((maxSimulated - currentDisplay) * 0.08));
                currentDisplay = Math.min(maxSimulated, currentDisplay + step);
                loadBar.style.width = currentDisplay + '%';
                loadPercent.innerText = currentDisplay + '%';
            }
        }, 220);

        const payload = {
            area: area,
            charLimit: charLimit,
            sentenceCount: chunk.sentenceCount,
            subject: document.getElementById('subj-inp').value,
            cases: chunk.cases,
            posKeywords: pickKeywords('pos'),
            negKeywords: pickKeywords('neg'),
            keywords: Array.from(selectedKeywords.keys()).join(', ') // 예전 서버 호환용
        };

        try {
            const res = await (AI_SUBS[aiSource()] ? callSubscription(payload) : callGemini(payload));

            clearInterval(progressInterval);

            if (res.success || res.partial) {
                const cleanItems = String(res.result || '').split('\n')
                    .map(line => line.trim().replace(/^(?:\d+[\.\)\-]*\s*)+/, '').trim())
                    .filter(Boolean).slice(0, chunk.sentenceCount);
                cleanItems.forEach(item => {
                    allResults.push(item);
                    accumulatedText += `${++completedCount}. ${item}\n`;
                });
                const currentProgress = Math.round((completedCount / sentenceCount) * 100);
                loadBar.style.width = currentProgress + '%';
                loadPercent.innerText = currentProgress + '%';

                if (!res.success || cleanItems.length !== chunk.sentenceCount) throw new Error(res.error || `요청한 ${chunk.sentenceCount}개 중 ${cleanItems.length}개만 생성됐습니다. 생성 개수를 줄여 다시 시도해 주세요.`);
            } else {
                throw new Error(res.error || "AI 생성 오류가 발생했습니다.");
            }
        } catch (err) {
            clearInterval(progressInterval);
            btn.disabled = false;
            const actualProgress = Math.round((completedCount / sentenceCount) * 100) + '%';
            loadBar.style.width = actualProgress;
            loadPercent.innerText = actualProgress;
            if (allResults.length) {
                rawGeneratedText = accumulatedText.trim();
                renderTable(allResults);
            }
            showModal('생성 실패', `요청한 ${sentenceCount}개 중 ${completedCount}개를 생성했습니다.${allResults.length ? '<br>완성된 문단은 결과 표에 보관했습니다.' : ''}<br><br>${translateError(escapeHtml(err.toString()))}`, 'error');
            return;
        }
    }

    loadBar.style.width = '100%';
    loadPercent.innerText = '100%';

    setTimeout(() => {
        btn.disabled = false;

        rawGeneratedText = accumulatedText.trim();
        renderTable(allResults);
    }, 500);
}

function getByteLength(text) {
    if (!text) return 0;
    let bytes = 0;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (text[i] === '\r') {
            if (i + 1 < text.length && text[i + 1] === '\n') {
                i++;
            }
            bytes += 1; // 나이스: 엔터(Enter)는 1Byte (2026 기재요령)
        } else if (text[i] === '\n') {
            bytes += 1;
        } else if (code <= 0x007f) {
            bytes += 1;
        } else {
            if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
                const nextCode = text.charCodeAt(i + 1);
                if (nextCode >= 0xdc00 && nextCode <= 0xdfff) {
                    i++;
                }
            }
            bytes += 3;
        }
    }
    return bytes;
}

// 생성된 문장을 보조 점검 규칙(record-check.js)으로 살펴, 기재할 수 없는 표현·표기·끝맺음 문제를 칠하고 아래에 알려 줌


async function copyGeneratedParagraph(text, button) {
    if (button.disabled) return;
    button.disabled = true;
    // 클릭 직후 동기 복사를 먼저 시도: 창 포커스·권한·iframe 제한에 걸리는 clipboard API보다 확실함.
    let copied = false;
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.cssText = 'position:fixed;left:-9999px;top:0;';
    document.body.appendChild(input);
    try {
        input.select();
        copied = document.execCommand('copy');
    } catch { /* 아래 clipboard API로 재시도 */ }
    finally { input.remove(); button.focus({ preventScroll: true }); }
    if (!copied && navigator.clipboard) {
        try {
            await Promise.race([
                navigator.clipboard.writeText(text),
                new Promise((_, reject) => setTimeout(reject, 1500)) // 권한 대기로 멈추지 않게
            ]);
            copied = true;
        } catch { /* 두 방식 모두 막히면 아래에서 안내 */ }
    }
    button.disabled = false;
    if (!copied) {
        showToast('복사하지 못했습니다. 문장을 선택한 뒤 Ctrl+C로 복사해 주세요.', 'error');
        return;
    }
    button.innerHTML = '<i data-lucide="check" aria-hidden="true"></i><span>완료</span>';
    if (typeof lucide !== 'undefined') lucide.createIcons();
    setTimeout(() => {
        button.innerHTML = '<i data-lucide="copy" aria-hidden="true"></i><span>복사</span>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
    }, 1600);
}

function renderTable(items) {
    const tbody = document.getElementById('result-tbody');
    tbody.innerHTML = '';
    items.forEach((item, index) => {
        const cleanText = item.trim().replace(/^(?:\d+[\.\)\-]*\s*)+/, '').trim();
        const tr = document.createElement('tr');
        tr.innerHTML = `<td class="excel-num">${index + 1}</td><td class="result-cell">${escapeHtml(cleanText).replace(/\n/g, '<br>')}<button type="button" class="result-copy" aria-label="${index + 1}번 문단 복사"><i data-lucide="copy" aria-hidden="true"></i><span>복사</span></button></td><td class="excel-byte">${Array.from(cleanText).length}자<br><span class="result-byte-count">(${getByteLength(cleanText)}byte)</span></td>`;
        tr.querySelector('.result-copy').addEventListener('click', event => copyGeneratedParagraph(cleanText, event.currentTarget));
        tbody.appendChild(tr);
    });
    tbody.insertAdjacentHTML('beforeend', FILLER_ROW); // 표 아래 빈 공간 채우기
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function exportExcel(tableId, fileName) {
    try {
        const bodyTable = document.getElementById(tableId);
        if (!bodyTable.querySelector('tbody tr:not(.filler-row)')) {
            showModal('알림', '다운로드할 문장이 없습니다.', 'info');
            return;
        }

        const table = document.createElement('table');
        table.innerHTML = '<thead><tr><th>순</th><th>특기사항</th><th>글자 수</th></tr></thead>';
        const clonedBody = bodyTable.tBodies[0].cloneNode(true);
        clonedBody.querySelectorAll('.filler-row, .gen-warn, .result-copy').forEach(r => r.remove());
        // 칸 안의 태그를 없애 글자만 남김.
        clonedBody.querySelectorAll('.result-cell').forEach(cell => { cell.textContent = cell.textContent; });
        table.appendChild(clonedBody);

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.table_to_sheet(table);

        XLSX.utils.book_append_sheet(wb, ws, "Sheet1");

        ws['!cols'] = [
            { wch: 8 }, 
            { wch: 100 },
            { wch: 14 }
        ];

        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let R = range.s.r; R <= range.e.r; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cell_ref = XLSX.utils.encode_cell({ c: C, r: R });

                if (!ws[cell_ref]) continue;

                ws[cell_ref].s = {
                    alignment: { vertical: "center", horizontal: "center", wrapText: true },
                    border: {
                        top: { style: "thin", color: { auto: 1 } }, 
                        bottom: { style: "thin", color: { auto: 1 } },
                        left: { style: "thin", color: { auto: 1 } }, 
                        right: { style: "thin", color: { auto: 1 } }
                    }
                };

                if (R === 0) {
                    ws[cell_ref].s.fill = { fgColor: { rgb: "FDE68A" } }; 
                    ws[cell_ref].s.font = { bold: true, color: { rgb: "334155" }, sz: 12 };
                } else {
                    ws[cell_ref].s.font = { sz: 11 };
                    if (C === 1) ws[cell_ref].s.alignment.horizontal = "left"; 
                    else ws[cell_ref].s.alignment.horizontal = "center";
                }
            }
        }

        XLSX.writeFile(wb, fileName + ".xlsx");

    } catch (err) {
        showModal('오류', '엑셀 파일을 생성하는 중 문제가 발생했습니다.<br>' + err.message, 'error');
    }
}

const LS_KEY = 'sangdolite_api_key';
const GEMINI_MODEL = 'gemini-flash-lite-latest'; // 구글이 늘 최신 Flash-Lite로 연결해 주는 이름

// Windows 프로그램(desktop/app.py)이 넣어 주는 설정. 웹에서는 null이고 이 브라우저(localStorage)에 보관함
const DESKTOP = window.DESKTOP_SETTINGS || null;
const KEPT_IN = DESKTOP ? '이 컴퓨터' : '이 브라우저';
const postJson = (url, data) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
    .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); });
let desktopSaving = Promise.resolve();
function saveDesktop() {
    const now = { ...DESKTOP };
    desktopSaving = desktopSaving.then(() => postJson('/api/settings', now)).catch(() => showToast('설정을 저장하지 못했습니다.', 'error'));
    return true;
}

function lsGet(k) { if (DESKTOP) return DESKTOP[k] ?? null; try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { if (DESKTOP) { DESKTOP[k] = v; return saveDesktop(); } try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { if (DESKTOP) { delete DESKTOP[k]; saveDesktop(); return; } try { localStorage.removeItem(k); } catch (e) {} }

// 지침에 학생 자료를 채워 AI에게 보낼 글을 만든다
function buildPrompt(data) {
    const [introKey, ...ruleKeys] = GUIDE_DEFAULT.order[data.area === '행동특성' ? 'behavior' : 'general'];
    const rules = ruleKeys.map((key, i) => `${i + 1}. ${GUIDE_DEFAULT.parts[key].title}\n${GUIDE_DEFAULT.parts[key].body}`).join('\n\n');
    const text = `${GUIDE_DEFAULT.parts[introKey].body}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[작성 규칙] 번호가 앞설수록 중요하며, 규칙이 서로 부딪히면 앞 번호를 따를 것.

${rules}`;
    const vals = {
        '생성 문단 개수': data.sentenceCount,
        '생성 글자 수': data.charLimit,
        '최소 글자 수': Math.round(data.charLimit * 0.85), // 생성 글자 수의 85%
        '영역': data.area === '자율' ? RC_JAYUL : (AREA_NAMES[data.area] || data.area),
        '과목': data.subject || '해당 없음',
        '좋은태도': data.posKeywords || '없음',
        '아쉬운태도': data.negKeywords || '없음',
        '입력내용': data.cases
    };
    // 입력 내용 속 중괄호는 건드리지 않도록 지침 쪽 빈칸만 한 번에 바꿈
    return text.replace(/\{(생성 문단 개수|생성 글자 수|최소 글자 수|영역|과목|좋은태도|아쉬운태도|입력내용)\}/g, (_, k) => String(vals[k]));
}

async function askGemini(key, prompt) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 8192, temperature: 0.7, topP: 0.95 },
            safetySettings: ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT']
                .map(c => ({ category: 'HARM_CATEGORY_' + c, threshold: 'BLOCK_NONE' }))
        })
    });
    let json = {};
    try { json = await res.json(); } catch (e) {}
    return { status: res.status, json };
}

// 문장 생성: 성공하면 { success, result }, 실패하면 { success: false, error }
async function callGemini(data) {
    const key = lsGet(LS_KEY);
    if (!key) return { success: false, error: 'NO_API_KEY' };
    const { status, json } = await askGemini(key, buildPrompt(data));
    const cand = json.candidates && json.candidates[0];
    const parts = cand && cand.content && cand.content.parts;
    if (status === 200 && parts && parts.length) {
        let text = parts.map(p => p.text || '').join('').trim();
        // 길이 제한으로 중간에 멈췄으면 마지막(끊긴) 문장은 빼고 돌려줌
        if (cand.finishReason === 'MAX_TOKENS') {
            const lines = text.split('\n'); lines.pop(); text = lines.join('\n').trim();
            return { success: false, partial: true, result: text, error: '출력 한도에 도달해 요청한 개수를 모두 생성하지 못했습니다. 생성 글자 수나 개수를 줄여 다시 시도해 주세요.' };
        }
        if (text) return { success: true, result: text };
    }
    const block = json.promptFeedback && json.promptFeedback.blockReason;
    return { success: false, error: (json.error && json.error.message) || (block ? `요청 차단(${block})` : '') || (cand && cand.finishReason ? `생성 미완료(${cand.finishReason})` : `HTTP ${status}`) };
}

// ─────────────────────────────────────────────────────────────
// 구독 AI 연결 (Windows 프로그램 전용): 이 컴퓨터에 깔린 AI 회사의 공식 프로그램에 desktop/ai_cli.py 가 글을 넘기고 답을 받아 옴
// ─────────────────────────────────────────────────────────────
const AI_SUBS = {
    codex: { label: 'ChatGPT(코덱스)', company: 'OpenAI', model: 'gpt-6.1-terra', guide: 'https://learn.chatgpt.com/docs/codex/cli#getting-started' },
    claude: { label: 'Claude(코드)', company: 'Anthropic', model: 'sonnet', guide: 'https://code.claude.com/docs/ko/setup#install-claude-code' },
    antigravity: { label: 'Gemini(안티그래비티)', company: 'Google', model: 'gemini-helium', guide: 'https://antigravity.google/docs/cli' }
};
const AI_EFFORTS = { low: '낮음', medium: '보통 (추천)', high: '높음', xhigh: '매우높음' }; // 추론 정도
const aiStatus = {}; // { codex: { installing, installed, logged_in, models: [[이름표, 화면 이름, 추론 정도들]] } } 확인 전에는 비어 있음

const aiSource = () => (DESKTOP && lsGet('ai_source')) || 'api';

// 고른 모델이 목록에서 없어졌으면 같은 종류의 새 모델로, 그것도 없으면 가운데 모델로
function aiModelOf(id, picked = lsGet('ai_model_' + id)) {
    const model = picked || AI_SUBS[id].model, models = aiStatus[id]?.models || [];
    if (!models.length || models.some(m => m[0] === model)) return model;
    const kind = m => m.split('-').pop();
    return (models.find(m => kind(m[0]) === kind(model)) || models[models.length >> 1])[0];
}

// 화면에 보일 모델 이름. 목록을 아직 못 받았으면 이름표로 만듦 (gemini-helium → Gemini Helium)
const aiModelName = (id, model) => aiStatus[id]?.models?.find(m => m[0] === model)?.[1]
    || (id === 'claude' ? `claude-${model}` : model).replaceAll('-', ' ').replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/^Gpt /, 'GPT-');

function aiEffortOf(id, model, picked = lsGet('ai_effort')) {
    const can = aiStatus[id]?.models?.find(m => m[0] === model)?.[2] || Object.keys(AI_EFFORTS);
    return can.includes(picked) ? picked : can.includes('medium') ? 'medium' : can[0];
}

function callSubscription(data) {
    const id = aiSource(), model = aiModelOf(id);
    return postJson(`/api/ai/${id}/ask`, { prompt: buildPrompt(data), model, effort: aiEffortOf(id, model) });
}

async function checkAi(id) {
    try { aiStatus[id] = await (await fetch(`/api/ai/${id}`)).json(); }
    catch { return; }
    renderAiState(id);
}

const waitSeconds = s => new Promise(resolve => setTimeout(resolve, s * 1000));

// 공식 설치 창을 띄우고(스토어판은 공식 안내만 보여 주고) 끝날 때까지 3초마다 확인
async function installAi(id) {
    const { label, guide } = AI_SUBS[id], aiOpen = () => document.getElementById('ai-dialog').open;
    let byHand;
    try { byHand = (await postJson(`/api/ai/${id}/install`)).by_hand; }
    catch { return showToast('설치 창을 열지 못했습니다.', 'error'); }
    if (byHand) showModal('', `<b>${label} 설치 방법</b><ol class="install-steps"><li><a href="${guide}" target="_blank" rel="noopener noreferrer">공식 설치 안내</a>를 열고 <b>Windows PowerShell</b>용 명령을 복사합니다.</li><li>키보드의 Windows 키를 누르고 <b>PowerShell</b>을 입력해 엽니다.</li><li>복사한 명령을 붙여 넣고 Enter 키를 누릅니다.</li><li>설치가 끝나면 이 창을 닫고 [로그인]을 누릅니다.</li></ol>`);
    else showToast(`${label} 설치를 시작했습니다. 끝나면 알려 드립니다.`);
    do { await checkAi(id); await waitSeconds(3); } while (aiStatus[id]?.installing || (byHand && !aiStatus[id]?.installed && aiOpen()));
    if (aiStatus[id]?.installed) showToast(`${label} 설치가 끝났습니다.${aiStatus[id].logged_in ? '' : ' [로그인]을 눌러 주세요.'}`);
    else if (!byHand) showModal('', `${label} 설치를 마치지 못했습니다.<br>인터넷 연결을 확인하고 다시 눌러 주세요.<br><a class="underline text-blue-700" href="${guide}" target="_blank" rel="noopener noreferrer">공식 설치 안내 보기</a>`, 'info');
}

// 공식 로그인 창을 띄우고 로그인할 때까지 3초마다 확인 (최대 3분). 로그인은 사용자가 직접 함
async function loginAi(id) {
    try { await postJson(`/api/ai/${id}/login`); }
    catch { return showToast('로그인 창을 열지 못했습니다.', 'error'); }
    showToast(`열린 창에서 ${AI_SUBS[id].label}에 로그인해 주세요.`);
    for (let n = 0; n < 60 && !aiStatus[id]?.logged_in; n++) { await waitSeconds(3); await checkAi(id); }
}

function escapeHtml(text) {
    return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ─────────────────────────────────────────────────────────────
// '프로그램 설정'을 누르면 뜨는 AI 연결 창 (웹에서는 내 API 키 칸만 보임)
// ─────────────────────────────────────────────────────────────
let aiDraft = { source: 'api', models: {}, effort: null }; // 창에서 고르는 중인 AI. [적용]을 눌러야 쓰임

function openAi() {
    aiDraft = { source: aiSource(), models: {}, effort: lsGet('ai_effort') };
    renderAi();
    document.getElementById('ai-dialog').showModal();
    if (DESKTOP) Object.keys(AI_SUBS).forEach(checkAi); // 그사이 로그인했거나 풀렸을 수 있음
}

function renderAi() {
    document.getElementById('ai-options').innerHTML = !DESKTOP ? '' : [...Object.entries(AI_SUBS).map(([id, s]) => [id, s.label]), ['api', 'Gemini API 키']].map(([id, label]) =>
        `<label><input type="radio" name="ai-source"${id === aiDraft.source ? ' checked' : ''} onchange="aiDraft.source = '${id}'; renderAiFields()">${label}<span id="ai-state-${id}">${id === 'api' && lsGet(LS_KEY) ? '<b>✔ 저장됨</b>' : ''}</span></label>`).join('');
    if (DESKTOP) Object.keys(AI_SUBS).forEach(renderAiState);
    renderAiFields();
}

// 연결 상태 한 칸만 새로 그림 (적던 API 키가 지워지지 않게 창 전체는 다시 그리지 않음)
function renderAiState(id) {
    const box = document.getElementById('ai-state-' + id), st = aiStatus[id];
    if (!box) return;
    box.innerHTML = !st ? '확인 중…' : st.logged_in ? '<b>✔ 연결됨</b>'
        : st.installed ? `<button type="button" onclick="event.preventDefault(); loginAi('${id}')">로그인</button>`
        : st.installing ? '설치 중…' : `<button type="button" onclick="event.preventDefault(); installAi('${id}')">설치하기</button>`;
    if (id === aiDraft.source) renderAiFields();
}

function renderAiFields() {
    const id = aiDraft.source, key = lsGet(LS_KEY);
    const option = (value, label, now) => `<option value="${escapeHtml(value)}"${value === now ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    let html;
    if (AI_SUBS[id]) {
        const model = aiModelOf(id, aiDraft.models[id] || undefined), models = aiStatus[id]?.models || [];
        const efforts = models.find(m => m[0] === model)?.[2] || Object.keys(AI_EFFORTS);
        html = `<div class="ai-pair">
            <label>AI 모델<select class="nice-select set-input" onchange="aiDraft.models['${id}'] = this.value; renderAiFields()">${(models.length ? models : [[model, aiModelName(id, model)]]).map(m => option(m[0], m[1], model)).join('')}</select></label>
            <label>추론 정도<select class="nice-select set-input" onchange="aiDraft.effort = this.value">${Object.keys(AI_EFFORTS).filter(e => efforts.includes(e)).map(e => option(e, AI_EFFORTS[e], aiEffortOf(id, model, aiDraft.effort))).join('')}</select></label>
        </div>
        <p class="set-hint">구독 중인 요금제 사용량이 차감됩니다. 적은 내용은 ${AI_SUBS[id].company}로 보내지니 학생 이름·학번은 넣지 마세요.</p>`;
    } else {
        html = `<label class="ai-key"><span>내 Gemini API 키 (<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">키 발급받기</a>)</span>
            <input id="set-newkey" class="set-input" type="password" autocomplete="off" placeholder="${key ? '새 키로 바꾸려면 붙여 넣기' : 'API 키 붙여 넣기'}" onkeydown="if(event.key==='Enter') applyAi()"></label>
        <p class="set-hint">적은 내용은 Google로 보내지니 학생 이름·학번은 넣지 마세요.</p>
        ${key ? `<div class="set-key"><span>${escapeHtml(maskKey(key))}</span><button type="button" class="set-del" aria-label="지우기" title="지우기" onclick="removeApiKey()"><i data-lucide="trash-2"></i></button></div>` : ''}`;
    }
    document.getElementById('ai-fields').innerHTML = html;
    lucide.createIcons();
}

const maskKey = key => key.slice(0, 4) + '…' + key.slice(-4);

async function removeApiKey() {
    if (!await showConfirm('API 키를 지우시겠습니까?', `${KEPT_IN}에 저장된 API 키를 삭제합니다.`, '키 삭제')) return;
    lsDel(LS_KEY);
    renderAi();
}

function applyAi() {
    const id = aiDraft.source;
    if (AI_SUBS[id]) {
        if (aiStatus[id] && !aiStatus[id].logged_in) return showToast(`${AI_SUBS[id].label} ${aiStatus[id].installed ? '로그인' : '설치'}부터 해 주세요.`, 'error');
        const model = aiModelOf(id, aiDraft.models[id] || undefined);
        lsSet('ai_model_' + id, model);
        lsSet('ai_effort', aiEffortOf(id, model, aiDraft.effort));
    } else {
        const newKey = document.getElementById('set-newkey').value.trim();
        if (newKey && (/[\s,]/.test(newKey) || newKey.length < 20)) return showToast('키 형식이 올바르지 않습니다. 띄어쓰기 없이 키 전체를 붙여 넣어 주세요.', 'error');
        if (!newKey && !lsGet(LS_KEY)) return showToast('API 키를 넣어 주세요.', 'error');
        if (newKey && !lsSet(LS_KEY, newKey)) return showModal('저장 실패', '이 브라우저에 저장하지 못했습니다.<br>시크릿 창이면 일반 창에서 열어 주세요.', 'error');
    }
    if (DESKTOP) lsSet('ai_source', id);
    document.getElementById('ai-dialog').close();
    showToast('적용했습니다. 이제 문장을 만들 수 있습니다.');
}

if (AI_SUBS[aiSource()]) checkAi(aiSource()); // 새 모델이 나왔는지 미리 확인
if (!DESKTOP) lsDel('sangdolite_model'); // 모델을 직접 고르던 때 저장한 값

// 휴대폰·태블릿: 버거 버튼으로 사이드바 서랍 열고 닫기
function toggleDrawer(open) {
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('drawer-backdrop').classList.toggle('open', open);
}

function setWorkVisible(show) {
    ['work-main', 'work-result'].forEach(id => document.getElementById(id).classList.toggle('hidden-element', !show));
    document.querySelectorAll('.check-part').forEach(el => el.classList.add('hidden-element'));
}
