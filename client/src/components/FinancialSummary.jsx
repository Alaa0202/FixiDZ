// FinancialSummary.jsx
// The dark "FINANCIAL SUMMARY" card of the Repair details page (like design/screens/3-repair-details.html):
// original estimate, final cost, amount paid, remaining balance, and a "Record Payment" button.
// Amount due = final cost if there is one, otherwise the original estimate (BR-03).
// An empty price is shown as "Price not yet determined", never 0 (FR-11).

import { formatPrice } from '../utils/formatPrice.js';
import { useTranslation } from '../context/LanguageContext.jsx';
import Ltr from './Ltr.jsx';

function FinancialSummary({ repair, onRecordPayment }) {
  const { t } = useTranslation();

  // Amount paid = sum of all recorded payments.
  const amountPaid = repair.payments.reduce((sum, payment) => sum + payment.amount, 0);

  // What the customer has to pay in the end
  const amountDue = repair.finalPrice !== null ? repair.finalPrice : repair.price;
  const remainingBalance = amountDue === null ? null : amountDue - amountPaid;

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-navy p-4 sm:p-6 text-white">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">{t('financial.title')}</div>

      {/* Original estimate */}
      <div className="flex items-center justify-between gap-3 text-slate-200">
        <span>{t('editRepair.originalEstimate')}</span>
        <b className="text-end font-semibold text-white"><Ltr>{formatPrice(repair.price)}</Ltr></b>
      </div>

      {/* Final cost (big number) */}
      <div className="flex items-baseline justify-between gap-3 border-t border-white/15 pt-3.5 text-slate-200">
        <span>{t('editRepair.finalCost')}</span>
        {repair.finalPrice !== null ? (
          <b className="text-[28px] font-semibold leading-8 text-white"><Ltr>{formatPrice(repair.finalPrice)}</Ltr></b>
        ) : (
          <b className="text-end font-semibold text-white"><Ltr>{formatPrice(null)}</Ltr></b>
        )}
      </div>

      {/* Amount paid (green) */}
      <div className="flex items-center justify-between gap-3 text-green-400">
        <span>{t('financial.amountPaid')}</span>
        <b className="font-semibold"><Ltr>{formatPrice(amountPaid)}</Ltr></b>
      </div>

      {/* Remaining balance = amount due − amount paid */}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-white/10 p-3 text-slate-200">
        <span>{t('financial.remainingBalance')}</span>
        <b className="text-end font-semibold text-amber-400">
          {remainingBalance === null ? t('common.notAvailable') : <Ltr>{formatPrice(remainingBalance)}</Ltr>}
        </b>
      </div>

      <button
        type="button"
        onClick={onRecordPayment}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-brand font-semibold text-white hover:bg-brand-dark"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        {t('financial.recordPayment')}
      </button>
    </section>
  );
}

export default FinancialSummary;
