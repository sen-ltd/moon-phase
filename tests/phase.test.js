import { test } from "node:test";
import assert from "node:assert/strict";

import {
  SYNODIC_MONTH,
  REFERENCE_NEW_MOON_JD,
  dateToJulian,
  julianToDate,
  moonPhase,
  phaseName,
  phaseEmoji,
  nextPhase,
  nextNewMoon,
  nextFullMoon,
  terminatorPath,
  circlePath,
  formatDateLocal,
  formatPercent,
  formatDays,
  monthGrid,
} from "../phase.js";

// ─────────── Julian Date ───────────

test("dateToJulian matches the unix epoch as JD 2440587.5", () => {
  // 1970-01-01 00:00 UTC = JD 2440587.5 (definition).
  assert.equal(dateToJulian(new Date("1970-01-01T00:00:00Z")), 2440587.5);
});

test("dateToJulian and julianToDate round-trip", () => {
  const d = new Date("2026-05-20T12:34:56Z");
  const jd = dateToJulian(d);
  const back = julianToDate(jd);
  assert.equal(back.getTime(), d.getTime());
});

test("dateToJulian rejects invalid dates", () => {
  assert.equal(dateToJulian("not a date"), null);
  assert.equal(dateToJulian(new Date("invalid")), null);
});

// ─────────── Moon phase basics ───────────

test("moonPhase returns phase ∈ [0, 1) for a normal date", () => {
  const info = moonPhase(new Date("2026-05-20T12:00:00Z"));
  assert.ok(info.phase >= 0 && info.phase < 1, `phase=${info.phase} out of range`);
  assert.ok(info.age >= 0 && info.age <= SYNODIC_MONTH);
  assert.ok(info.illumination >= 0 && info.illumination <= 1);
});

test("moonPhase at the reference new moon JD gives phase ≈ 0", () => {
  // REFERENCE_NEW_MOON_JD = 2451550.1 → 2000-01-06 14:24 UTC
  const d = julianToDate(REFERENCE_NEW_MOON_JD);
  const info = moonPhase(d);
  // Should be essentially zero (within floating-point noise).
  assert.ok(info.phase < 0.001 || info.phase > 0.999, `phase=${info.phase} not near 0`);
});

test("moonPhase one synodic month after the reference is again ~new", () => {
  const d = julianToDate(REFERENCE_NEW_MOON_JD + SYNODIC_MONTH);
  const info = moonPhase(d);
  assert.ok(info.phase < 0.001 || info.phase > 0.999, `phase=${info.phase}`);
});

test("moonPhase half a synodic month after the reference is ~full", () => {
  const d = julianToDate(REFERENCE_NEW_MOON_JD + SYNODIC_MONTH / 2);
  const info = moonPhase(d);
  assert.ok(Math.abs(info.phase - 0.5) < 0.001, `phase=${info.phase} not near 0.5`);
  assert.ok(info.illumination > 0.999, `illumination=${info.illumination} not full`);
});

test("moonPhase at first quarter has illumination ≈ 0.5", () => {
  const d = julianToDate(REFERENCE_NEW_MOON_JD + SYNODIC_MONTH * 0.25);
  const info = moonPhase(d);
  assert.ok(Math.abs(info.illumination - 0.5) < 0.001);
  assert.equal(info.waxing, true);
});

test("moonPhase distinguishes waxing from waning", () => {
  const waxing = moonPhase(julianToDate(REFERENCE_NEW_MOON_JD + SYNODIC_MONTH * 0.25));
  const waning = moonPhase(julianToDate(REFERENCE_NEW_MOON_JD + SYNODIC_MONTH * 0.75));
  assert.equal(waxing.waxing, true);
  assert.equal(waning.waxing, false);
  // Same illumination on opposite sides.
  assert.ok(Math.abs(waxing.illumination - waning.illumination) < 0.001);
});

// ─────────── Phase names ───────────

test("phaseName maps canonical phases to expected labels", () => {
  assert.equal(phaseName(0), "新月");
  assert.equal(phaseName(0.25), "上弦の月");
  assert.equal(phaseName(0.5), "満月");
  assert.equal(phaseName(0.75), "下弦の月");
});

test("phaseName handles wrap-around", () => {
  assert.equal(phaseName(1.0), "新月");
  assert.equal(phaseName(-0.25), "下弦の月");
});

test("phaseEmoji maps phases to lunar-cycle emojis", () => {
  assert.equal(phaseEmoji(0), "🌑");
  assert.equal(phaseEmoji(0.5), "🌕");
  assert.equal(phaseEmoji(0.25), "🌓");
  assert.equal(phaseEmoji(0.75), "🌗");
});

// ─────────── nextPhase ───────────

test("nextPhase 0 returns the next new moon strictly after the input", () => {
  // 2024-01-11 is a known new-moon date (approx). Start just before it.
  const start = new Date("2024-01-05T00:00:00Z");
  const next = nextNewMoon(start);
  assert.ok(next > start);
  const diffDays = (next - start) / 86400000;
  // The next new moon should be within one synodic month.
  assert.ok(diffDays > 0 && diffDays <= SYNODIC_MONTH + 0.1, `diff=${diffDays}`);
  const info = moonPhase(next);
  assert.ok(info.phase < 0.001 || info.phase > 0.999, `phase at next new=${info.phase}`);
});

test("nextFullMoon returns a date with phase ≈ 0.5", () => {
  const start = new Date("2026-01-01T00:00:00Z");
  const next = nextFullMoon(start);
  assert.ok(next > start);
  const info = moonPhase(next);
  assert.ok(Math.abs(info.phase - 0.5) < 0.001, `phase=${info.phase}`);
});

test("nextPhase rejects invalid target", () => {
  assert.equal(nextPhase(new Date(), -0.1), null);
  assert.equal(nextPhase(new Date(), 1.0), null);
  assert.equal(nextPhase(new Date(), 1.5), null);
});

test("nextPhase rejects invalid date", () => {
  assert.equal(nextPhase("not a date", 0), null);
});

test("consecutive new moons are ~SYNODIC_MONTH days apart", () => {
  const first = nextNewMoon(new Date("2024-01-01T00:00:00Z"));
  const second = nextNewMoon(new Date(first.getTime() + 86400000)); // skip past first
  const diff = (second - first) / 86400000;
  assert.ok(Math.abs(diff - SYNODIC_MONTH) < 0.01, `diff=${diff}`);
});

// ─────────── SVG path ───────────

test("terminatorPath returns empty string at new moon", () => {
  assert.equal(terminatorPath(0, 100), "");
});

test("terminatorPath returns a full circle at full moon", () => {
  const path = terminatorPath(0.5, 100);
  assert.ok(path.startsWith("M"));
  assert.ok(path.includes("A 100 100"));
  assert.equal(path, circlePath(100));
});

test("terminatorPath produces a non-empty arc path at quarter moons", () => {
  const wax = terminatorPath(0.25, 100);
  const wan = terminatorPath(0.75, 100);
  // At quarters the semi-minor axis is ~0 — but the path still has both arcs.
  assert.ok(wax.includes("A 100 100"));
  assert.ok(wan.includes("A 100 100"));
  // Outer-arc sweep flags differ between waxing and waning.
  assert.notEqual(wax, wan);
});

test("terminatorPath gibbous bulges into dark side (sweep flag 1 on inner arc)", () => {
  // At phase 0.4 (waxing gibbous), cos(2π × 0.4) < 0, so the inner sweep flag should be 1.
  const path = terminatorPath(0.4, 100);
  // The second arc has the "1 1 ..." pattern when sweep=1.
  const arcs = path.match(/A [^A]+/g);
  assert.equal(arcs.length, 2);
  // outer: "A 100 100 0 0 1 0 100" — sweep is the second 0/1 → 1 (waxing)
  // inner: sweep=1 (gibbous bulge into dark side)
  assert.ok(arcs[1].includes("0 0 1 0"));
});

test("terminatorPath rejects invalid input", () => {
  assert.equal(terminatorPath("x", 100), "");
  assert.equal(terminatorPath(0.5, -1), "");
  assert.equal(terminatorPath(0.5, 0), "");
});

// ─────────── formatters ───────────

test("formatPercent rounds to 1 decimal by default", () => {
  assert.equal(formatPercent(0.5), "50.0%");
  assert.equal(formatPercent(0.123456), "12.3%");
  assert.equal(formatPercent(0), "0.0%");
  assert.equal(formatPercent(1), "100.0%");
});

test("formatPercent returns — for non-finite input", () => {
  assert.equal(formatPercent(NaN), "—");
  assert.equal(formatPercent(Infinity), "—");
  assert.equal(formatPercent("x"), "—");
});

test("formatDays appends 日", () => {
  assert.equal(formatDays(14.7), "14.7 日");
  assert.equal(formatDays(0), "0.0 日");
});

test("formatDateLocal pads single-digit components", () => {
  const d = new Date(2026, 4, 5, 7, 9); // local
  assert.equal(formatDateLocal(d), "2026-05-05 07:09");
});

// ─────────── monthGrid ───────────

test("monthGrid produces 42 cells", () => {
  const g = monthGrid(2026, 5);
  assert.equal(g.cells.length, 42);
});

test("monthGrid marks cells outside the requested month as adjacent", () => {
  const g = monthGrid(2026, 5);
  const inMay = g.cells.filter((c) => c.inMonth);
  assert.equal(inMay.length, 31);
});

test("monthGrid attaches phase info to every cell", () => {
  const g = monthGrid(2026, 5);
  for (const cell of g.cells) {
    assert.ok(cell.phase);
    assert.ok(typeof cell.phase.phase === "number");
    assert.ok(typeof cell.phase.illumination === "number");
  }
});

test("monthGrid rejects invalid month numbers", () => {
  assert.equal(monthGrid(2026, 0), null);
  assert.equal(monthGrid(2026, 13), null);
  assert.equal(monthGrid(2026, "5"), null);
});
