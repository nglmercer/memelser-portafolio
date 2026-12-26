const byId = (name) => document.getElementById(`camino-${name}`);
const slider = byId('slider');
const date = byId('date');
const previous = byId('prev');
const next = byId('next');
const go = byId('go');
const status = byId('status');
const summaryDay = byId('summary-day');

if (window.matchMedia('(max-width: 640px), (max-height: 540px)').matches) {
  summaryDay.closest('details').open = false;
}

const dateFormatter = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' });
const format = (value) => dateFormatter.format(new Date(value));
const number = (value) => value.toLocaleString('es-PE');
const response = await fetch(new URL(`camino-stops.json${new URL(import.meta.url).search}`, import.meta.url));
if (!response.ok) {
  status.textContent = 'No se pudo cargar la ruta de fechas.';
  throw new Error(`Camino dates returned HTTP ${response.status}`);
}

const stops = await response.json();
const indexByDate = new Map(stops.map((stop, index) => [stop.date, index]));
const deepLink = indexByDate.get(new URL(location.href).searchParams.get('date'));
let selected = deepLink ?? 0;
let ready = false;
let pending = null;
let current = -1;
let initialJump = deepLink !== undefined;

slider.max = stops.length;
date.min = stops[0].date;
date.max = stops.at(-1).date;

function drawSelection() {
  const stop = stops[selected];
  slider.value = selected + 1;
  slider.setAttribute('aria-valuetext', `${format(stop.date)}, ${number(stop.count)} aportes`);
  date.value = stop.date;
  byId('day').textContent = `Día ${selected + 1} de ${stops.length}`;
  byId('count').textContent = `${number(stop.count)} ${stop.count === 1 ? 'aporte' : 'aportes'}`;
  byId('streak').textContent = stop.streak ? `Racha de ${stop.streak} ${stop.streak === 1 ? 'día' : 'días'}` : '';
  slider.disabled = false;
  date.disabled = false;
  previous.disabled = selected === 0;
  next.disabled = selected === stops.length - 1;
  go.disabled = !ready;

  const prs = byId('prs');
  prs.hidden = !stop.prs.length;
  prs.replaceChildren(...stop.prs.map((pr) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = pr.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${pr.repo} #${pr.number}`;
    link.title = pr.title;
    item.append(link);
    return item;
  }));
}

function select(index) {
  if (index < 0 || index >= stops.length) return;
  selected = index;
  drawSelection();
}

function jump(index) {
  if (!ready) return;
  const stop = stops[index];
  if (typeof window.horizon?.horizon_camino_jump !== 'function') {
    status.textContent = 'Esta compilación de Horizon no admite viajes por fecha.';
    go.disabled = true;
    return;
  }
  if (window.matchMedia('(any-pointer: fine)').matches) {
    document.querySelector('canvas')?.focus({ preventScroll: true });
  }
  if (!window.horizon.horizon_camino_jump(stop.x, stop.y, stop.z, stop.yaw)) {
    status.textContent = 'Horizon rechazó el destino. Elige otra fecha.';
    return;
  }
  pending = { index, until: performance.now() + 20_000 };
  status.textContent = `Viajando al ${format(stop.date)}…`;
}

function showCurrentDay(index) {
  current = index;
  summaryDay.textContent = `Día ${index + 1}`;
  status.textContent = `Estás en el día ${index + 1}.`;
}

function trackWalk([x, y, z]) {
  let nearest = -1;
  let closest = 81;
  for (const [index, stop] of stops.entries()) {
    if (Math.abs(y - stop.y) > 3) continue;
    const distance = (x - stop.x) ** 2 + (z - stop.z) ** 2;
    if (distance < closest) {
      nearest = index;
      closest = distance;
    }
  }
  if (nearest >= 0 && nearest !== current) {
    showCurrentDay(nearest);
  }
}

function updatePosition() {
  if (document.hidden) return;
  let position;
  try {
    position = JSON.parse(window.horizon?.horizon_status?.() || '{}').position;
  } catch {
    return;
  }
  if (!position) return;
  if (!ready) {
    ready = true;
    drawSelection();
    status.textContent = 'Elige una fecha para viajar.';
  }
  if (initialJump) {
    initialJump = false;
    jump(selected);
  }
  if (!pending) {
    trackWalk(position);
    return;
  }

  const stop = stops[pending.index];
  if (Math.abs(position[0] - stop.x) < 0.8 && Math.abs(position[1] - stop.y) < 1.5 && Math.abs(position[2] - stop.z) < 0.8) {
    const url = new URL(location.href);
    url.searchParams.set('date', stop.date);
    history.replaceState(null, '', url);
    showCurrentDay(pending.index);
    pending = null;
  } else if (performance.now() > pending.until) {
    pending = null;
    status.textContent = 'El viaje tardó más de lo esperado. Puedes intentarlo otra vez.';
  }
}

slider.addEventListener('input', () => select(Number(slider.value) - 1));
date.addEventListener('change', () => {
  const index = indexByDate.get(date.value);
  if (index === undefined) {
    date.value = stops[selected].date;
    status.textContent = 'Elige una fecha dentro del periodo del camino.';
    return;
  }
  select(index);
});
previous.addEventListener('click', () => select(selected - 1));
next.addEventListener('click', () => select(selected + 1));
go.addEventListener('click', () => jump(selected));
drawSelection();
setInterval(updatePosition, 200);
