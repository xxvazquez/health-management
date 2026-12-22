import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertDirect = vi.fn<(...args: unknown[]) => Promise<void>>(async () => {});
vi.mock("./client", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }) } } }));
vi.mock("./directWrite", () => ({ upsertDirect: (...args: unknown[]) => upsertDirect(...args), deleteDirect: vi.fn() }));

const { nextAppointmentTimeFor, setDoctorSpecialtyArchived, setDoctorFollowUpTaskComplete, setDoctorSpecialtyNextAppointment, updateDoctorFollowUpTask } = await import("./doctors");
type Spec = Parameters<typeof nextAppointmentTimeFor>[0] & object;

const booked: Spec = { id: "s1", name: "Dentist", nextAppointmentDate: "2026-12-24", nextAppointmentTime: "10:30", isArchived: false, icon: null, color: null };
const sentTime = () => (upsertDirect.mock.calls.at(-1)![3] as Record<string, unknown>).next_appointment_time;

beforeEach(() => upsertDirect.mockClear());

describe("nextAppointmentTimeFor", () => {
  it("takes a time that's given", () => {
    expect(nextAppointmentTimeFor(booked, "2026-12-28", "09:00")).toBe("09:00");
  });
  it("clears the old time when the date changes without a new one", () => {
    expect(nextAppointmentTimeFor(booked, "2026-12-28", null)).toBeNull();
  });
  it("keeps the time when the same date is picked again", () => {
    expect(nextAppointmentTimeFor(booked, "2026-12-24", null)).toBe("10:30");
  });
  it("drops the time with the date", () => {
    expect(nextAppointmentTimeFor(booked, null, "09:00")).toBeNull();
  });
  it("leaves a booking without a time without one", () => {
    expect(nextAppointmentTimeFor({ ...booked, nextAppointmentTime: null }, "2026-12-24", null)).toBeNull();
    expect(nextAppointmentTimeFor(null, "2026-12-24", null)).toBeNull();
  });
});

describe("saving a booked appointment", () => {
  it("writes the new date with its time, or with no time", async () => {
    expect((await setDoctorSpecialtyNextAppointment(booked, "Dentist", "2027-01-05", "08:15")).nextAppointmentTime).toBe("08:15");
    expect(sentTime()).toBe("08:15");
    expect((await setDoctorSpecialtyNextAppointment(booked, "Dentist", "2027-01-05")).nextAppointmentTime).toBeNull();
    expect(sentTime()).toBeNull();
  });

  it("keeps the time through an unrelated save, and an old cached row stays date-only", async () => {
    await setDoctorSpecialtyArchived(booked, true);
    expect(sentTime()).toBe("10:30");
    const cached = { ...booked } as Partial<Spec>;
    delete cached.nextAppointmentTime;
    await setDoctorSpecialtyArchived(cached as Spec, false);
    expect(sentTime()).toBeNull();
  });
});

describe("follow-ups", () => {
  const task = { id: "f1", appointmentId: "a1", description: "Book scan", dueDate: "2026-12-31", reminderAt: "2026-12-20T09:00:00+00:00", completedAt: null };
  const sent = () => upsertDirect.mock.calls.at(-1)![3] as Record<string, unknown>;

  it("re-arms the reminder only when its time changed", async () => {
    await updateDoctorFollowUpTask(task, { description: "Book the scan", dueDate: "2027-01-02", reminderAt: "2026-12-20T09:00:00.000Z" });
    expect(sent()).not.toHaveProperty("reminder_sent_at");
    await updateDoctorFollowUpTask(task, { reminderAt: "2026-12-21T09:00:00.000Z" });
    expect(sent()).toHaveProperty("reminder_sent_at", null);
  });

  it("completes and reopens the same record, leaving its details alone", async () => {
    const done = await setDoctorFollowUpTaskComplete(task, true);
    expect(sent()).toMatchObject({ id: "f1", appointment_id: "a1", description: "Book scan", due_date: "2026-12-31" });
    expect(sent().completed_at).toBeTruthy();
    expect(await setDoctorFollowUpTaskComplete(done, false)).toEqual(task);
  });
});
