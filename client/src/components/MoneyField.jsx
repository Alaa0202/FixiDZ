// MoneyField.jsx
// One optional amount in DA: a label, a number input with "DA" at the end, and a red error under it.
// Used by the Cost section of the Edit repair popup. "DA" is shown at the end of the field (left side in Arabic).

import { useTranslation } from '../context/LanguageContext.jsx';

function MoneyField({ label, value, onChange, error }) {
  const { t } = useTranslation();

  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[13px] font-semibold">
        {label} <i className="text-xs font-normal not-italic text-muted">{t('common.optional')}</i>
      </span>
      <div className="relative flex items-center">
        <input
          type="number"
          min="0"
          step="100"
          placeholder={t('common.notKnownYet')}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`min-h-[44px] w-full rounded-md border bg-white ps-3 pe-11 ${
            error ? 'border-danger ring-1 ring-danger' : 'border-field'
          }`}
        />
        <em className="absolute end-3 font-semibold not-italic text-muted">{t('common.currency')}</em>
      </div>
      {error && <small className="text-xs text-danger">{error}</small>}
    </label>
  );
}

export default MoneyField;
