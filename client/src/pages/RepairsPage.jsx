// RepairsPage.jsx
// The list of repairs of the logged-in shop (like design/screens/2-repairs-list.html):
// search box, status filter, date filter, and a table. Shows a friendly message when empty.
// Clicking a row opens its details. Each row has a ☰ menu: Edit, Print ticket, Delete.
// The search box and the status filter can be prefilled from the address,
// e.g. /repairs?search=0555123456 or /repairs?status=READY_FOR_PICKUP.

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { deleteRepair, getRepairs } from '../services/api.js';
import { useTranslation } from '../context/LanguageContext.jsx';
import { REPAIR_STATUSES } from '../utils/repairStatuses.js';
import { translateBuiltIn } from '../utils/translate.js';
import { formatPrice } from '../utils/formatPrice.js';
import { formatDate } from '../utils/formatDate.js';
import StatusTag from '../components/StatusTag.jsx';
import Ltr from '../components/Ltr.jsx';

// Options of the date filter (value sent to the API; the label is "repairs.dateOptions.<value>")
const DATE_OPTIONS = ['all', 'today', 'week', 'month'];

// Avatar colours, picked from the customer id so a customer always has the same colour
const AVATAR_COLOURS = [
  'bg-brand-light text-brand-dark',
  'bg-pink-100 text-pink-700',
  'bg-green-100 text-green-700',
  'bg-violet-100 text-violet-700',
];

// "Yacine Benali" → "YB"
function getInitials(name) {
  return name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

// "Samsung" + "Galaxy A52" → "Samsung Galaxy A52"
function deviceName(device) {
  return [device.brand, device.model].filter(Boolean).join(' ');
}

// Shared style of the filter labels and selects
const filterLabelClass = 'flex flex-1 flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted sm:flex-none';
const selectClass = 'w-full min-h-[44px] rounded-md border border-field bg-white px-3 text-sm font-normal normal-case tracking-normal text-ink';

function RepairsPage() {
  const location = useLocation();
  const navigate = useNavigate(); // used to open a repair when its row is clicked
  const { t } = useTranslation();

  const [searchParams] = useSearchParams();

  // Filters (the search and the status start with ?search= and ?status= from the address, if any).
  // An unknown status in the address is ignored, so the list still loads.
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState(
    REPAIR_STATUSES.some((option) => option.value === searchParams.get('status')) ? searchParams.get('status') : ''
  );
  const [date, setDate] = useState('all');

  // Data from the API
  const [repairs, setRepairs] = useState([]);
  const [total, setTotal] = useState(null); // null until the first answer, so "0 total" is never shown while loading
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Id of the repair whose Actions menu is open (null = all menus closed)
  const [openMenuId, setOpenMenuId] = useState(null);

  // Green message: sent by another page (repair created / deleted), or set here after a delete
  const [successMessage, setSuccessMessage] = useState((location.state && location.state.message) || '');
  // Red message if deleting from the menu fails
  const [actionError, setActionError] = useState('');

  // The search text of the last load, to know if the user is typing
  const lastSearch = useRef(search);

  // Load the repairs when the page opens and each time a filter changes.
  // Only typing in the search box waits 300 ms; everything else starts at once.
  useEffect(() => {
    let cancelled = false; // ignore old answers if the filters changed again
    const delay = search === lastSearch.current ? 0 : 300;
    lastSearch.current = search;

    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const data = await getRepairs({ search: search.trim(), status, date });
        if (!cancelled) {
          setRepairs(data.repairs);
          setTotal(data.total);
        }
      } catch (apiError) {
        if (!cancelled) setError(apiError.message);
      }
      if (!cancelled) setLoading(false);
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, status, date]);

  // Close the open Actions menu when the user clicks anywhere else or presses Escape
  useEffect(() => {
    if (openMenuId === null) return;

    function closeMenu() {
      setOpenMenuId(null);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpenMenuId(null);
    }

    document.addEventListener('click', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [openMenuId]);

  // "Delete" in the ☰ menu: confirm, delete, then remove the row from the table
  async function handleDelete(repair) {
    setOpenMenuId(null);
    if (!window.confirm(t('repairs.confirmDelete', { code: repair.code }))) {
      return;
    }
    setSuccessMessage('');
    setActionError('');
    try {
      await deleteRepair(repair.id);
      setRepairs(repairs.filter((item) => item.id !== repair.id));
      setTotal(total - 1);
      setSuccessMessage(t('repairs.deleted', { code: repair.code }));
    } catch (apiError) {
      setActionError(apiError.message);
    }
  }

  // Reset every filter
  function clearFilters() {
    setSearch('');
    setStatus('');
    setDate('all');
  }

  return (
    <>
      {/* Page header: breadcrumb, title with total, New Repair button */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold tracking-wider text-muted">
            {t('common.management')} <span className="inline-block rtl:-scale-x-100">›</span>{' '}
            <b className="font-semibold text-brand-dark">{t('repairs.crumb')}</b>
          </div>
          <h1 className="flex items-center gap-3 text-[28px] font-semibold leading-[34px] tracking-tight">
            {t('repairs.title')}
            {/* Hidden if the first load failed: the total is not known */}
            {(total !== null || loading) && (
              <span className="rounded-full bg-status-receivedBg px-2.5 py-0.5 text-xs font-semibold text-status-receivedText">
                {total === null ? t('common.loading') : t('repairs.total', { count: total })}
              </span>
            )}
          </h1>
        </div>
        <Link
          to="/repairs/new"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-brand px-3.5 font-semibold text-white hover:bg-brand-dark"
        >
          <span className="text-lg leading-none">+</span> {t('repairs.newRepair')}
        </Link>
      </div>

      {/* Success message after creating or deleting a repair, error if deleting failed */}
      {successMessage && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 font-medium text-green-800">{successMessage}</p>
      )}
      {actionError && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-medium text-danger">{actionError}</p>}

      <section className="rounded-xl border border-line bg-white">
        {/* Filter bar */}
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3 px-4 py-4 sm:gap-y-4 sm:px-6">
          <div className="relative flex w-full items-center sm:w-auto sm:min-w-[240px] sm:flex-1">
            <svg className="absolute start-3 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              type="search"
              aria-label={t('repairs.searchLabel')}
              placeholder={t('repairs.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-field bg-white pe-3 ps-10"
            />
          </div>

          <label className={filterLabelClass}>
            {t('repairs.status')}
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
              <option value="">{t('repairs.allStatuses')}</option>
              {REPAIR_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(`status.${option.value}`)}
                </option>
              ))}
            </select>
          </label>

          <label className={filterLabelClass}>
            {t('repairs.date')}
            <select value={date} onChange={(e) => setDate(e.target.value)} className={selectClass}>
              {DATE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`repairs.dateOptions.${option}`)}
                </option>
              ))}
            </select>
          </label>

          {/* Always visible, like the design: resets search, status and date */}
          <button type="button" onClick={clearFilters} className="min-h-[44px] w-full text-[13px] sm:w-auto font-semibold text-brand-dark hover:underline">
            {t('repairs.clearFilters')}
          </button>
        </div>

        {/* Table of repairs (cards on small screens, see "table-cards" in index.css).
            Nothing is cut off here, so the ☰ menu can go past the table */}
        <div className="border-t border-line">
          <table className="table-cards w-full border-collapse">
            <thead>
              <tr className="bg-page text-start text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th className="border-b border-line px-3 py-1.5 xl:px-6">{t('repairs.columns.customer')}</th>
                <th className="border-b border-line px-3 py-1.5 xl:px-6">{t('repairs.columns.device')}</th>
                <th className="border-b border-line px-3 py-1.5 xl:px-6">{t('repairs.columns.received')}</th>
                <th className="border-b border-line px-3 py-1.5 xl:px-6">{t('repairs.columns.status')}</th>
                <th className="border-b border-line px-3 py-1.5 xl:px-6">{t('repairs.columns.cost')}</th>
                <th className="border-b border-line px-3 py-1.5 xl:px-6 text-end">{t('repairs.columns.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {repairs.map((repair) => (
                // Clicking anywhere on the row opens the details page of this repair
                <tr
                  key={repair.id}
                  onClick={() => navigate(`/repairs/${repair.id}`)}
                  className="cursor-pointer border-b border-line last:border-b-0 hover:bg-page"
                >
                  <td className="card-title px-3 py-3.5 xl:px-6">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold ${
                          AVATAR_COLOURS[repair.customer.id % AVATAR_COLOURS.length]
                        }`}
                      >
                        {getInitials(repair.customer.name)}
                      </span>
                      <div>
                        {/* A real link too, so keyboard users can open the repair */}
                        <Link to={`/repairs/${repair.id}`} className="tap-area font-semibold hover:underline">
                          {repair.customer.name}
                        </Link>
                        <small className="block text-xs text-muted">
                          <Ltr>{repair.customer.phone}</Ltr> · <Ltr>{repair.code}</Ltr>
                        </small>
                      </div>
                    </div>
                  </td>
                  <td data-label={t('repairs.columns.device')} className="px-3 py-3.5 xl:px-6">
                    {deviceName(repair.device)}
                    <small className="block text-xs text-muted">{translateBuiltIn('deviceTypes', repair.device.type)}</small>
                  </td>
                  <td data-label={t('repairs.columns.received')} className="px-3 py-3.5 xl:whitespace-nowrap xl:px-6"><bdi>{formatDate(repair.createdAt)}</bdi></td>
                  <td data-label={t('repairs.columns.status')} className="px-3 py-3.5 xl:px-6">
                    <StatusTag status={repair.status} />
                  </td>
                  <td data-label={t('repairs.columns.cost')} className="px-3 py-3.5 xl:px-6">
                    {/* The final cost with "final" if it exists, otherwise the estimate with "est." */}
                    {repair.finalPrice !== null ? (
                      <>
                        <b className="font-semibold"><Ltr>{formatPrice(repair.finalPrice)}</Ltr></b>{' '}
                        <small className="text-xs text-muted">{t('repairs.final')}</small>
                      </>
                    ) : repair.price !== null ? (
                      <>
                        <b className="font-semibold"><Ltr>{formatPrice(repair.price)}</Ltr></b>{' '}
                        <small className="text-xs text-muted">{t('repairs.estimate')}</small>
                      </>
                    ) : (
                      <span className="text-muted"><Ltr>{formatPrice(null)}</Ltr></span>
                    )}
                  </td>

                  {/* Actions menu. stopPropagation: clicks here must not open the row */}
                  <td className="card-actions px-3 py-3.5 text-end xl:px-6" onClick={(event) => event.stopPropagation()}>
                    <div className="relative inline-block">
                      <button
                        type="button"
                        aria-label={t('repairs.actionsFor', { code: repair.code })}
                        aria-expanded={openMenuId === repair.id}
                        onClick={() => setOpenMenuId(openMenuId === repair.id ? null : repair.id)}
                        className={`flex h-11 w-11 items-center justify-center rounded-lg border ${
                          openMenuId === repair.id
                            ? 'border-brand bg-brand-light text-brand-dark'
                            : 'border-line bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                          <path d="M4 6h16M4 12h16M4 18h16" />
                        </svg>
                      </button>

                      {/* The menu opens below the button, like the design */}
                      {openMenuId === repair.id && (
                        <div className="absolute end-0 top-12 z-10 flex min-w-[176px] flex-col rounded-lg border border-line bg-white p-1 text-start shadow-lg">
                          {/* Opens the details page with the Edit popup already open */}
                          <Link
                            to={`/repairs/${repair.id}`}
                            state={{ openEdit: true }}
                            className="flex min-h-[44px] items-center rounded-md px-3 font-medium text-ink hover:bg-slate-100"
                          >
                            {t('common.edit')}
                          </Link>
                          {/* Opens the print-ready customer ticket (with the QR code) */}
                          <Link
                            to={`/repairs/${repair.id}/ticket`}
                            className="flex min-h-[44px] items-center rounded-md px-3 font-medium text-ink hover:bg-slate-100"
                          >
                            {t('repairs.printTicket')}
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(repair)}
                            className="flex min-h-[44px] items-center rounded-md px-3 text-start font-medium text-danger hover:bg-red-50"
                          >
                            {t('common.delete')}
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Error, loading and empty states */}
          {error && <p className="px-4 py-10 text-center text-danger sm:px-6">{error}</p>}

          {!error && loading && repairs.length === 0 && <p className="px-4 py-10 text-center text-muted sm:px-6">{t('repairs.loading')}</p>}

          {!error && !loading && repairs.length === 0 && total === 0 && (
            <div className="px-4 py-12 text-center sm:px-6">
              <p className="text-base font-semibold">{t('repairs.emptyTitle')}</p>
              <p className="mt-1 text-muted">{t('repairs.emptyText')}</p>
              <Link to="/repairs/new" className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark">
                {t('repairs.createFirst')}
              </Link>
            </div>
          )}

          {!error && !loading && repairs.length === 0 && total > 0 && (
            <p className="px-4 py-10 text-center text-muted sm:px-6">{t('repairs.noMatch')}</p>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-line px-4 py-3 text-xs text-muted sm:px-6">
          {loading && total === null ? t('common.loading') : t('repairs.showing', { count: repairs.length })}
        </div>
      </section>
    </>
  );
}

export default RepairsPage;
