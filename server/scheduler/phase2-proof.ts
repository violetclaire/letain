// Phase 2 — the declaration shape, proved.
//
// The receipt for this phase, per the scheduler build plan: one filled
// declaration for The Makeup Dolls, checked field by field against the
// plan. Run with: npx tsx server/scheduler/phase2-proof.ts
//
// The filled declaration uses only what Violet has dictated. The mode is
// manual review, the one that is truly hers: every inquiry waits for the
// owner. The windows and limits are in the words the plan already carries;
// the exact wording is hers to correct. The true-no dates below are the
// shape only — no real date of hers is invented here, so the list is empty
// until she marks one. A field beyond the five dictated is refused, not
// guessed: the full field list is her open point.

import { Scheduler } from "./scheduler";
import { checkDeclaration, readDeclaration } from "./declaration";

// The filled declaration for The Makeup Dolls.
const declaration = readDeclaration({
  businessId: "the-makeup-dolls",
  mode: "manual",
  windowsAndLimits: "Weddings and events by inquiry. Booking into 2027.",
  trueNoDates: [],
  waitlistOpen: true,
  referralsOn: true,
});

console.log("--- the filled declaration, field by field ---");
for (const line of checkDeclaration(declaration)) console.log(line);

// The declaration reads into the scheduler, and the whole Phase 1 path
// still runs under it: one request kept, one referred.
const scheduler = new Scheduler(declaration);
scheduler.receiveRequest({
  id: "req-1",
  fromName: "Test Client One",
  fromContact: "client-one@example.com",
  dateRequested: "2027-05-01",
  message: "Wedding, party of six, venue in Sacramento.",
});
scheduler.decide("req-1", "keep");
console.log("\nPhase 1 path still runs under the Phase 2 declaration: req-1 kept.");

// Negative controls: each of these must be refused, and the reason named.
const refused: Array<[string, unknown]> = [
  ["a published calendar", { ...declaration, openDates: ["2027-05-01", "2027-05-02"] }],
  ["an availability grid", { ...declaration, availabilityGrid: { "2027-05-01": "open" } }],
  ["an undictated field", { ...declaration, price: "$500" }],
  ["an unknown mode", { ...declaration, mode: "instant" }],
  ["empty windows and limits", { ...declaration, windowsAndLimits: "" }],
  ["a malformed true-no date", { ...declaration, trueNoDates: ["June 12"] }],
  ["a missing waitlist state", { businessId: "the-makeup-dolls", mode: "manual", windowsAndLimits: "x", trueNoDates: [], referralsOn: true }],
];

console.log("\n--- negative controls: refused, with the reason ---");
let refusedCount = 0;
for (const [name, input] of refused) {
  try {
    readDeclaration(input);
    console.log(`FAIL: ${name} was accepted`);
  } catch (error) {
    refusedCount += 1;
    console.log(`refused: ${name} — ${(error as Error).message}`);
  }
}

if (refusedCount !== refused.length) {
  console.log(`\nPHASE 2 PROOF FAILED: ${refusedCount} of ${refused.length} controls refused`);
  process.exit(1);
}
console.log(`\nPHASE 2 PROOF RAN CLEAN — ${refused.length} of ${refused.length} controls refused`);
