// StatusTag.jsx
// The coloured rounded "pill" that shows the status of a repair (e.g. "In Progress"), in the selected language.
// wrap = true lets a long label take two lines (small boxes of the Dashboard).

import { useTranslation } from '../context/LanguageContext.jsx';
import { getStatusInfo } from '../utils/repairStatuses.js';

function StatusTag({ status, wrap = false }) {
  const { t } = useTranslation();
  const info = getStatusInfo(status);

  return (
    <span className={`inline-block ${wrap ? '' : 'whitespace-nowrap'} rounded-full px-2.5 py-0.5 text-xs font-semibold ${info.className}`}>
      {t(`status.${info.value}`)}
    </span>
  );
}

export default StatusTag;
