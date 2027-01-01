// TrackingQrCard.jsx
// "Customer tracking" card of the Repair details page: the QR code of the public tracking page,
// the link itself, a "Copy link" button and an "Open tracking page" link.

import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { buildTrackingUrl } from '../utils/trackingUrl.js';
import { useTranslation } from '../context/LanguageContext.jsx';

function TrackingQrCard({ trackingToken }) {
  const { t } = useTranslation();
  const trackingUrl = buildTrackingUrl(trackingToken);
  const linkInputRef = useRef(null);
  const [copyMessage, setCopyMessage] = useState('');

  // Copy the link. The clipboard API only works on https or localhost;
  // otherwise (e.g. http://192.168.x.x) select the text so the user can press Ctrl+C.
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopyMessage(t('trackingCard.copied'));
    } catch {
      linkInputRef.current.select();
      setCopyMessage(t('trackingCard.pressCtrlC'));
    }
  }

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-line bg-white px-4 py-5 sm:px-6 sm:flex-row sm:items-center">
      {/* The QR code (same link as on the printed ticket) */}
      <div className="flex-none self-center">
        <QRCodeSVG value={trackingUrl} size={120} level="M" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t('trackingCard.title')}</div>
        <p className="mt-1.5">{t('trackingCard.text')}</p>

        {/* The link, read only (selectable). dir="ltr": a web address is always read left to right */}
        <input
          ref={linkInputRef}
          type="text"
          readOnly
          value={trackingUrl}
          aria-label={t('trackingCard.link')}
          dir="ltr"
          onFocus={(event) => event.target.select()}
          className="mt-3 min-h-[44px] w-full rounded-md border border-line bg-slate-50 px-3 text-sm text-slate-600"
        />

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-field bg-white px-4 font-semibold hover:border-brand"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            {t('trackingCard.copyLink')}
          </button>
          <a
            href={trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-dark hover:underline"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3" />
            </svg>
            {t('trackingCard.openPage')}
          </a>
          {copyMessage && (
            <span className="text-sm text-muted" role="status">
              {copyMessage}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

export default TrackingQrCard;
