import {
  moonPhase,
  nextNewMoon,
  nextFullMoon,
  terminatorPath,
  formatDateLocal,
  formatPercent,
  formatDays,
  monthGrid,
} from "./phase.js";

const els = {
  moonLit: document.getElementById("moon-lit"),
  moonDark: document.getElementById("moon-dark"),
  phaseName: document.getElementById("phase-name"),
  phaseEmoji: document.getElementById("phase-emoji"),
  infoDate: document.getElementById("info-date"),
  infoAge: document.getElementById("info-age"),
  infoIllum: document.getElementById("info-illum"),
  infoPhase: document.getElementById("info-phase"),
  infoDirection: document.getElementById("info-direction"),
  nextNew: document.getElementById("next-new"),
  nextFull: document.getElementById("next-full"),
  datetime: document.getElementById("datetime-input"),
  nowBtn: document.getElementById("now-btn"),
  prevBtn: document.getElementById("prev-btn"),
  nextBtn: document.getElementById("next-btn"),
  prevWeek: document.getElementById("prev-week"),
  nextWeek: document.getElementById("next-week"),
  calLabel: document.getElementById("cal-label"),
  calPrev: document.getElementById("cal-prev"),
  calNext: document.getElementById("cal-next"),
  calGrid: document.getElementById("calendar-grid"),
};

const MONTH_LABEL_JA = [
  "1 月", "2 月", "3 月", "4 月", "5 月", "6 月",
  "7 月", "8 月", "9 月", "10 月", "11 月", "12 月",
];

const state = {
  current: new Date(),
  view: new Date(),
};

function toLocalInputValue(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function fromLocalInputValue(value) {
  // <input type="datetime-local"> returns "YYYY-MM-DDTHH:MM" in local time.
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
}

function renderMoon(info) {
  const path = terminatorPath(info.phase, 100);
  els.moonLit.setAttribute("d", path);
}

function renderInfo(info, date) {
  els.phaseName.textContent = info.name;
  els.phaseEmoji.textContent = info.emoji;
  els.infoDate.textContent = formatDateLocal(date);
  els.infoAge.textContent = formatDays(info.age);
  els.infoIllum.textContent = formatPercent(info.illumination);
  els.infoPhase.textContent = info.phase.toFixed(4);
  els.infoDirection.textContent = info.waxing ? "満ちる (waxing)" : "欠ける (waning)";
}

function renderUpcoming(date) {
  els.nextNew.textContent = formatDateLocal(nextNewMoon(date));
  els.nextFull.textContent = formatDateLocal(nextFullMoon(date));
}

function renderCalendar() {
  const y = state.view.getFullYear();
  const m = state.view.getMonth() + 1;
  els.calLabel.textContent = `${y} ${MONTH_LABEL_JA[m - 1]}`;
  const grid = monthGrid(y, m);
  els.calGrid.innerHTML = "";
  for (const cell of grid.cells) {
    const div = document.createElement("button");
    div.type = "button";
    div.className = "day-cell" + (cell.inMonth ? " in-month" : " adjacent");
    if (sameLocalDay(cell.date, state.current)) div.classList.add("selected");
    const dayLabel = document.createElement("div");
    dayLabel.className = "day-num";
    dayLabel.textContent = String(cell.day);
    div.appendChild(dayLabel);
    const svg = makeMoonGlyph(cell.phase.phase);
    div.appendChild(svg);
    div.addEventListener("click", () => {
      const nd = new Date(cell.date.getFullYear(), cell.date.getMonth(), cell.date.getDate(),
                          state.current.getHours(), state.current.getMinutes());
      state.current = nd;
      state.view = new Date(nd);
      els.datetime.value = toLocalInputValue(nd);
      renderAll();
    });
    els.calGrid.appendChild(div);
  }
}

function sameLocalDay(a, b) {
  return a.getFullYear() === b.getFullYear()
      && a.getMonth() === b.getMonth()
      && a.getDate() === b.getDate();
}

function makeMoonGlyph(phase) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "-15 -15 30 30");
  const dark = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  dark.setAttribute("cx", "0");
  dark.setAttribute("cy", "0");
  dark.setAttribute("r", "14");
  dark.setAttribute("fill", "#1c1d25");
  svg.appendChild(dark);
  const lit = document.createElementNS("http://www.w3.org/2000/svg", "path");
  lit.setAttribute("d", terminatorPath(phase, 14));
  lit.setAttribute("fill", "#f3e8b8");
  svg.appendChild(lit);
  const border = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  border.setAttribute("cx", "0");
  border.setAttribute("cy", "0");
  border.setAttribute("r", "14");
  border.setAttribute("fill", "none");
  border.setAttribute("stroke", "#3a3a44");
  border.setAttribute("stroke-width", "0.5");
  svg.appendChild(border);
  return svg;
}

function renderAll() {
  const info = moonPhase(state.current);
  renderMoon(info);
  renderInfo(info, state.current);
  renderUpcoming(state.current);
  renderCalendar();
}

function offsetCurrent(deltaMs) {
  state.current = new Date(state.current.getTime() + deltaMs);
  state.view = new Date(state.current);
  els.datetime.value = toLocalInputValue(state.current);
  renderAll();
}

function offsetView(deltaMonths) {
  const v = new Date(state.view);
  v.setDate(1);
  v.setMonth(v.getMonth() + deltaMonths);
  state.view = v;
  renderCalendar();
}

els.datetime.addEventListener("input", () => {
  const parsed = fromLocalInputValue(els.datetime.value);
  if (parsed) {
    state.current = parsed;
    state.view = new Date(parsed);
    renderAll();
  }
});

els.nowBtn.addEventListener("click", () => {
  state.current = new Date();
  state.view = new Date(state.current);
  els.datetime.value = toLocalInputValue(state.current);
  renderAll();
});
els.prevBtn.addEventListener("click", () => offsetCurrent(-86400000));
els.nextBtn.addEventListener("click", () => offsetCurrent(+86400000));
els.prevWeek.addEventListener("click", () => offsetCurrent(-7 * 86400000));
els.nextWeek.addEventListener("click", () => offsetCurrent(+7 * 86400000));
els.calPrev.addEventListener("click", () => offsetView(-1));
els.calNext.addEventListener("click", () => offsetView(+1));

els.datetime.value = toLocalInputValue(state.current);
renderAll();
