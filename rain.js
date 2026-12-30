const rain = document.getElementById('rain');
const stillRain = window.matchMedia('(prefers-reduced-motion: reduce)');
const streakKinds = ['', 'pale', 'neon'];

let falls = [];
let drops = [];
let rainWidth = 0;
let paceTimer = 0;
let isFrozen = false;
let isCalm = false;
let slowBursts = 0;
let typingDelays = [];
let waiting = [];

function afterPaint(work) {
    waiting.push(work);
    if (waiting.length > 1) return;
    requestAnimationFrame(() => setTimeout(() => {
        const ready = waiting;
        waiting = [];
        ready.forEach(run => run());
    }));
}

function createStreak(kind) {
    const streak = document.createElement('i');
    streak.className = `streak ${kind}`;
    return streak;
}

function createSheet(depth, amount) {
    const sheet = document.createElement('div');
    sheet.className = 'sheet';

    for (let i = 0; i < amount; i++) {
        const streak = createStreak(streakKinds[Math.floor(Math.random() * streakKinds.length)]);
        const top = Math.random() * 50;
        streak.style.left = `${(i + Math.random()) / amount * 100}%`;
        streak.style.top = `${top}%`;
        streak.style.height = `${40 + (depth + Math.random()) * 85}px`;
        streak.style.opacity = 0.25 + depth * 0.25 + Math.random() * 0.1;
        const twin = streak.cloneNode();
        twin.style.top = `${top + 50}%`;
        sheet.append(streak, twin);
    }
    return sheet;
}

function fillRain() {
    if (rainWidth === window.innerWidth) return;
    rainWidth = window.innerWidth;
    const amount = Math.min(16, Math.max(5, Math.round(rainWidth / 85)));
    const sheets = [0, 1, 2].map(depth => createSheet(depth, amount));
    drops = Array.from({ length: 4 }, () => ({ element: createStreak('pale fast'), busy: false }));
    rain.replaceChildren(...sheets, ...drops.map(drop => drop.element));

    falls = stillRain.matches ? [] : sheets.map((sheet, depth) => {
        const fall = sheet.animate(
            { transform: ['translateY(-50%)', 'translateY(0)'] },
            { duration: [19000, 12000, 7500][depth], iterations: Infinity }
        );
        fall.currentTime = 1000000;
        return fall;
    });
    if (isFrozen) freezeRain();
}

function dropStreak(x = Math.random() * window.innerWidth, y = 0) {
    if (stillRain.matches || isCalm) return;
    const streak = drops.find(drop => !drop.busy);
    if (!streak) return;
    streak.busy = true;
    streak.element.style.left = `${x}px`;
    streak.element.animate(
        { opacity: [1, 1], transform: [`translateY(${y - 210}px) scaleY(0.2)`, 'translateY(100vh) scaleY(1)'] },
        { duration: 750, easing: 'cubic-bezier(0.4, 0, 0.9, 0.7)' }
    ).onfinish = () => {
        streak.busy = false;
    };
}

function watchTyping(delay) {
    if (isCalm) return;
    typingDelays.push(delay);
    if (typingDelays.length < 6) return;
    const middle = typingDelays.sort((a, b) => a - b)[3];
    typingDelays = [];
    slowBursts = middle > 36 ? slowBursts + 1 : 0;
    isCalm = slowBursts === 2;
    document.body.classList.toggle('calm', isCalm);
}

function setPace(pace) {
    clearTimeout(paceTimer);
    rain.classList.toggle('lifting', pace < 0);
    falls.forEach(fall => {
        fall.play();
        fall.updatePlaybackRate(pace);
    });
}

function freezeRain() {
    isFrozen = true;
    setPace(0.2);
    paceTimer = setTimeout(() => falls.forEach(fall => fall.pause()), 350);
}

function resumeRain() {
    isFrozen = false;
    setPace(1);
}

function liftRain() {
    isFrozen = false;
    setPace(-9);
    paceTimer = setTimeout(resumeRain, 1300);
}

function restartRain() {
    rainWidth = 0;
    fillRain();
}

fillRain();
window.addEventListener('resize', fillRain);
stillRain.addEventListener('change', restartRain);

const title = document.getElementById('title');

if (title) {
    const words = title.textContent.split(' ');
    title.textContent = '';
    words.forEach(word => {
        const wordElement = document.createElement('span');
        wordElement.className = 'word';
        wordElement.setAttribute('aria-hidden', 'true');
        for (const letter of word) {
            const key = document.createElement('span');
            const face = document.createElement('b');
            key.className = 'letter';
            key.dataset.letter = letter;
            face.textContent = letter;
            key.append(face);
            wordElement.append(key);
        }
        title.append(wordElement, ' ');
    });
}

const letters = title ? [...title.querySelectorAll('.letter')] : [];
const keycaps = [...document.querySelectorAll('kbd')];

const letterPlaces = new Map();
const caret = document.createElement('span');
let typedLetters = stillRain.matches ? letters.length : 0;

function moveCaret() {
    const letter = letters[Math.max(typedLetters - 1, 0)];
    if (!letter) return;
    const x = letter.offsetLeft + (typedLetters ? letter.offsetWidth : 0);
    caret.style.transform = `translate(${x}px, ${letter.offsetTop}px)`;
}

function typeTitle() {
    if (typedLetters === letters.length) {
        title.classList.remove('typing');
        return;
    }
    const letter = letters[typedLetters++];
    letter.classList.add('typed');
    moveCaret();
    const isWordEnd = !letter.nextElementSibling;
    setTimeout(typeTitle, isWordEnd ? 190 : 45 + Math.random() * 45);
}

if (title) {
    caret.className = 'caret';
    caret.setAttribute('aria-hidden', 'true');
    title.append(caret);
    if (!stillRain.matches) {
        title.classList.add('typing');
        setTimeout(typeTitle, 300);
    }
}

function findLetters() {
    letters.forEach(letter => {
        const box = letter.getBoundingClientRect();
        letterPlaces.set(letter, { x: box.left + box.width / 2, y: box.bottom + window.scrollY });
    });
    moveCaret();
}

findLetters();
document.fonts.ready.then(findLetters);
window.addEventListener('resize', findLetters);

function pressMatching(key, isDown) {
    const name = key.length === 1 ? key.toUpperCase() : key;
    for (const letter of letters) {
        if (letter.dataset.letter === name) letter.classList.toggle('pressed', isDown);
    }
    for (const keycap of keycaps) {
        if (keycap.dataset.key === name) keycap.classList.toggle('pressed', isDown);
    }
}

function releaseAll() {
    [...letters, ...keycaps].forEach(key => key.classList.remove('pressed'));
}

function showPress(key) {
    pressMatching(key, true);
    const matches = letters.filter(letter => letter.dataset.letter === key.toUpperCase());
    if (!matches.length) {
        dropStreak();
        return;
    }
    const place = letterPlaces.get(matches[Math.floor(Math.random() * matches.length)]);
    dropStreak(place.x, place.y - window.scrollY);
}

function showRelease(key) {
    if (key === 'Shift' || key === 'Meta') releaseAll();
    else pressMatching(key, false);
}

document.addEventListener('keydown', event => {
    const { key, repeat, isTrusted, timeStamp } = event;
    if (repeat || !key) return;
    afterPaint(() => {
        watchTyping(performance.now() - timeStamp);
        showPress(key);
    });
    if (!isTrusted) setTimeout(showRelease, 150, key);
}, true);

document.addEventListener('keyup', event => {
    if (event.key) setTimeout(showRelease, 90, event.key);
}, true);

window.addEventListener('blur', releaseAll);
