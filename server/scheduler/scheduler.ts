// The Scheduler — Phase 1 module.
//
// Built December 8, 2026, to Violet Herod's design and the scheduler build
// plan of the same day. Small enough to hold in your head: one declaration,
// one versioned schedule, one request path. No imports from the rest of the
// codebase yet; wiring into routes is later work and is not claimed here.
//
// Her design rules carried in this file:
// - No public calendar. The scheduler holds a declaration, never a grid of
//   open days for anyone to read.
// - A schedule is never right the first time. A schedule is a draft with
//   kept revisions; "settled" is a state it reaches, not where it starts.
//   Revising appends a version. Nothing is ever overwritten.
// - The owner sees every request first in manual review and answers keep,
//   refer, or no. No reason is recorded and none is owed.
// - Each request is fingerprinted and stamped when it arrives, so arrival
//   order is a record. Phase 1 computes the fingerprint locally; the signed
//   witness receipt at arrival is Phase 6 of the plan and is not done here.

import { createHash } from "node:crypto";

export type SchedulerMode = "manual" | "automatic" | "away" | "paused-referral";

export interface Declaration {
  businessId: string;
  mode: SchedulerMode;
  // Availability stated as it actually is: the windows and limits that
  // apply, in the business's own words. Never a published calendar.
  windowsAndLimits: string;
  // Dates that are not available at all. Everything not listed here and
  // not booked stays askable.
  trueNoDates: string[]; // ISO dates, YYYY-MM-DD
  // Closed is a waitlist, not a wall.
  waitlistOpen: boolean;
  referralsOn: boolean;
}

export interface ScheduleVersion {
  version: number;
  createdAt: string; // ISO timestamp
  body: string; // the schedule itself, as written by whoever made it
  note: string; // why this revision exists, in the maker's words
}

export interface Schedule {
  id: string;
  bookingRef: string;
  versions: ScheduleVersion[];
  settledVersion: number | null; // null until the parties settle on one
}

export type OwnerDecision = "keep" | "refer" | "no";

export interface ArrivalRequest {
  id: string;
  fromName: string;
  fromContact: string;
  dateRequested: string; // ISO date
  message: string;
}

export interface Arrival {
  request: ArrivalRequest;
  arrivedAt: string; // ISO timestamp, taken when the request arrived
  fingerprint: string; // SHA-256 of the canonical request text
  dateKind: "askable" | "true-no";
  decision: OwnerDecision | null;
  decidedAt: string | null;
  referredTo: string | null; // set when the decision is "refer"
}

export class Scheduler {
  readonly declaration: Declaration;
  readonly log: string[] = [];
  private arrivals: Arrival[] = [];
  private schedules = new Map<string, Schedule>();

  constructor(declaration: Declaration) {
    this.declaration = declaration;
    this.record(
      `declaration read for ${declaration.businessId}: mode=${declaration.mode}, ` +
        `${declaration.trueNoDates.length} true-no date(s), waitlist=${declaration.waitlistOpen ? "open" : "closed"}`
    );
  }

  private record(line: string) {
    this.log.push(`${new Date().toISOString()}  ${line}`);
  }

  // --- Schedules: drafts with kept revisions -------------------------------

  makeSchedule(id: string, bookingRef: string, body: string, note: string): Schedule {
    if (this.schedules.has(id)) throw new Error(`schedule ${id} already exists`);
    const schedule: Schedule = {
      id,
      bookingRef,
      versions: [{ version: 1, createdAt: new Date().toISOString(), body, note }],
      settledVersion: null,
    };
    this.schedules.set(id, schedule);
    this.record(`schedule ${id} made for ${bookingRef}: version 1 (draft)`);
    return schedule;
  }

  reviseSchedule(id: string, body: string, note: string): Schedule {
    const schedule = this.mustGetSchedule(id);
    if (schedule.settledVersion !== null) {
      throw new Error(`schedule ${id} is settled at version ${schedule.settledVersion}; revisions are closed`);
    }
    const next = schedule.versions.length + 1;
    schedule.versions.push({ version: next, createdAt: new Date().toISOString(), body, note });
    this.record(`schedule ${id} revised: version ${next} (draft), ${schedule.versions.length} versions kept`);
    return schedule;
  }

  settleSchedule(id: string, version?: number): Schedule {
    const schedule = this.mustGetSchedule(id);
    const target = version ?? schedule.versions.length;
    if (!schedule.versions.some((v) => v.version === target)) {
      throw new Error(`schedule ${id} has no version ${target}`);
    }
    schedule.settledVersion = target;
    this.record(`schedule ${id} settled at version ${target} of ${schedule.versions.length}`);
    return schedule;
  }

  currentSchedule(id: string): ScheduleVersion {
    const schedule = this.mustGetSchedule(id);
    const wanted = schedule.settledVersion ?? schedule.versions.length;
    return schedule.versions.find((v) => v.version === wanted)!;
  }

  private mustGetSchedule(id: string): Schedule {
    const schedule = this.schedules.get(id);
    if (!schedule) throw new Error(`no schedule ${id}`);
    return schedule;
  }

  // --- Requests: witnessed on arrival, answered by the owner ---------------

  receiveRequest(request: ArrivalRequest): Arrival {
    const arrivedAt = new Date().toISOString();
    const canonical = [
      request.id,
      request.fromName,
      request.fromContact,
      request.dateRequested,
      request.message,
      arrivedAt,
    ].join("\n");
    const fingerprint = createHash("sha256").update(canonical, "utf8").digest("hex");
    const dateKind = this.declaration.trueNoDates.includes(request.dateRequested)
      ? "true-no"
      : "askable";
    const arrival: Arrival = {
      request,
      arrivedAt,
      fingerprint,
      dateKind,
      decision: null,
      decidedAt: null,
      referredTo: null,
    };
    this.arrivals.push(arrival);
    this.record(
      `request ${request.id} arrived for ${request.dateRequested} (${dateKind}), fingerprint ${fingerprint.slice(0, 12)}…`
    );
    return arrival;
  }

  decide(requestId: string, decision: OwnerDecision, referredTo?: string): Arrival {
    const arrival = this.arrivals.find((a) => a.request.id === requestId);
    if (!arrival) throw new Error(`no request ${requestId}`);
    if (arrival.decision !== null) {
      throw new Error(`request ${requestId} already decided: ${arrival.decision}`);
    }
    if (decision === "refer") {
      if (!this.declaration.referralsOn) throw new Error("referrals are off in this declaration");
      if (!referredTo) throw new Error("a referral needs the person it goes to");
    }
    arrival.decision = decision;
    arrival.decidedAt = new Date().toISOString();
    arrival.referredTo = decision === "refer" ? referredTo! : null;
    this.record(
      `request ${requestId} answered by the owner: ${decision}` +
        (decision === "refer" ? `, to ${referredTo}` : "") +
        ` (no reason recorded)`
    );
    return arrival;
  }

  arrivalOrder(): Arrival[] {
    return [...this.arrivals].sort((a, b) => a.arrivedAt.localeCompare(b.arrivedAt));
  }
}
