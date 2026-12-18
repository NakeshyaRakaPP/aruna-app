import type { Task, TaskStatus } from './types';

export const nextStatus: Record<TaskStatus, TaskStatus> = {
  Todo: 'In Progress',
  'In Progress': 'Done',
  Done: 'Todo',
};

// completed_at hanya berubah saat status benar-benar berpindah:
// Done -> Done mempertahankan waktu selesai aslinya (Summit Day
// tidak bergeser gara-gara edit judul / tap Done sekali lagi),
// masuk Done mengisi sekarang, keluar Done mengosongkan.
export function completedAtFor(
  previousStatus: TaskStatus,
  previousCompletedAt: string | null,
  next: TaskStatus,
  now: string = new Date().toISOString()
): string | null {
  if (next !== 'Done') return null;
  if (previousStatus === 'Done' && previousCompletedAt) {
    return previousCompletedAt;
  }
  return now;
}

// Set sibuk BERSAMA untuk semua layar/tab: Dashboard, Tasks,
// Calendar, dan Task Detail memakai kunci yang sama per tugas,
// jadi tap fase bulan di satu tab tidak balapan dengan tap di
// tab lain untuk tugas yang sama.
const busyTaskIds = new Set<string>();

export function tryAcquireTaskCycle(taskId: string): boolean {
  if (busyTaskIds.has(taskId)) return false;
  busyTaskIds.add(taskId);
  return true;
}

export function releaseTaskCycle(taskId: string): void {
  busyTaskIds.delete(taskId);
}

export function isTaskCycleBusy(taskId: string): boolean {
  return busyTaskIds.has(taskId);
}

// reload boleh mengembalikan pesan error (string) kalau muat
// ulangnya gagal; void/null berarti berhasil.
export type CycleReload = () =>
  | void
  | string
  | null
  | Promise<void | string | null>;

export interface CycleDeps {
  update: (
    task: Task,
    status: TaskStatus
  ) => Promise<{ message: string } | null>;
  notify: (title: string, message: string) => void;
}

// Inti siklus status (tanpa React/RN supaya bisa diuji):
// - satu tugas hanya punya satu update berjalan di seluruh app,
// - tampilan optimistis langsung berubah,
// - server menolak update -> rollback ke status semula,
// - update BERHASIL tapi muat ulang gagal -> tampilan optimistis
//   DIPERTAHANKAN (server sudah berubah; rollback justru membuat
//   tampilan bohong) dan kegagalan muat ulang dilaporkan.
export async function runCycleStatus(
  task: Task,
  apply: (updated: Task) => void,
  reload: CycleReload,
  deps: CycleDeps
): Promise<void> {
  if (!tryAcquireTaskCycle(task.id)) return;
  const status = nextStatus[task.status];
  try {
    // Apply optimistis di dalam try: kalau apply melempar, kunci
    // sibuk tetap dilepas finally di bawah, bukan bocor selamanya.
    apply({
      ...task,
      status,
      completed_at: completedAtFor(task.status, task.completed_at, status),
    });
    let error: { message: string } | null;
    try {
      error = await deps.update(task, status);
    } catch (e) {
      error = {
        message: e instanceof Error ? e.message : 'Please try again.',
      };
    }
    if (error) {
      apply(task);
      deps.notify('Could not update status', error.message);
      return;
    }
    try {
      const reloadError = await reload();
      if (typeof reloadError === 'string' && reloadError) {
        deps.notify(
          'Status updated',
          `The new status is saved, but the list could not be refreshed: ${reloadError}`
        );
      }
    } catch (e) {
      deps.notify(
        'Status updated',
        `The new status is saved, but the list could not be refreshed: ${
          e instanceof Error ? e.message : 'Please try again.'
        }`
      );
    }
  } finally {
    releaseTaskCycle(task.id);
  }
}
