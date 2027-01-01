// RepairDetailsPage.jsx
// The details of one repair (like design/screens/3-repair-details.html):
// a clickable status step bar with a "Cancel repair" button, the Customer and Device cards,
// Diagnosis, Parts to be used (spare parts from the inventory), the status history (newest first)
// and the financial summary (original estimate, final cost, paid, remaining).
// "Edit Repair" opens a popup to change the repair; "Delete" removes it after a confirmation.
// "Print ticket" opens the customer ticket with its QR code; the "Customer tracking" card shows the same QR code.
// Right after creating a repair, a green banner asks to give the customer their ticket.

import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { deleteRepair, getRepair, updateRepairStatus } from '../services/api.js';
import { useTranslation } from '../context/LanguageContext.jsx';
import { statusLabel } from '../utils/repairStatuses.js';
import { categoryName, translateBuiltIn } from '../utils/translate.js';
import { formatDateTime } from '../utils/formatDate.js';
import StatusTag from '../components/StatusTag.jsx';
import Ltr from '../components/Ltr.jsx';
import StatusStepBar from '../components/StatusStepBar.jsx';
import EditRepairModal from '../components/EditRepairModal.jsx';
import FinancialSummary from '../components/FinancialSummary.jsx';
import PartsUsedSection from '../components/PartsUsedSection.jsx';
import PaymentWarrantyModal from '../components/PaymentWarrantyModal.jsx';
import ReceiptPreviewModal from '../components/ReceiptPreviewModal.jsx';
import TrackingQrCard from '../components/TrackingQrCard.jsx';

// "Samsung" + "Galaxy A52" → "Samsung Galaxy A52"
function deviceName(device) {
  return [device.brand, device.model].filter(Boolean).join(' ');
}

// Shared style of the small uppercase card titles
const cardTitleClass = 'text-[11px] font-semibold uppercase tracking-wider text-muted';

function RepairDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  // Data from the API
  const [repair, setRepair] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Changing the status
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusError, setStatusError] = useState('');

  // Edit popup and delete. The popup opens directly when coming from "Edit" in the Repairs list.
  const [editOpen, setEditOpen] = useState(Boolean(location.state && location.state.openEdit));
  const [deleting, setDeleting] = useState(false);
  const [pageMessage, setPageMessage] = useState(''); // green message after editing
  const [pageError, setPageError] = useState(''); // red message if deleting fails
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  // Green "Repair created" banner, shown when coming from the New repair page
  const [justCreated] = useState(Boolean(location.state && location.state.created));

  // Forget the "openEdit" / "created" request, so a page reload does not show the popup or banner again
  useEffect(() => {
    if (location.state && (location.state.openEdit || location.state.created)) {
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  // Load the repair when the page opens (or when the id in the address changes)
  useEffect(() => {
    let cancelled = false; // ignore the answer if the user already left the page

    async function loadRepair() {
      setLoading(true);
      setLoadError('');
      try {
        const data = await getRepair(id);
        if (!cancelled) setRepair(data);
      } catch (apiError) {
        if (!cancelled) setLoadError(apiError.message);
      }
      if (!cancelled) setLoading(false);
    }

    loadRepair();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Save a new status (a step clicked in the step bar, or CANCELLED)
  async function handleStatusChange(newStatus) {
    setSaving(true);
    setStatusMessage('');
    setStatusError('');
    setPageMessage(''); // hide an old "Repair updated" message
    try {
      const updatedRepair = await updateRepairStatus(repair.id, newStatus);
      setRepair(updatedRepair);
      setStatusMessage(t('repairDetails.statusChanged', { status: statusLabel(updatedRepair.status) }));
    } catch (apiError) {
      setStatusError(apiError.message);
    }
    setSaving(false);
  }

  // Ask for confirmation before cancelling the repair
  function handleCancelRepair() {
    if (window.confirm(t('repairDetails.confirmCancel', { code: repair.code }))) {
      handleStatusChange('CANCELLED');
    }
  }

  // The Edit popup saved the repair: show the new data and a success message
  function handleRepairSaved(updatedRepair) {
    setRepair(updatedRepair);
    setEditOpen(false);
    setStatusMessage('');
    setPageError('');
    setPageMessage(t('repairDetails.updated', { code: updatedRepair.code }));
  }

  // Ask for confirmation, delete the repair, then go back to the list with a message
  async function handleDelete() {
    if (!window.confirm(t('repairs.confirmDelete', { code: repair.code }))) {
      return;
    }
    setDeleting(true);
    setPageMessage('');
    setPageError('');
    try {
      await deleteRepair(repair.id);
      navigate('/repairs', { state: { message: t('repairs.deleted', { code: repair.code }) } });
    } catch (apiError) {
      setPageError(apiError.message);
      setDeleting(false);
    }
  }

  // "Back to repairs" link, used in the error state
  const backLink = (
    <Link to="/repairs" className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-dark hover:underline">
      {/* Back arrow, mirrored in Arabic */}
      <svg className="rtl:-scale-x-100" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      {t('newRepair.backToRepairs')}
    </Link>
  );

  // --- Loading and error states ---
  if (loading) {
    return <p className="py-10 text-center text-muted">{t('repairDetails.loading')}</p>;
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-line bg-white px-4 py-12 text-center sm:px-6">
        <p className="text-base font-semibold">{loadError}</p>
        <p className="mt-1 text-muted">{t('repairDetails.notFound')}</p>
        <div className="mt-4">{backLink}</div>
      </div>
    );
  }

  // Built-in accessories (e.g. "Charger") are shown in the selected language, typed ones as saved.
  // <bdi>: Arabic and Latin names in the same list do not mix.
  const accessoriesText =
    repair.accessories.length > 0
      ? repair.accessories.map((item, index) => (
          <span key={item.id}>
            {index > 0 && ' · '}
            <bdi>{translateBuiltIn('accessories', item.label)}</bdi>
          </span>
        ))
      : t('common.none');
  const isCancelled = repair.status === 'CANCELLED';
  const repairCount = repair.customer._count.repairs;

  return (
    <>
      {/* Page header: left = back button + title, right = Edit Repair and Delete buttons */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        {/* Square back-arrow button, breadcrumb, title with status tag, date received */}
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Link
            to="/repairs"
            aria-label={t('newRepair.backToRepairs')}
            title={t('newRepair.backToRepairs')}
            className="flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-field bg-white text-ink hover:border-brand"
          >
            <svg className="rtl:-scale-x-100" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold tracking-wider text-muted">
              <Link to="/repairs" className="tap-area hover:underline">
                {t('repairs.crumb')}
              </Link>{' '}
              <span className="inline-block rtl:-scale-x-100">›</span>{' '}
              <b className="font-semibold text-brand-dark">{t('repairDetails.crumb')}</b>
            </div>
            <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[22px] font-semibold leading-7 tracking-tight sm:text-[28px] sm:leading-[34px]">
              <span className="min-w-0 break-words">
                <Ltr>{repair.code}</Ltr> · <bdi>{deviceName(repair.device)}</bdi>
              </span>
              <StatusTag status={repair.status} />
            </h1>
            <p className="mt-0.5 text-muted">{t('repairDetails.receivedOn', { date: formatDateTime(repair.createdAt) })}</p>
          </div>
        </div>

        {/* Print ticket, Print receipt, Edit Repair and Delete buttons (top right, like the design) */}
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          {/* Opens the print-ready customer ticket (with the QR code) */}
          <Link
            to={`/repairs/${repair.id}/ticket`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-field bg-white px-3.5 font-semibold text-ink hover:border-brand"
          >
            {t('repairs.printTicket')}
          </Link>
          <button
            type="button"
            onClick={() => setReceiptOpen(true)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-field bg-white px-3.5 font-semibold text-ink hover:border-brand"
          >
            {t('repairDetails.printReceipt')}
          </button>
          {/* Same shape as the design's button: white, grey border, 44px high (like the back button) */}
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            disabled={deleting}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-field bg-white px-3.5 font-semibold text-ink hover:border-brand disabled:opacity-50"
          >
            {t('repairDetails.editRepair')}
          </button>
          {/* Same shape, red text and red border */}
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-danger bg-white px-3.5 font-semibold text-danger hover:bg-red-50 disabled:opacity-50"
          >
            {deleting ? t('repairDetails.deleting') : t('common.delete')}
          </button>
        </div>
      </div>

      {/* Banner right after creating the repair: give the customer their ticket */}
      {justCreated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
          <p className="font-medium text-green-800">{t('repairDetails.created', { code: repair.code })}</p>
          <Link
            to={`/repairs/${repair.id}/ticket`}
            className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark"
          >
            {t('repairs.printTicket')}
          </Link>
        </div>
      )}

      {/* Message after editing, or error if deleting failed */}
      {pageMessage && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 font-medium text-green-800">{pageMessage}</p>
      )}
      {pageError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-medium text-danger">{pageError}</p>}

      {/* Status card: clickable step bar + "Cancel repair" button */}
      <section className="rounded-xl border border-line bg-white px-4 pb-5 pt-6 sm:px-6 md:px-8">
        <div className="flex flex-col items-center gap-4 lg:flex-row">
          <div className="w-full flex-1">
            <StatusStepBar currentStatus={repair.status} onSelect={handleStatusChange} disabled={saving} />
          </div>

          {/* Small red button for the Cancelled status (hidden when already cancelled) */}
          {!isCancelled && (
            <button
              type="button"
              onClick={handleCancelRepair}
              disabled={saving}
              className="min-h-[44px] flex-none rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-danger hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('repairDetails.cancelRepair')}
            </button>
          )}
        </div>

        <p className="mt-3.5 text-center text-xs text-muted">
          {saving ? t('common.saving') : isCancelled ? t('repairDetails.cancelledHint') : t('repairDetails.clickStep')}
        </p>

        {/* Success or error message after changing the status */}
        {statusMessage && (
          <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 font-medium text-green-800">{statusMessage}</p>
        )}
        {statusError && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-medium text-danger">{statusError}</p>
        )}
      </section>

      {/* Main grid: details on the left (2/3), financial summary on the right (1/3) */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          {/* Customer and device cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-line bg-white px-4 py-5 sm:px-6">
              <div className={cardTitleClass}>{t('newRepair.customer')}</div>
              <div className="mb-1 mt-1.5 text-lg font-semibold">{repair.customer.name}</div>
              <div className="flex items-center gap-2.5 text-slate-600">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
                </svg>
                <Ltr>{repair.customer.phone}</Ltr>
              </div>

              {/* How many repairs this customer has in this shop (counted by the server).
                  The link opens the Repairs list searched by this customer's phone. */}
              <div className="mt-3 border-t border-line pt-3 text-[13px] text-muted">
                {t('repairDetails.repairHistory')} ·{' '}
                <Link
                  to={`/repairs?search=${encodeURIComponent(repair.customer.phone)}`}
                  className="tap-area font-semibold text-brand-dark underline hover:text-brand"
                >
                  {t('repairDetails.repairCount', { count: repairCount })}
                </Link>
              </div>
            </section>

            <section className="rounded-xl border border-line bg-white px-4 py-5 sm:px-6">
              <div className={cardTitleClass}>{t('repairDetails.device')}</div>
              <div className="mb-1 mt-1.5 text-lg font-semibold">{deviceName(repair.device)}</div>
              <p className="mt-2 text-slate-600">
                <b className="font-semibold text-ink">{t('repairDetails.type')}</b> {translateBuiltIn('deviceTypes', repair.device.type)}
              </p>
              {/* "Condition" = the repair category, like the design ("Condition: Software") */}
              <p className="mt-2 text-slate-600">
                <b className="font-semibold text-ink">{t('repairDetails.condition')}</b>{' '}
                {repair.category ? categoryName(repair.category, 'repairCategories') : t('repairDetails.notSpecified')}
              </p>
              <p className="mt-2 text-slate-600">
                <b className="font-semibold text-ink">{t('repairDetails.accessories')}</b> {accessoriesText}
              </p>
            </section>
          </div>

          {/* Customer tracking: QR code and link of the public tracking page */}
          <TrackingQrCard trackingToken={repair.trackingToken} />

          {/* Diagnosis: the problem description only */}
          <section className="rounded-xl border border-line bg-white px-4 py-5 sm:px-6">
            <div className={cardTitleClass}>{t('repairDetails.diagnosis')}</div>
            <div className="mt-3 rounded-lg border-s-4 border-blue-400 bg-brand-pale px-4 py-3">
              {repair.problemDescription || <span className="text-muted">{t('repairDetails.noDiagnosis')}</span>}
            </div>
          </section>

          {/* Parts to be used: the spare parts taken from the inventory */}
          <PartsUsedSection repair={repair} onChange={(repairParts) => setRepair((old) => ({ ...old, repairParts }))} />

          {/* Status history timeline (newest first, the API already sorts it) */}
          <section className="rounded-xl border border-line bg-white px-4 py-5 sm:px-6">
            <div className={cardTitleClass}>{t('repairDetails.statusHistory')}</div>

            {repair.statusHistory.length === 0 ? (
              <p className="mt-3 text-muted">{t('repairDetails.noStatusChanges')}</p>
            ) : (
              <ol className="mt-4 flex flex-col">
                {repair.statusHistory.map((entry, index) => (
                  <li key={entry.id} className="relative flex gap-4 pb-5 last:pb-0">
                    {/* Dot + vertical line (the line is hidden on the last item) */}
                    <div className="flex flex-col items-center">
                      <span className={`mt-1.5 h-3 w-3 flex-none rounded-full ${index === 0 ? 'bg-brand' : 'bg-field'}`} />
                      {index < repair.statusHistory.length - 1 && <span className="mt-1 w-0.5 flex-1 bg-line" />}
                    </div>
                    <div className="flex flex-col gap-1">
                      <StatusTag status={entry.status} />
                      <span className="text-xs text-muted"><bdi>{formatDateTime(entry.changedAt)}</bdi></span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* Right column: financial summary */}
        <div className="flex flex-col gap-6">
          <FinancialSummary repair={repair} onRecordPayment={() => setPaymentOpen(true)} />
        </div>
      </div>

      {/* The Edit repair popup */}
      {editOpen && <EditRepairModal repair={repair} onClose={() => setEditOpen(false)} onSaved={handleRepairSaved} />}
      {receiptOpen && <ReceiptPreviewModal repair={repair} onClose={() => setReceiptOpen(false)} />}
      {paymentOpen && (
        <PaymentWarrantyModal
          repairId={repair.id}
          onClose={() => setPaymentOpen(false)}
          onUpdated={setRepair}
        />
      )}
    </>
  );
}

export default RepairDetailsPage;
