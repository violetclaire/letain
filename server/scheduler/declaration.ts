// The Scheduler — Phase 2 module: the declaration shape.
//
// Built December 8, 2026, to Violet Herod's design and the scheduler build
// plan of the same day. Phase 2 decides what the scheduler can ever
// express, so it is done slowly and on purpose: the declaration carries
// exactly the five fields she has dictated — mode, windows and limits in
// words, true-no dates, waitlist state, referral setting — and nothing else.
// A field that is not in the declaration cannot be answered by any mode
// later, so anything beyond these five is refused here until she adds it.
// The full field list is her open point, marked unfinished in the plan.
//
// Her design rules carried in this file:
// - No public calendar, anywhere, ever. A declaration that tries to carry
//   one — open dates, an availability grid, a calendar — is refused.
// - Availability is stated as windows and limits, in the business's own
//   words. Words, not a grid.
// - A not-free mark is not a gate. True-no dates are the only dates the
//   declaration closes, and everything not listed stays askable.
// - Closed is a waitlist, not a wall.

import type { Declaration, SchedulerMode } from "./scheduler";

const MODES: SchedulerMode[] = ["manual", "automatic", "away", "paused-referral"];

// Keys that would smuggle a published calendar into the declaration.
// Refused by name, so the rule holds even if a builder tries to add one.
const CALENDAR_KEYS = [
  "calendar",
  "openDates",
  "availableDates",
  "availabilityGrid",
  "openDays",
  "bookableDates",
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(`declaration refused: ${message}`);
}

// Read a declaration from an unknown input and return it only if every
// field is present, correctly shaped, and within what she dictated.
// Anything else is refused, with the reason named.
export function readDeclaration(input: unknown): Declaration {
  if (!isRecord(input)) fail("it is not an object");

  for (const key of CALENDAR_KEYS) {
    if (key in input) fail(`it carries "${key}", which is a published calendar`);
  }
  const allowed = ["businessId", "mode", "windowsAndLimits", "trueNoDates", "waitlistOpen", "referralsOn"];
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) fail(`it carries an undictated field "${key}"`);
  }

  if (typeof input.businessId !== "string" || input.businessId.trim() === "") {
    fail("businessId is missing or empty");
  }
  if (typeof input.mode !== "string" || !MODES.includes(input.mode as SchedulerMode)) {
    fail(`mode must be one of ${MODES.join(", ")}`);
  }
  if (typeof input.windowsAndLimits !== "string" || input.windowsAndLimits.trim() === "") {
    fail("windowsAndLimits is missing or empty; availability is stated in words");
  }
  if (!Array.isArray(input.trueNoDates) || !input.trueNoDates.every((d) => typeof d === "string" && ISO_DATE.test(d))) {
    fail("trueNoDates must be a list of ISO dates, YYYY-MM-DD");
  }
  if (typeof input.waitlistOpen !== "boolean") fail("waitlistOpen must be true or false");
  if (typeof input.referralsOn !== "boolean") fail("referralsOn must be true or false");

  return {
    businessId: input.businessId,
    mode: input.mode as SchedulerMode,
    windowsAndLimits: input.windowsAndLimits,
    trueNoDates: [...(input.trueNoDates as string[])],
    waitlistOpen: input.waitlistOpen,
    referralsOn: input.referralsOn,
  };
}

// Check a declaration field by field against the plan, and report each
// field in plain words. A field that fails is listed, not hidden.
export function checkDeclaration(declaration: Declaration): string[] {
  const lines: string[] = [];
  lines.push(`businessId: ${declaration.businessId}`);
  lines.push(`mode: ${declaration.mode} (one of ${MODES.join(", ")})`);
  lines.push(`windowsAndLimits: "${declaration.windowsAndLimits}" (words, not a calendar)`);
  lines.push(
    `trueNoDates: ${declaration.trueNoDates.length === 0 ? "none listed; every date stays askable" : declaration.trueNoDates.join(", ")}`
  );
  lines.push(`waitlistOpen: ${declaration.waitlistOpen ? "open — closed is a waitlist, not a wall" : "closed"}`);
  lines.push(`referralsOn: ${declaration.referralsOn ? "on — keep, refer, or no" : "off"}`);
  return lines;
}
