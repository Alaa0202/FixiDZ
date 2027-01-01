// repairStatuses.js
// The repair statuses: the value saved in the database and the Tailwind classes of the coloured tag
// (colours from the design). The label shown on screen comes from the language files ("status" keys).
// The app uses 5 steps (like the design) + Cancelled.
// UNDER_DIAGNOSIS still exists in the database (old repairs), but it is shown as "In Progress".

import { translate } from './translate.js';

export const REPAIR_STATUSES = [
  { value: 'RECEIVED', className: 'bg-status-receivedBg text-status-receivedText' },
  { value: 'IN_PROGRESS', className: 'bg-status-progressBg text-status-progressText' },
  { value: 'WAITING_FOR_PARTS', className: 'bg-status-waitingBg text-status-waitingText' },
  { value: 'READY_FOR_PICKUP', className: 'bg-status-readyBg text-status-readyText' },
  { value: 'DELIVERED', className: 'bg-status-deliveredBg text-status-deliveredText' },
  { value: 'CANCELLED', className: 'bg-status-cancelledBg text-status-cancelledText' },
];

// The 5 steps of the step bar, in order (everything except Cancelled)
export const STATUS_STEPS = REPAIR_STATUSES.filter((status) => status.value !== 'CANCELLED');

// Old status that is no longer used: treat it as IN_PROGRESS
export function normalizeStatus(value) {
  return value === 'UNDER_DIAGNOSIS' ? 'IN_PROGRESS' : value;
}

// Finds the status info for a value like "IN_PROGRESS"
export function getStatusInfo(value) {
  const normalized = normalizeStatus(value);
  return REPAIR_STATUSES.find((status) => status.value === normalized) || REPAIR_STATUSES[0];
}

// The status name in the selected language, e.g. "IN_PROGRESS" → "In Progress" / "En cours" / "قيد الإصلاح"
export function statusLabel(value) {
  return translate(`status.${getStatusInfo(value).value}`);
}
