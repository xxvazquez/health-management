// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { leaveScreen } from "@/lib/leaveScreen";

const session = { user: { id: "u1" } };
const followUp = { id: "f1", appointmentId: "a1", description: "Book scan", dueDate: null, reminderAt: null, completedAt: null as string | null };
const save = vi.hoisted(() => ({ finish: () => {} }));

vi.mock("@/lib/supabase/AuthContext", () => ({ useAuth: () => ({ session, loading: false }) }));
vi.mock("@/lib/useCareLog", () => ({ useCareLog: () => ({}) }));
vi.mock("@/lib/usePreferences", () => ({ usePreferences: () => ({ prefs: {} }), applyOrder: (rows: unknown[]) => rows }));
vi.mock("@/lib/supabase/doctors", async (original) => ({
  ...(await original<typeof import("@/lib/supabase/doctors")>()),
  fetchDoctorSpecialties: async () => [],
  fetchDoctors: async () => [],
  fetchDoctorAppointments: async () => [],
  fetchDoctorFollowUpTasks: async () => [{ ...followUp }],
  setDoctorFollowUpTaskComplete: (task: typeof followUp, done: boolean) =>
    new Promise((resolve) => {
      save.finish = () => {
        followUp.completedAt = done ? "2026-12-22T10:00:00Z" : null;
        resolve({ ...task, completedAt: followUp.completedAt });
      };
    }),
}));

const { useDoctors } = await import("./useDoctors");

beforeEach(() => {
  followUp.completedAt = null;
});
afterEach(leaveScreen);

it("shows a follow-up as done at once, and can reopen it", async () => {
  const { result } = renderHook(() => useDoctors());
  await waitFor(() => expect(result.current.tasks.data[0]?.id).toBe("f1"));
  act(() => void result.current.tasks.setComplete("f1", true));
  expect(result.current.tasks.data[0].completedAt).toBeTruthy();
  await act(async () => save.finish());
  act(() => void result.current.tasks.setComplete("f1", false));
  expect(result.current.tasks.data[0].completedAt).toBeNull();
  await act(async () => save.finish());
});

it("reaches the next screen when the tick saves after leaving this one", async () => {
  const agenda = renderHook(() => useDoctors());
  await waitFor(() => expect(agenda.result.current.tasks.data[0]?.id).toBe("f1"));
  const { setComplete } = agenda.result.current.tasks;
  agenda.unmount();
  void setComplete("f1", true);
  const health = renderHook(() => useDoctors());
  await waitFor(() => expect(health.result.current.tasks.data[0]?.completedAt).toBeNull());
  await act(async () => save.finish());
  await waitFor(() => expect(health.result.current.tasks.data[0].completedAt).toBeTruthy());
});
