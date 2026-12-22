"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/supabase/AuthContext";
import {
  createDoctor,
  createDoctorAppointment,
  createDoctorFollowUpTask,
  createDoctorSpecialty,
  deleteDoctor,
  deleteDoctorAppointment,
  deleteDoctorFollowUpTask,
  deleteDoctorSpecialty,
  ensureDoctorSpecialties,
  fetchDoctorAppointments,
  fetchDoctorFollowUpTasks,
  fetchDoctorSpecialties,
  fetchDoctors,
  renameDoctorSpecialty,
  setDoctorFollowUpTaskComplete,
  setDoctorSpecialtyArchived,
  setDoctorSpecialtyNextAppointment,
  nextAppointmentTimeFor,
  updateDoctor,
  updateDoctorAppointment,
  updateDoctorFollowUpTask,
  type AppointmentPatch,
  type Doctor,
  type DoctorAppointment,
  type DoctorFollowUpTask,
  type DoctorPatch,
  type DoctorSpecialty,
  type FollowUpTaskPatch,
  type NewDoctorInput,
  type NewFollowUpTaskInput,
} from "@/lib/supabase/doctors";
import { buildDemoDoctorAppointments, buildDemoDoctorFollowUpTasks, buildDemoDoctorSpecialties, buildDemoDoctors } from "@/lib/demoDoctors";
import { useCareLog } from "@/lib/useCareLog";
import { emitCloudRefresh } from "@/lib/cloudRefresh";
import { useSnapshotCache } from "@/lib/useSnapshotCache";
import { applyOrder, usePreferences } from "@/lib/usePreferences";

const DOCTORS_TABLES = ["doctor_specialties", "doctors", "doctor_appointments", "doctor_appointment_tasks"] as const;

interface DoctorsBundle {
  specialties: DoctorSpecialty[];
  doctors: Doctor[];
  appointments: DoctorAppointment[];
  tasks: DoctorFollowUpTask[];
}

/** Survives navigation away from Doctors and back so returning doesn't
 * re-flash "Loading…" — same cross-nav cache pattern as
 * usePersonalReminderBoards. Keyed by user id; cleared on sign-out. */
let cache: { userId: string; specialties: DoctorSpecialty[]; doctors: Doctor[]; appointments: DoctorAppointment[]; tasks: DoctorFollowUpTask[] } | null = null;

/** Every mounted copy of this hook, told when a follow-up is ticked: a tick
 * made just before leaving Agenda saves once Health is already open. */
const taskListeners = new Set<(task: DoctorFollowUpTask) => void>();

export interface LogAppointmentInput {
  /** Exactly one of these is set. */
  doctorId: string | null;
  newDoctor: NewDoctorInput | null;
  appointmentAt: string;
  reason: string;
  followUpNotes: string;
  notes: string;
  tasks: NewFollowUpTaskInput[];
}

function demoId(prefix: string): string {
  return `demo-${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/** All state + handlers behind the Medical page — the direct-to-Supabase
 * counterpart to usePersonalReminderBoards. Signed out shows interactive
 * example data held only in local state. */
export function useDoctors() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user?.id ?? null;
  const isDemo = !authLoading && !session;
  const seed = cache && cache.userId === userId ? cache : null;

  const { prefs } = usePreferences();
  const [specialties, setSpecialties] = useState<DoctorSpecialty[]>(() => seed?.specialties ?? buildDemoDoctorSpecialties());
  const [doctors, setDoctors] = useState<Doctor[]>(() => seed?.doctors ?? buildDemoDoctors());
  const [appointments, setAppointments] = useState<DoctorAppointment[]>(() => seed?.appointments ?? buildDemoDoctorAppointments());
  const [tasks, setTasks] = useState<DoctorFollowUpTask[]>(() => seed?.tasks ?? buildDemoDoctorFollowUpTasks());
  const [loading, setLoading] = useState(seed === null);
  const [error, setError] = useState(false);

  const careLog = useCareLog();

  const { persist } = useSnapshotCache<DoctorsBundle>({
    feature: "doctors",
    tables: DOCTORS_TABLES,
    userId,
    isDemo: isDemo || authLoading,
    seeded: seed !== null,
    fetcher: async () => {
      const [s, d, a, t] = await Promise.all([
        fetchDoctorSpecialties(),
        fetchDoctors(),
        fetchDoctorAppointments(),
        fetchDoctorFollowUpTasks(),
      ]);
      return { specialties: s, doctors: d, appointments: a, tasks: t };
    },
    apply: ({ specialties: s, doctors: d, appointments: a, tasks: t }) => {
      setSpecialties(s);
      setDoctors(d);
      setAppointments(a);
      setTasks(t);
      setError(false);
    },
    onSettled: () => setLoading(false),
    onError: () => setError(true),
  });

  useEffect(() => {
    if (isDemo || !userId) {
      cache = null;
      return;
    }
    if (!loading) {
      cache = { userId, specialties, doctors, appointments, tasks };
      persist({ specialties, doctors, appointments, tasks });
    }
  }, [userId, isDemo, loading, specialties, doctors, appointments, tasks, persist]);

  // --- Specialties ---
  const ensureSpecialties = useCallback(
    async (names: string[] = []) => {
      if (isDemo) return;
      try {
        setSpecialties(await ensureDoctorSpecialties(names));
      } catch (err) {
        console.error("ensureDoctorSpecialties failed", err);
      }
    },
    [isDemo],
  );

  const createSpecialty = useCallback(
    async (name: string) => {
      if (isDemo) {
        setSpecialties((prev) => [...prev, { id: demoId("spec"), name: name.trim(), nextAppointmentDate: null, nextAppointmentTime: null, isArchived: false, icon: null, color: null }].sort((a, b) => a.name.localeCompare(b.name)));
        return;
      }
      const created = await createDoctorSpecialty(name);
      setSpecialties((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    },
    [isDemo],
  );

  const renameSpecialty = useCallback(
    async (id: string, name: string) => {
      const current = specialties.find((s) => s.id === id);
      setSpecialties((prev) => prev.map((s) => (s.id === id ? { ...s, name: name.trim() } : s)).sort((a, b) => a.name.localeCompare(b.name)));
      if (!isDemo && current) await renameDoctorSpecialty(current, { name }).catch((err) => console.error("renameDoctorSpecialty failed", err));
    },
    [isDemo, specialties],
  );

  const archiveSpecialty = useCallback(
    async (id: string, archived: boolean) => {
      const current = specialties.find((s) => s.id === id);
      setSpecialties((prev) => prev.map((s) => (s.id === id ? { ...s, isArchived: archived } : s)));
      if (!isDemo && current) await setDoctorSpecialtyArchived(current, archived).catch((err) => console.error("setDoctorSpecialtyArchived failed", err));
    },
    [isDemo, specialties],
  );

  const removeSpecialty = useCallback(
    async (id: string) => {
      setSpecialties((prev) => prev.filter((s) => s.id !== id));
      if (!isDemo) await deleteDoctorSpecialty(id).catch((err) => console.error("deleteDoctorSpecialty failed", err));
    },
    [isDemo],
  );

  const setNextAppointment = useCallback(
    async (specialtyName: string, date: string | null, time: string | null = null) => {
      const key = specialtyName.trim().toLowerCase();
      const current = specialties.find((s) => s.name.toLowerCase() === key) ?? null;
      const when = { nextAppointmentDate: date, nextAppointmentTime: nextAppointmentTimeFor(current, date, time) };
      if (isDemo) {
        setSpecialties((prev) =>
          current
            ? prev.map((s) => (s.id === current.id ? { ...s, ...when } : s))
            : [...prev, { id: demoId("spec"), name: specialtyName.trim(), ...when, isArchived: false, icon: null, color: null }].sort((a, b) => a.name.localeCompare(b.name)),
        );
        return;
      }
      if (current) setSpecialties((prev) => prev.map((s) => (s.id === current.id ? { ...s, ...when } : s)));
      const saved = await setDoctorSpecialtyNextAppointment(current, specialtyName, date, time);
      if (!current) setSpecialties((prev) => [...prev, saved].sort((a, b) => a.name.localeCompare(b.name)));
    },
    [isDemo, specialties],
  );

  // --- Doctors ---
  const addDoctor = useCallback(
    async (input: NewDoctorInput): Promise<Doctor> => {
      if (isDemo) {
        const d: Doctor = {
          id: demoId("doctor"),
          name: input.name.trim(),
          specialty: input.specialty.trim(),
          rating: input.rating,
          language: input.language,
          notes: input.notes?.trim() || null,
          createdAt: new Date().toISOString(),
        };
        setDoctors((prev) => [...prev, d].sort((a, b) => a.name.localeCompare(b.name)));
        return d;
      }
      const created = await createDoctor(input);
      setDoctors((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      return created;
    },
    [isDemo],
  );

  const editDoctor = useCallback(
    async (id: string, patch: DoctorPatch) => {
      const current = doctors.find((d) => d.id === id);
      setDoctors((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)).sort((a, b) => a.name.localeCompare(b.name)));
      if (!isDemo && current) {
        const updated = await updateDoctor(current, patch);
        setDoctors((prev) => prev.map((d) => (d.id === id ? updated : d)).sort((a, b) => a.name.localeCompare(b.name)));
      }
    },
    [isDemo, doctors],
  );

  const removeDoctor = useCallback(
    async (id: string) => {
      if (isDemo) {
        setDoctors((prev) => prev.filter((d) => d.id !== id));
        return;
      }
      // The `on delete restrict` FK from doctor_appointments can't be
      // checked once the delete is queued offline — catch it here (the UI
      // already only offers Delete for a doctor with no appointments).
      if (appointments.some((a) => a.doctorId === id)) throw new Error("Delete this doctor's appointments first.");
      await deleteDoctor(id);
      setDoctors((prev) => prev.filter((d) => d.id !== id));
    },
    [isDemo, appointments],
  );

  // --- Appointments ---
  const logAppointment = useCallback(
    async (input: LogAppointmentInput) => {
      if (isDemo) {
        let doctorId = input.doctorId;
        let specialty = doctors.find((d) => d.id === doctorId)?.specialty ?? "";
        if (input.newDoctor) {
          doctorId = demoId("doctor");
          specialty = input.newDoctor.specialty.trim();
          const newDoc: Doctor = {
            id: doctorId,
            name: input.newDoctor.name.trim(),
            specialty,
            rating: input.newDoctor.rating,
            language: input.newDoctor.language,
            notes: input.newDoctor.notes?.trim() || null,
            createdAt: new Date().toISOString(),
          };
          setDoctors((prev) => [...prev, newDoc].sort((a, b) => a.name.localeCompare(b.name)));
        }
        const apptId = demoId("appt");
        setAppointments((prev) => [
          {
            id: apptId,
            doctorId: doctorId as string,
            specialty,
            appointmentAt: input.appointmentAt,
            reason: input.reason.trim() || null,
            followUpNotes: input.followUpNotes.trim() || null,
            notes: input.notes.trim() || null,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        if (input.tasks.length) {
          setTasks((prev) => [
            ...prev,
            ...input.tasks.map((t) => ({ id: demoId("task"), appointmentId: apptId, description: t.description.trim(), dueDate: t.dueDate, reminderAt: t.reminderAt, completedAt: null })),
          ]);
        }
        return;
      }

      let doctorId = input.doctorId;
      let specialty = doctors.find((d) => d.id === doctorId)?.specialty ?? "";
      if (input.newDoctor) {
        await ensureSpecialties([input.newDoctor.specialty]);
        const created = await createDoctor(input.newDoctor);
        setDoctors((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        doctorId = created.id;
        specialty = created.specialty;
      }
      if (!doctorId) throw new Error("Pick or add a doctor first.");
      const appt = await createDoctorAppointment({
        doctorId,
        specialty,
        appointmentAt: input.appointmentAt,
        reason: input.reason,
        followUpNotes: input.followUpNotes,
        notes: input.notes,
      });
      setAppointments((prev) => [appt, ...prev].sort((a, b) => b.appointmentAt.localeCompare(a.appointmentAt)));
      for (const t of input.tasks) {
        const created = await createDoctorFollowUpTask(appt.id, t);
        setTasks((prev) => [...prev, created]);
      }
    },
    [isDemo, doctors, ensureSpecialties],
  );

  const editAppointment = useCallback(
    async (id: string, patch: AppointmentPatch) => {
      const current = appointments.find((a) => a.id === id);
      setAppointments((prev) =>
        prev
          .map((a) =>
            a.id === id
              ? { ...a, appointmentAt: patch.appointmentAt ?? a.appointmentAt, reason: patch.reason ?? a.reason, followUpNotes: patch.followUpNotes ?? a.followUpNotes, notes: patch.notes ?? a.notes }
              : a,
          )
          .sort((x, y) => y.appointmentAt.localeCompare(x.appointmentAt)),
      );
      if (!isDemo && current) {
        const updated = await updateDoctorAppointment(current, patch);
        setAppointments((prev) => prev.map((a) => (a.id === id ? updated : a)).sort((x, y) => y.appointmentAt.localeCompare(x.appointmentAt)));
      }
    },
    [isDemo, appointments],
  );

  const removeAppointment = useCallback(
    async (id: string) => {
      setAppointments((prev) => prev.filter((a) => a.id !== id));
      setTasks((prev) => prev.filter((t) => t.appointmentId !== id));
      if (!isDemo) await deleteDoctorAppointment(id).catch((err) => console.error("deleteDoctorAppointment failed", err));
    },
    [isDemo],
  );

  // --- Follow-up tasks ---
  const addTask = useCallback(
    async (appointmentId: string, input: NewFollowUpTaskInput) => {
      if (isDemo) {
        setTasks((prev) => [...prev, { id: demoId("task"), appointmentId, description: input.description.trim(), dueDate: input.dueDate, reminderAt: input.reminderAt, completedAt: null }]);
        return;
      }
      const created = await createDoctorFollowUpTask(appointmentId, input);
      setTasks((prev) => [...prev, created]);
    },
    [isDemo],
  );

  const editTask = useCallback(
    async (id: string, patch: FollowUpTaskPatch) => {
      const current = tasks.find((t) => t.id === id);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, description: patch.description ?? t.description, dueDate: patch.dueDate === undefined ? t.dueDate : patch.dueDate, reminderAt: patch.reminderAt === undefined ? t.reminderAt : patch.reminderAt } : t,
        ),
      );
      if (!isDemo && current) {
        const updated = await updateDoctorFollowUpTask(current, patch);
        setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      }
    },
    [isDemo, tasks],
  );

  const taskListener = useRef<((task: DoctorFollowUpTask) => void) | null>(null);
  useEffect(() => {
    const listener = (task: DoctorFollowUpTask) => setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    taskListener.current = listener;
    taskListeners.add(listener);
    return () => {
      taskListeners.delete(listener);
      taskListener.current = null;
    };
  }, []);

  const setTaskComplete = useCallback(
    async (id: string, done: boolean) => {
      const current = tasks.find((t) => t.id === id);
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completedAt: done ? new Date().toISOString() : null } : t)));
      if (!isDemo && current) {
        const updated = await setDoctorFollowUpTaskComplete(current, done);
        taskListeners.forEach((notify) => notify(updated));
        // The next screen may have fetched its copy before this save landed.
        if (!taskListener.current) emitCloudRefresh();
      }
    },
    [isDemo, tasks],
  );

  const removeTask = useCallback(
    async (id: string) => {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      if (!isDemo) await deleteDoctorFollowUpTask(id).catch((err) => console.error("deleteDoctorFollowUpTask failed", err));
    },
    [isDemo],
  );

  // Doctor types in the account's own order from Settings (drag ≡).
  const orderedSpecialties = applyOrder(specialties, prefs.orders?.doctorTypes, (sp) => sp.name.toLowerCase());

  return {
    isDemo,
    loading: (!isDemo && loading) || careLog.loading,
    error: error || careLog.error,
    specialties: { data: orderedSpecialties, ensure: ensureSpecialties, create: createSpecialty, rename: renameSpecialty, archive: archiveSpecialty, remove: removeSpecialty, setNextAppointment },
    doctors: { data: doctors, create: addDoctor, edit: editDoctor, remove: removeDoctor },
    appointments: { data: appointments, log: logAppointment, edit: editAppointment, remove: removeAppointment },
    tasks: { data: tasks, add: addTask, edit: editTask, setComplete: setTaskComplete, remove: removeTask },
    careLog: { data: careLog.data, supplements: careLog.supplements, add: careLog.add, edit: careLog.edit, remove: careLog.remove },
  };
}
