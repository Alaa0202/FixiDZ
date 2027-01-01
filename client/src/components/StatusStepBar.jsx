// StatusStepBar.jsx
// The clickable step bar of the Repair details page (like design/screens/3-repair-details.html).
// Past steps are green with a check mark, the current step is blue with its number,
// future steps are grey. Clicking a step calls onSelect(status).
// Cancelled is not a step: when the repair is cancelled, no step is highlighted.
// On phones the labels are shorter ("statusShort" in the language files).
// An old "Under Diagnosis" repair is shown on the "In Progress" step.

import { useTranslation } from '../context/LanguageContext.jsx';
import { STATUS_STEPS, normalizeStatus } from '../utils/repairStatuses.js';

function StatusStepBar({ currentStatus, onSelect, disabled }) {
  const { t } = useTranslation();

  // Position of the current step (-1 when the repair is cancelled)
  const currentIndex = STATUS_STEPS.findIndex((step) => step.value === normalizeStatus(currentStatus));

  return (
    <div className="flex" role="group" aria-label={t('repairDetails.repairStatus')}>
      {STATUS_STEPS.map((step, index) => {
        const isPast = currentIndex !== -1 && index < currentIndex;
        const isCurrent = index === currentIndex;

        // Colours of the round dot
        let dotClass = 'border-field bg-white text-muted'; // future step
        if (isPast) dotClass = 'border-green-600 bg-green-600 text-white';
        if (isCurrent) dotClass = 'border-brand bg-brand text-white ring-4 ring-brand-light';

        // Colour of the label under the dot
        let labelClass = 'font-medium text-muted';
        if (isPast) labelClass = 'font-medium text-ink';
        if (isCurrent) labelClass = 'font-semibold text-brand-dark';

        return (
          <button
            key={step.value}
            type="button"
            onClick={() => onSelect(step.value)}
            disabled={disabled || isCurrent}
            aria-current={isCurrent ? 'step' : undefined}
            className="group relative flex min-w-0 flex-1 flex-col items-center gap-2 disabled:cursor-default"
          >
            {/* Line joining this step to the previous one (green when this step is reached).
                "end-1/2" = from the middle towards the previous step (left, or right in Arabic). */}
            {index > 0 && (
              <span
                className={`absolute end-1/2 top-4 h-1 w-full ${
                  currentIndex !== -1 && index <= currentIndex ? 'bg-green-600' : 'bg-line'
                }`}
                aria-hidden="true"
              />
            )}

            {/* The round dot: check mark for past steps, number otherwise */}
            <span
              className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 font-semibold group-enabled:group-hover:border-brand ${dotClass}`}
            >
              {isPast ? '✓' : index + 1}
            </span>

            {/* Short label on phones, full label from 768px */}
            <span className={`px-0.5 text-center text-[11px] leading-tight md:hidden ${labelClass}`}>{t(`statusShort.${step.value}`)}</span>
            <span className={`hidden text-center text-xs md:block ${labelClass}`}>{t(`status.${step.value}`)}</span>
          </button>
        );
      })}
    </div>
  );
}

export default StatusStepBar;
