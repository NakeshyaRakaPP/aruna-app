import { useCallback } from 'react';
import { showInfo } from '@/components/ConfirmDialog';
import {
  runCycleStatus,
  type CycleReload,
} from './cycleStatusCore';
import { updateTaskStatus } from './data';
import type { Task } from './types';

export {
  isTaskCycleBusy,
  releaseTaskCycle,
  tryAcquireTaskCycle,
  type CycleReload,
} from './cycleStatusCore';

// Siklus status dari tap fase bulan. Logikanya di
// cycleStatusCore (busy bersama antar-tab, rollback hanya kalau
// update server gagal, reload gagal mempertahankan optimistis).
export function useCycleStatus() {
  return useCallback(
    (task: Task, apply: (updated: Task) => void, reload: CycleReload) =>
      runCycleStatus(task, apply, reload, {
        update: updateTaskStatus,
        notify: (title, message) => {
          showInfo(title, message);
        },
      }),
    []
  );
}
