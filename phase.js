// Pure moon-phase math. No DOM, no globals.
//
// References:
//   - Julian Date conversion: JD = unix_ms / 86400000 + 2440587.5
//   - Synodic month (mean): 29.530588853 days
//   - Reference new moon (J2000-era): JD 2451550.1 (2000-01-06 18:14 UT)
//   - Illumination: (1 - cos(2π × phase)) / 2

export const SYNODIC_MONTH = 29.530588853;
export const REFERENCE_NEW_MOON_JD = 2451550.1;
export const UNIX_EPOCH_JD = 2440587.5;
export const MS_PER_DAY = 86400000;

export function dateToJulian(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  return date.getTime() / MS_PER_DAY + UNIX_EPOCH_JD;
}

export function julianToDate(jd) {
  if (typeof jd !== "number" || !Number.isFinite(jd)) return null;
  return new Date((jd - UNIX_EPOCH_JD) * MS_PER_DAY);
}

// phase ∈ [0, 1): 0=new, 0.25=first quarter, 0.5=full, 0.75=last quarter.
export function moonPhase(date) {
  const jd = dateToJulian(date);
  if (jd === null) return null;
  const daysSinceRef = jd - REFERENCE_NEW_MOON_JD;
  let phase = (daysSinceRef / SYNODIC_MONTH) % 1;
  if (phase < 0) phase += 1;
  const age = phase * SYNODIC_MONTH;
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const waxing = phase < 0.5;
  return {
    phase,
    age,
    illumination,
    waxing,
    name: phaseName(phase),
    emoji: phaseEmoji(phase),
  };
}

const NAMES = [
  "新月", "三日月", "上弦の月", "十三夜月",
  "満月", "十六夜月", "下弦の月", "有明月",
];

const EMOJI = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];

export function phaseName(phase) {
  if (typeof phase !== "number" || !Number.isFinite(phase)) return "";
  let p = phase % 1;
  if (p < 0) p += 1;
  // Boundaries at 1/16, 3/16, 5/16, ... 15/16 — 8 bins of 1/8 each, centred on the canonical phases.
  const idx = Math.floor((p + 1 / 16) * 8) % 8;
  return NAMES[idx];
}

export function phaseEmoji(phase) {
  if (typeof phase !== "number" || !Number.isFinite(phase)) return "";
  let p = phase % 1;
  if (p < 0) p += 1;
  const idx = Math.floor((p + 1 / 16) * 8) % 8;
  return EMOJI[idx];
}

// Search forward for the next time phase === target (0 = new, 0.5 = full).
// Uses bisection on the (phase - target) function in linear time.
export function nextPhase(date, target) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  if (typeof target !== "number" || target < 0 || target >= 1) return null;
  const startJd = dateToJulian(date);
  // The phase as a continuous function of JD wraps every SYNODIC_MONTH days.
  // Solve: ((jd - REF) / S) mod 1 === target
  //      → jd === REF + (target + k) × S for some integer k
  // Pick the smallest k such that jd > startJd.
  const offset = (startJd - REFERENCE_NEW_MOON_JD) / SYNODIC_MONTH;
  const k = Math.ceil(offset - target);
  const jd = REFERENCE_NEW_MOON_JD + (target + k) * SYNODIC_MONTH;
  return julianToDate(jd);
}

export function nextNewMoon(date) {
  return nextPhase(date, 0);
}

export function nextFullMoon(date) {
  return nextPhase(date, 0.5);
}

// Build the SVG path for the moon's terminator (boundary between lit and dark).
//
// Approach: the moon is a disc of radius r centred at (0, 0). The lit portion is bounded by
//   - the outer circle (always the right half or left half depending on waxing/waning)
//   - an inner ellipse with semi-major axis = r, semi-minor axis = r × |cos(2π × phase)|
//
// During waxing phases (0 → 0.5), the lit side is the right.
// During waning phases (0.5 → 1), the lit side is the left.
//
// At phase = 0 (new), illumination = 0 → render the whole disc dark (no path).
// At phase = 0.5 (full), illumination = 1 → render the whole disc lit (full circle).
// In between, the lit area is a half-disc minus/plus an ellipse half.
export function terminatorPath(phase, radius) {
  if (typeof phase !== "number" || typeof radius !== "number" || radius <= 0) return "";
  let p = phase % 1;
  if (p < 0) p += 1;
  // Snap exact new/full for cleanliness.
  if (p < 0.001 || p > 0.999) return "";        // new — no lit area
  if (Math.abs(p - 0.5) < 0.001) {              // full — whole disc
    return circlePath(radius);
  }
  // cos(2π × phase) goes from 1 (new) → 0 (first quarter) → -1 (full) → 0 (last quarter) → 1 (new).
  // We want the semi-minor axis of the terminator ellipse — its magnitude is |cos(2π × p)|.
  const cosPhase = Math.cos(2 * Math.PI * p);
  const minor = Math.abs(cosPhase) * radius;
  const r = radius;
  const waxing = p < 0.5;
  // The outer arc traces the lit edge of the disc.
  //   waxing → lit on the right, outer arc goes from (0, -r) to (0, r) clockwise (sweep flag = 1).
  //   waning → lit on the left,  outer arc goes from (0, -r) to (0, r) counter-clockwise (sweep flag = 0).
  const outerSweep = waxing ? 1 : 0;
  // The inner half-ellipse.
  //   First half of waxing (p < 0.25): cosPhase > 0 → ellipse bulges LEFT (away from lit side). Inner arc sweeps LEFT (0).
  //   Second half of waxing (p > 0.25): cosPhase < 0 → ellipse bulges RIGHT (into lit side). Inner arc sweeps RIGHT (1).
  //   Waning is the mirror image — but cos sign already encodes it correctly.
  // Concretely: inner sweep flag is 1 iff (waxing && cosPhase < 0) || (!waxing && cosPhase < 0)
  //           = (cosPhase < 0)
  // That's the gibbous case (between first quarter and last quarter), where the lit region is more
  // than half the disc and the terminator ellipse bulges into the dark side.
  const innerSweep = cosPhase < 0 ? 1 : 0;
  return [
    `M 0 ${-r}`,
    `A ${r} ${r} 0 0 ${outerSweep} 0 ${r}`,
    `A ${minor} ${r} 0 0 ${innerSweep} 0 ${-r}`,
    "Z",
  ].join(" ");
}

export function circlePath(radius) {
  if (typeof radius !== "number" || radius <= 0) return "";
  const r = radius;
  // A full circle as two half-arcs (closed path).
  return `M 0 ${-r} A ${r} ${r} 0 1 1 0 ${r} A ${r} ${r} 0 1 1 0 ${-r} Z`;
}

export function formatDateLocal(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function formatPercent(value, digits = 1) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return (value * 100).toFixed(digits) + "%";
}

export function formatDays(value, digits = 1) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toFixed(digits) + " 日";
}

export function monthGrid(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
  const first = new Date(year, month - 1, 1);
  const offset = first.getDay(); // 0=Sunday
  const start = new Date(year, month - 1, 1 - offset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getTime() + i * MS_PER_DAY);
    // Use the local noon of each cell to characterise that day's phase.
    const sampleDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
    cells.push({
      date: d,
      day: d.getDate(),
      inMonth: d.getMonth() + 1 === month && d.getFullYear() === year,
      phase: moonPhase(sampleDate),
    });
  }
  return { year, month, cells };
}
