const figure = document.querySelector('#collectives');
const fabricImage = figure.querySelector('#fabric-image');
const fabricNote = figure.querySelector('#fabric-note');
const modeButtons = [...figure.querySelectorAll('[data-mode]')];
const playback = figure.querySelector('#playback');
const playbackLabel = figure.querySelector('#playback-label');
const routeLayer = figure.querySelector('#flow-routes');
const badges = [...figure.querySelectorAll('.value-chip text')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const svgNS = 'http://www.w3.org/2000/svg';
const viewDuration = 5000;

// Cables 1-4 follow the ring from the back to the right, front, and left server.
// A negative cable number sends data in the opposite direction.
const ring = [1, 2, 3, 4];
const views = [
  { id: 'up', mode: 'up', title: 'Inside each server', file: 'fabric-up.webp',
    description: 'Each of the four servers has its own mint chip-to-chip paths. The active links and transfer rates differ across servers.',
    stages: [{ edges: [] }] },
  { id: 'out', mode: 'out', title: 'Between servers', file: 'fabric-out.webp',
    description: 'Blue links connect the network ports of four separate servers.',
    stages: [{ edges: ring }] },
  { id: 'broadcast', mode: 'collectives', title: 'Broadcast', file: 'fabric-collective.webp',
    description: 'Broadcast copies the value X from the back server to all peers.',
    stages: [
      { edges: [1, -4], values: ['X', '-', '-', '-'] },
      { edges: [2], values: ['X', 'X', '-', 'X'] },
      { edges: [], values: ['X', 'X', 'X', 'X'] }
    ] },
  { id: 'gather', mode: 'collectives', title: 'Ring AllGather', file: 'fabric-collective.webp',
    description: 'Blocks A, B, C and D travel clockwise until all four servers hold every block.',
    stages: [
      { edges: ring, values: ['A', 'B', 'C', 'D'] },
      { edges: ring, values: ['AD', 'AB', 'BC', 'CD'] },
      { edges: ring, values: ['ACD', 'ABD', 'ABC', 'BCD'] },
      { edges: [], values: ['ABCD', 'ABCD', 'ABCD', 'ABCD'] }
    ] },
  { id: 'reduce', mode: 'collectives', title: 'AllReduce', file: 'fabric-collective.webp',
    description: 'A tree adds 1, 2, 3 and 4, then broadcasts the total of 10 to every server.',
    stages: [
      { edges: [-2], values: ['1', '2', '3', '4'] },
      { edges: [-1, 4], values: ['1', '5', '3', '4'] },
      { edges: [1, -4], values: ['10', '5', '3', '4'] },
      { edges: [2], values: ['10', '10', '3', '10'] },
      { edges: [], values: ['10', '10', '10', '10'] }
    ] }
];

let index = 0;
let stage = 0;
let paused = reducedMotion.matches;
let timer;
let dueAt = 0;
let remaining = viewDuration;

function cableUse(edge, className) {
  const shape = document.createElementNS(svgNS, 'use');
  shape.setAttribute('href', '#cable-' + Math.abs(edge) + (edge > 0 ? 'f' : 'r'));
  shape.setAttribute('class', className);
  return shape;
}

function renderStage() {
  const view = views[index];
  const frame = view.stages[stage];
  const segments = document.createDocumentFragment();
  for (const edge of frame.edges) {
    segments.append(cableUse(edge, 'link-shadow'), cableUse(edge, 'link-base'), cableUse(edge, 'link-flow'));
  }
  routeLayer.replaceChildren(segments);
  badges.forEach((badge, i) => { badge.textContent = frame.values?.[i] ?? ''; });
}

function renderView() {
  const view = views[index];
  figure.dataset.view = view.id;
  figure.dataset.active = view.mode;
  fabricImage.setAttribute('src', 'assets/' + view.file);
  fabricImage.alt = view.description;
  fabricNote.textContent = view.title;
  for (const button of modeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === view.mode));
  }
  renderStage();
}

function suspendTimer() {
  if (timer !== undefined) {
    clearTimeout(timer);
    timer = undefined;
    remaining = Math.max(0, dueAt - performance.now());
  }
}

function schedule() {
  if (paused || document.hidden) return;
  dueAt = performance.now() + remaining;
  timer = setTimeout(() => {
    timer = undefined;
    if (stage + 1 === views[index].stages.length) {
      selectView(index + 1);
    } else {
      stage += 1;
      renderStage();
      remaining = viewDuration / views[index].stages.length;
      schedule();
    }
  }, remaining);
}

function selectView(next) {
  suspendTimer();
  index = (next + views.length) % views.length;
  stage = 0;
  renderView();
  remaining = viewDuration / views[index].stages.length;
  schedule();
}

function setPaused(value) {
  suspendTimer();
  paused = value;
  figure.dataset.paused = String(value);
  playback.dataset.paused = String(value);
  playbackLabel.textContent = value ? 'Play' : 'Pause';
  playback.setAttribute('aria-label', value ? 'Play automatic cycling' : 'Pause automatic cycling');
  schedule();
}

for (const button of modeButtons) {
  button.addEventListener('click', () => selectView(views.findIndex(view => view.mode === button.dataset.mode)));
}
figure.querySelector('#previous-view').addEventListener('click', () => selectView(index - 1));
figure.querySelector('#next-view').addEventListener('click', () => selectView(index + 1));
playback.addEventListener('click', () => setPaused(!paused));
document.addEventListener('visibilitychange', () => {
  suspendTimer();
  schedule();
});
reducedMotion.addEventListener('change', event => setPaused(event.matches));
function openLinkedView() {
  if (location.hash === '#collectives') selectView(views.findIndex(view => view.mode === 'collectives'));
}
window.addEventListener('hashchange', openLinkedView);
for (const file of new Set(views.map(view => view.file))) {
  const image = new Image();
  image.src = 'assets/' + file;
}
renderView();
openLinkedView();
setPaused(paused);

const menu = document.querySelector('#menu-button');
const navigation = document.querySelector('#main-nav');
function setMenu(open) {
  navigation.classList.toggle('is-open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') === 'false'));
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menu.focus();
  }
});
window.matchMedia('(min-width: 1101px)').addEventListener('change', () => setMenu(false));

const topicToggle = document.querySelector('#toggle-topics');
const topicList = document.querySelector('#topic-list');
const topics = [...topicList.querySelectorAll('details')];

function allTopicsOpen() {
  return topics.every(topic => topic.open);
}

function syncTopicToggle() {
  const expanded = allTopicsOpen();
  topicToggle.textContent = expanded ? 'Collapse all' : 'Expand all';
  topicToggle.setAttribute('aria-expanded', String(expanded));
}

topicToggle.addEventListener('click', () => {
  const expand = !allTopicsOpen();
  topics.forEach(topic => { topic.open = expand; });
  syncTopicToggle();
});
topicList.addEventListener('toggle', syncTopicToggle, true);
syncTopicToggle();
topicToggle.hidden = false;

const deadlineClock = document.querySelector('#deadline-clock');
const deadlineTime = Date.parse(document.querySelector('#paper-deadline').dateTime);
const clockDigits = deadlineClock.querySelectorAll('b');

function updateDeadlineClock() {
  const remaining = Math.ceil((deadlineTime - Date.now()) / 1000);
  if (!(remaining > 0)) {
    deadlineClock.hidden = true;
    return;
  }
  const units = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24,
    Math.floor(remaining / 60) % 60, remaining % 60];
  clockDigits.forEach((element, index) => {
    const digits = String(units[index]).padStart(2, '0');
    if (element.textContent !== digits) element.textContent = digits;
  });
  deadlineClock.hidden = false;
  window.setTimeout(updateDeadlineClock, 1000 - Date.now() % 1000);
}
updateDeadlineClock();
