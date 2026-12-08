// Phase 1 — the tiny proof.
//
// One business, one declaration, one schedule, two requests, run through
// the whole path. This is the pipeline test from the scheduler build plan:
// if this one case cannot run clean end to end, nothing built on top of it
// means anything. Run with: npx tsx server/scheduler/phase1-proof.ts
//
// The schedule part of the run exists to prove Violet's problem is handled:
// a schedule is never right the first time. Version 1 is wrong, version 2
// is wrong, version 3 is settled, and all three are kept.

import { Scheduler } from "./scheduler";

const scheduler = new Scheduler({
  businessId: "the-makeup-dolls",
  mode: "manual",
  windowsAndLimits: "Weddings and events by inquiry. Booking into 2027.",
  trueNoDates: ["2027-06-12"],
  waitlistOpen: true,
  referralsOn: true,
});

// A schedule is made. It is not right.
scheduler.makeSchedule(
  "sched-1",
  "booking-test-1",
  "9:00 AM start, bride first, party of five after",
  "First pass, from the inquiry alone"
);
// The venue moves the start. Revision, not an overwrite.
scheduler.reviseSchedule(
  "sched-1",
  "8:00 AM start, bride first, party of five after, done by 1:00 PM",
  "Venue moved the start an hour earlier"
);
// The party grows. Third version, and this one the parties settle on.
scheduler.reviseSchedule(
  "sched-1",
  "8:00 AM start, bride first, party of six after, done by 1:30 PM",
  "One more person added; times confirmed with the client"
);
scheduler.settleSchedule("sched-1");

// One request on an askable date. The owner keeps it.
scheduler.receiveRequest({
  id: "req-1",
  fromName: "Test Client One",
  fromContact: "client-one@example.com",
  dateRequested: "2027-05-01",
  message: "Wedding, party of six, venue in Sacramento.",
});
scheduler.decide("req-1", "keep");

// One request on a true-no date. It still reaches the owner, who refers it.
scheduler.receiveRequest({
  id: "req-2",
  fromName: "Test Client Two",
  fromContact: "client-two@example.com",
  dateRequested: "2027-06-12",
  message: "Wedding on your marked date; asking anyway.",
});
scheduler.decide("req-2", "refer", "a trusted artist from the owner's network");

console.log("--- the log, written as it happened ---");
for (const line of scheduler.log) console.log(line);

console.log("\n--- the settled schedule ---");
const current = scheduler.currentSchedule("sched-1");
console.log(`version ${current.version}: ${current.body}`);

console.log("\n--- arrival order (the record) ---");
for (const a of scheduler.arrivalOrder()) {
  console.log(
    `${a.request.id}  arrived ${a.arrivedAt}  date ${a.request.dateRequested} (${a.dateKind})  ` +
      `fingerprint ${a.fingerprint}  decision ${a.decision}`
  );
}
console.log("\nPHASE 1 PROOF RAN CLEAN");
