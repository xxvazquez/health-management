import { describe, expect, it } from "vitest";
import { buildAgenda, expiryGroup, notePreview, recurrenceLabel, type AgendaSources } from "./agenda";
import type { ExpirationItem, TaskItem } from "@/lib/reminders";
import type { DoctorFollowUpTask } from "@/lib/supabase/doctors";

const TODAY = "2026-08-29";
const NOW = new Date("2026-08-29T12:00:00");

function sources(overrides: Partial<AgendaSources> = {}): AgendaSources {
  return {
    personalReminders: [],
    sharedReminders: [],
    personalExpiry: [],
    sharedExpiry: [],
    followUps: [],
    upcomingAppointments: [],
    ...overrides,
  };
}

function task(overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id: `t-${Math.random()}`,
    title: "A task",
    notes: null,
    dueAt: null,
    recurrenceDays: null,
    lastCompletedAt: null,
    lastCompletedBy: null,
    assignedTo: null,
    isArchived: false,
    listId: null,
    subitems: [],
    ...overrides,
  };
}

function expiry(overrides: Partial<ExpirationItem> = {}): ExpirationItem {
  return { id: `e-${Math.random()}`, name: "Milk", expiresOn: TODAY, remindDaysBefore: 3, ...overrides };
}

function followUp(overrides: Partial<DoctorFollowUpTask> = {}): DoctorFollowUpTask {
  return { id: `f-${Math.random()}`, appointmentId: "a1", description: "Book scan", dueDate: null, reminderAt: null, completedAt: null, ...overrides };
}

describe("buildAgenda", () => {
  it("returns nothing when nothing is outstanding", () => {
    expect(buildAgenda(sources(), { today: TODAY, now: NOW })).toEqual([]);
  });

  it("buckets reminders by their due moment", () => {
    const entries = buildAgenda(
      sources({
        personalReminders: [
          task({ title: "Overdue", dueAt: "2026-08-27T09:00:00" }),
          task({ title: "Later today", dueAt: "2026-08-29T20:00:00" }),
          task({ title: "Tomorrow", dueAt: "2026-08-30T09:00:00" }),
          task({ title: "This week", dueAt: "2026-09-03T09:00:00" }),
          task({ title: "This month", dueAt: "2026-09-20T09:00:00" }),
          task({ title: "Later", dueAt: "2026-10-20T09:00:00" }),
          task({ title: "Someday" }),
        ],
      }),
      { today: TODAY, now: NOW },
    );
    expect(entries.map((e) => `${e.bucket}:${e.title}`)).toEqual([
      "overdue:Overdue",
      "today:Later today",
      "tomorrow:Tomorrow",
      "week:This week",
      "month:This month",
      "later:Later",
      "someday:Someday",
    ]);
  });

  it("files completed reminders under done and skips archived ones", () => {
    const entries = buildAgenda(
      sources({
        personalReminders: [
          task({ title: "Archived", dueAt: "2026-08-27T09:00:00", isArchived: true }),
          task({ title: "Done", dueAt: "2026-08-27T09:00:00", lastCompletedAt: "2026-08-28T10:00:00" }),
        ],
      }),
      { today: TODAY, now: NOW },
    );
    expect(entries.map((e) => `${e.bucket}:${e.title}`)).toEqual(["done:Done"]);
  });

  it("tags each entry with its scope", () => {
    const entries = buildAgenda(
      sources({
        personalReminders: [task({ title: "Mine", dueAt: "2026-08-30T09:00:00" })],
        sharedReminders: [task({ title: "Shared", dueAt: "2026-08-30T09:00:00" })],
        followUps: [followUp({ description: "Scan", dueDate: "2026-08-30" })],
      }),
      { today: TODAY, now: NOW },
    );
    const byTitle = Object.fromEntries(entries.map((e) => [e.title, e.scope]));
    expect(byTitle).toEqual({ Mine: "mine", Shared: "shared", Scan: "medical" });
  });

  it("interleaves reminders, expiry and appointments by when they matter", () => {
    const entries = buildAgenda(
      sources({
        personalReminders: [task({ title: "Reminder tomorrow", dueAt: "2026-08-30T09:00:00" })],
        personalExpiry: [expiry({ name: "Yoghurt", expiresOn: "2026-08-27" })],
        upcomingAppointments: [{ id: "ap1", label: "Dentist appointment", date: "2026-08-30" }],
      }),
      { today: TODAY, now: NOW },
    );
    expect(entries.map((e) => `${e.bucket}:${e.kind}`)).toEqual(["overdue:expiry", "tomorrow:appointment", "tomorrow:reminder"]);
  });

  it("files every kind by the same day limits: 7, 8, 30 and 31 days out", () => {
    const days = { week: "2026-09-05", month: "2026-09-06", monthEnd: "2026-09-28", later: "2026-09-29" };
    for (const [date, bucket] of [[days.week, "week"], [days.month, "month"], [days.monthEnd, "month"], [days.later, "later"]]) {
      const entries = buildAgenda(
        sources({
          personalReminders: [task({ dueAt: `${date}T09:00:00` })],
          personalExpiry: [expiry({ expiresOn: date })],
          followUps: [followUp({ dueDate: date })],
          upcomingAppointments: [{ id: "ap1", label: "Dentist appointment", date }],
        }),
        { today: TODAY, now: NOW },
      );
      expect(entries.map((e) => e.bucket)).toEqual([bucket, bucket, bucket, bucket]);
    }
  });

  it("keeps an appointment until its day ends, then drops it", () => {
    const at = (today: string, now: string) =>
      buildAgenda(sources({ upcomingAppointments: [{ id: "ap1", label: "Dentist appointment", date: TODAY, time: "08:00" }] }), { today, now: new Date(now) });
    expect(at(TODAY, "2026-08-29T23:59:00").map((e) => e.bucket)).toEqual(["today"]);
    expect(at("2026-08-30", "2026-08-30T00:01:00")).toEqual([]);
  });

  it("shows an appointment's time however far off it is", () => {
    const when = (date: string, time: string | null) =>
      buildAgenda(sources({ upcomingAppointments: [{ id: "ap1", label: "Dentist appointment", date, time }] }), { today: TODAY, now: NOW })[0].when;
    for (const date of [TODAY, "2026-08-30", "2026-09-02", "2026-09-20", "2026-12-01"]) expect(when(date, "10:45")).toContain("10:45");
    expect(when("2026-09-20", null)).not.toContain(":");
  });

  it("lists completed reminders and follow-ups in Done, latest completion first", () => {
    const done = followUp({ description: "Scan", dueDate: "2026-08-01", completedAt: "2026-08-20T10:00:00" });
    const entries = buildAgenda(
      sources({
        personalReminders: [
          task({ title: "Old", dueAt: "2026-08-25T09:00:00", lastCompletedAt: "2026-07-01T10:00:00" }),
          task({ title: "New", lastCompletedAt: "2026-08-28T10:00:00" }),
        ],
        followUps: [done],
      }),
      { today: TODAY, now: NOW },
    );
    expect(entries.map((e) => `${e.bucket}:${e.title}`)).toEqual(["done:New", "done:Scan", "done:Old"]);
    expect(entries[1].when).toContain("20");
    expect(entries[1].followUp).toBe(done);
  });

  it("treats a date-only expiry as due today, not overdue, at midday", () => {
    const entries = buildAgenda(sources({ personalExpiry: [expiry({ expiresOn: TODAY })] }), { today: TODAY, now: NOW });
    expect(entries[0].bucket).toBe("today");
  });
});

describe("notePreview", () => {
  it("drops list markers and joins lines", () => {
    expect(notePreview("- Sink and faucet\n- Shower glass\n\n1. Floor\n- [x] Mirror")).toBe("Sink and faucet · Shower glass · Floor · Mirror");
  });

  it("keeps a plain note as it is and skips an empty one", () => {
    expect(notePreview("Bring the form")).toBe("Bring the form");
    expect(notePreview("  \n ")).toBeUndefined();
    expect(notePreview(null)).toBeUndefined();
  });
});

describe("recurrenceLabel", () => {
  it("names common intervals the way Reminders does", () => {
    expect([1, 7, 14, 10].map(recurrenceLabel)).toEqual(["Daily", "Weekly", "Every 2 weeks", "Every 10 days"]);
  });
});

describe("expiryGroup", () => {
  it("files a date by how far off it is", () => {
    const at = ["2026-08-28", "2026-08-29", "2026-09-05", "2026-09-12", "2026-09-19", "2026-10-20", "2027-01-15", "2027-08-01", "2028-01-01"];
    expect(at.map((d) => expiryGroup(d, TODAY))).toEqual(["expired", "today", "thisWeek", "nextWeek", "twoWeeks", "nextMonth", "sixMonths", "nextYear", "later"]);
  });
});
