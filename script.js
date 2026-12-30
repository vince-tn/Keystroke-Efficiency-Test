//the keystrokes count inside the json file refers to the minimum number of keystrokes needed to accomplish the task with 100% score.

const startButton = document.getElementById('startButton');
const instruction = document.getElementById('instruction');
const countHere = document.getElementById('countHere');
const countDetail = document.getElementById('countDetail');
const modal = document.getElementById('openModal');
const closeBtn = document.getElementById('closeModal');
const retryBtn = document.getElementById('retryButton');
const nextBtn = document.getElementById('nextButton');
const inputEdit = document.getElementById('inputEdit');
const inputTarget = document.getElementById('inputTarget');
const keys = document.getElementById('keys');
const keyCount = document.getElementById('keyCount');
const pad = document.getElementById('pad');
const phoneKeyboard = document.getElementById('phoneKeyboard');
const welcomeText = instruction.innerHTML;
const touchOnly = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
const editorSource = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs';
const modifiers = ['Control', 'Shift', 'Alt', 'Meta'];
const keyNames = {
    Control: 'Ctrl', Meta: 'Cmd', Escape: 'Esc', Backspace: 'Bksp', Delete: 'Del', ' ': 'Space',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'PgUp', PageDown: 'PgDn',
    CapsLock: 'Caps', Unidentified: '?', Process: '?', Dead: '?'
};

let textArea;
let counter = 0;
let attempts = 0;
let challenges = [];
let challenge = null;
let isSolved = false;
let targetLines = [];

function getRandomChallenge(difficulty) {
    const filtered = challenges.filter(c => c.difficulty === difficulty && c !== challenge);
    return filtered[Math.floor(Math.random() * filtered.length)];
}

function placeCursorAtEnd(editor) {
    const model = editor.getModel();
    const lineCount = model.getLineCount();
    const lastLineLength = model.getLineMaxColumn(lineCount);
    editor.setPosition({ lineNumber: lineCount, column: lastLineLength });
    editor.focus();
}

function normalizeCode(str) {
    return str.replace(/\r\n/g, '\n').replace(/\t/g, '    ');
}

function showKeyCount() {
    const best = challenge.keystrokes;
    keyCount.textContent = `${counter} ${counter === 1 ? 'keystroke' : 'keystrokes'}, best is ${best}`;
}

function addSlots(amount) {
    while (keys.children.length < Math.min(amount, challenge.keystrokes)) {
        const slot = document.createElement('span');
        slot.className = 'slot';
        keys.append(slot);
    }
}

function dropKey(name, order) {
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = keyNames[name] || (name.length === 1 ? name.toUpperCase() : name);

    if (order <= challenge.keystrokes) {
        addSlots(order + 3);
        keys.children[order - 1].append(key);
        return;
    }
    key.classList.add('over');
    keys.append(key);
    if (keys.children.length > 40) keys.children[0].remove();
}

async function showTarget(text) {
    const code = normalizeCode(text);
    const colored = await monaco.editor.colorize(code, 'javascript', { tabSize: 4 });
    const lines = colored.split('<br/>').slice(0, code.split('\n').length);
    inputTarget.innerHTML = lines.map(line => `<div class="line">${line || ' '}</div>`).join('');
    targetLines = code.split('\n');
    markLines();
}

function markLines(text = normalizeCode(textArea.getValue())) {
    const lines = challenge ? text.split('\n') : [];
    targetLines.forEach((line, i) => {
        inputTarget.children[i]?.classList.toggle('match', lines[i] === line);
    });
}

function resetChallenge() {
    counter = 0;
    isSolved = false;
    attempts++;
    textArea.updateOptions({ readOnly: false });
    textArea.setValue(challenge.editable);
    keys.replaceChildren();
    addSlots(8);
    showKeyCount();
    placeCursorAtEnd(textArea);
}

function beginChallenge(nextChallenge) {
    challenge = nextChallenge;
    document.body.classList.add('playing');
    startButton.textContent = 'Stop';
    startButton.classList.add('stop');
    instruction.innerHTML = `<b>${challenge.instruction}</b><br>${touchOnly ? 'Tapping' : 'Clicking'} inside your text restarts the challenge.`;
    pad.hidden = !touchOnly;
    releasePad();
    freezeRain();
    showTarget(challenge.target);
    resetChallenge();
    if (touchOnly) instruction.scrollIntoView({ block: 'start' });
}

function endChallenge() {
    challenge = null;
    counter = 0;
    isSolved = false;
    attempts++;
    document.body.classList.remove('playing');
    startButton.innerHTML = touchOnly ? 'Start Challenge' : 'Start Challenge <span class="shortcut">K</span>';
    startButton.classList.remove('stop');
    instruction.innerHTML = welcomeText;
    pad.hidden = true;
    if (isFrozen) resumeRain();
    keys.replaceChildren();
    keyCount.textContent = '';
    targetLines = [];
    textArea.setValue('/* Text to Edit */');
    textArea.updateOptions({ readOnly: true });
    showTarget('/* Target Text */');
}

function startSelected() {
    const selected = document.querySelector('input[name="difficulty"]:checked').value;
    beginChallenge(getRandomChallenge(selected));
}

function countUp(score) {
    const start = performance.now();
    const step = now => {
        const progress = Math.min((now - start) / 600, 1);
        countHere.textContent = `Score: ${Math.round(score * (1 - (1 - progress) ** 3))}%`;
        if (progress < 1 && modal.open) requestAnimationFrame(step);
    };
    step(start);
}

function showScore() {
    if (!isSolved || modal.open) return;
    const score = counter <= challenge.keystrokes
        ? 100
        : Math.round((challenge.keystrokes / counter) * 100);

    countDetail.textContent = `You used ${counter} ${counter === 1 ? 'keystroke' : 'keystrokes'}. The best is ${challenge.keystrokes}.`;
    modal.showModal();
    countUp(score);
}

function compareText() {
    if (!challenge || isSolved) return;
    const text = normalizeCode(textArea.getValue());
    const attempt = attempts;
    afterPaint(() => {
        if (attempt === attempts) markLines(text);
    });
    if (text === normalizeCode(challenge.target)) {
        isSolved = true;
        textArea.updateOptions({ readOnly: true });
        liftRain();
        setTimeout(showScore, 450);
    }
}

function countKey(event) {
    if (!challenge || isSolved) return;
    const { key, repeat } = event.browserEvent;
    if (repeat && modifiers.includes(key)) return;
    counter++;
    const order = counter;
    const attempt = attempts;
    afterPaint(() => {
        if (attempt !== attempts) return;
        dropKey(key || '?', order);
        showKeyCount();
    });
}

function restartOnClick(event) {
    if (!challenge) return;
    event.stopPropagation();
    if (event.type === 'touchstart') return;
    event.preventDefault();
    if (event.type === 'click' && !isSolved) resetChallenge();
}

const heldKeys = new Set();
const padCodes = {
    Control: 17, Shift: 16, Alt: 18, Tab: 9, Backspace: 8, Home: 36, End: 35,
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, d: 68, l: 76, '/': 191
};
const isApple = /Mac|iPhone|iPad/.test(navigator.userAgent);

function releasePad() {
    heldKeys.clear();
    pad.querySelectorAll('.held').forEach(button => button.classList.remove('held'));
}

function sendKey(key) {
    const control = heldKeys.has('Control');
    const event = new KeyboardEvent('keydown', {
        key,
        code: key.length === 1 && key !== '/' ? `Key${key.toUpperCase()}` : key === '/' ? 'Slash' : key,
        ctrlKey: control && !isApple,
        metaKey: control && isApple,
        shiftKey: heldKeys.has('Shift'),
        altKey: heldKeys.has('Alt'),
        bubbles: true,
        cancelable: true
    });
    Object.defineProperty(event, 'keyCode', { value: padCodes[key] });
    textArea.focus();
    inputEdit.querySelector('textarea').dispatchEvent(event);

    if (control || heldKeys.has('Alt') || event.defaultPrevented) return;
    if (key === 'Enter') textArea.trigger('keyboard', 'type', { text: '\n' });
    if (key.length === 1) {
        textArea.trigger('keyboard', 'type', { text: heldKeys.has('Shift') && key !== '/' ? key.toUpperCase() : key });
    }
}

function setPhoneKeyboard(isShown) {
    const input = inputEdit.querySelector('textarea');
    input.inputMode = isShown ? 'text' : 'none';
    phoneKeyboard.classList.toggle('held', isShown);
    input.blur();
    textArea.focus();
}

pad.addEventListener('mousedown', event => event.preventDefault());
pad.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !challenge || isSolved) return;
    if (button === phoneKeyboard) {
        setPhoneKeyboard(!phoneKeyboard.classList.contains('held'));
        return;
    }
    const key = button.dataset.key;
    if (modifiers.includes(key)) {
        const isHeld = button.classList.toggle('held');
        if (!isHeld) {
            heldKeys.delete(key);
            return;
        }
        heldKeys.add(key);
    }
    sendKey(key);
});

['pointerdown', 'mousedown', 'touchstart', 'contextmenu', 'click'].forEach(type => {
    inputEdit.addEventListener(type, restartOnClick, true);
});

startButton.addEventListener('click', () => {
    if (challenge) endChallenge();
    else startSelected();
});

document.addEventListener('keydown', event => {
    if (challenge || startButton.disabled || event.repeat || event.key.toLowerCase() !== 'k') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    startSelected();
}, true);

closeBtn.addEventListener('click', () => {
    modal.close();
    endChallenge();
    startButton.focus();
});

retryBtn.addEventListener('click', () => {
    modal.close();
    beginChallenge(challenge);
});

nextBtn.addEventListener('click', () => {
    modal.close();
    startSelected();
});

modal.addEventListener('cancel', event => {
    event.preventDefault();
    closeBtn.click();
});

function loadEditor() {
    return new Promise((resolve, reject) => {
        if (!window.require) {
            reject(new Error('The editor script did not load'));
            return;
        }
        require.config({ paths: { vs: editorSource } });
        require(['vs/editor/editor.main'], resolve, reject);
    });
}

Promise.all([
    fetch('challenges.json').then(res => res.json()),
    loadEditor()
]).then(([data]) => {
    challenges = data;
    inputEdit.replaceChildren();

    monaco.languages.typescript.javascriptDefaults.setModeConfiguration({});
    monaco.editor.defineTheme('keystroke', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
            'editor.background': '#0b2a20',
            'editorLineNumber.foreground': '#5f8a73',
            'editorLineNumber.activeForeground': '#f7f4ec',
            'editorCursor.foreground': '#c5f5c2',
            'editor.selectionBackground': '#2f7a50'
        }
    });

    textArea = monaco.editor.create(inputEdit, {
        value: '',
        language: 'javascript',
        theme: 'keystroke',
        automaticLayout: true,
        fontSize: window.innerWidth < 700 ? 14 : 19,
        lineHeight: window.innerWidth < 700 ? 20 : 26,
        fontFamily: "Consolas, 'Courier New', monospace",
        padding: { top: 6, bottom: 6 },
        lineNumbersMinChars: 3,
        folding: false,
        glyphMargin: false,
        scrollBeyondLastLine: false,
        overviewRulerLanes: 0,
        renderLineHighlight: 'none',
        quickSuggestions: false,
        suggestOnTriggerCharacters: false,
        parameterHints: { enabled: false },
        dropIntoEditor: { enabled: false },
        readOnlyMessage: { value: 'Start the challenge to edit this text.' },
        ariaLabel: 'Your text',
        minimap: { enabled: false }
    });

    if (touchOnly) inputEdit.querySelector('textarea').inputMode = 'none';
    textArea.onKeyDown(countKey);
    textArea.onDidChangeModelContent(compareText);
    startButton.disabled = false;
    endChallenge();
}).catch(err => {
    console.error('Error loading the challenge:', err);
    inputEdit.innerHTML = '<p class="loading">The editor could not load. Check your connection, then refresh the page.</p>';
});
