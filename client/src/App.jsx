// App.jsx
// All the pages of the app and their addresses (React Router).
// Login, Sign up and the customer tracking page are public;
// the Dashboard and the other pages need a logged-in user with a shop.
// Each page is a separate file, downloaded only when it is opened (lazy), so the site starts faster:
// for example Chart.js is only downloaded with the Reports page.

import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './components/AppLayout.jsx';
import PageLoading from './components/PageLoading.jsx';

// The files of the pages that have a fixed address
const PAGE_FILES = {
  '/login': () => import('./pages/LoginPage.jsx'),
  '/signup': () => import('./pages/SignupPage.jsx'),
  '/dashboard': () => import('./pages/DashboardPage.jsx'),
  '/repairs': () => import('./pages/RepairsPage.jsx'),
  '/repairs/new': () => import('./pages/NewRepairPage.jsx'),
  '/inventory': () => import('./pages/InventoryPage.jsx'),
  '/payments-warranties': () => import('./pages/PaymentsWarrantiesPage.jsx'),
  '/reports': () => import('./pages/ReportsPage.jsx'),
  '/settings': () => import('./pages/SettingsPage.jsx'),
};

// Start downloading the opened page now, during the login check ("/" opens the Dashboard).
// If it fails, nothing to do here: the page is downloaded again when it is shown.
const openedPageFile = PAGE_FILES[window.location.pathname === '/' ? '/dashboard' : window.location.pathname];
if (openedPageFile) openedPageFile().catch(() => {});

// The pages (one downloaded file each)
const LoginPage = lazy(PAGE_FILES['/login']);
const SignupPage = lazy(PAGE_FILES['/signup']);
const DashboardPage = lazy(PAGE_FILES['/dashboard']);
const RepairsPage = lazy(PAGE_FILES['/repairs']);
const NewRepairPage = lazy(PAGE_FILES['/repairs/new']);
const RepairDetailsPage = lazy(() => import('./pages/RepairDetailsPage.jsx'));
const InventoryPage = lazy(PAGE_FILES['/inventory']);
const RepairReceiptPage = lazy(() => import('./pages/RepairReceiptPage.jsx'));
const PaymentsWarrantiesPage = lazy(PAGE_FILES['/payments-warranties']);
const ReportsPage = lazy(PAGE_FILES['/reports']);
const SettingsPage = lazy(PAGE_FILES['/settings']);
const RepairTicketPage = lazy(() => import('./pages/RepairTicketPage.jsx'));
const TrackingPage = lazy(() => import('./pages/TrackingPage.jsx'));

function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Public pages */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        {/* Customer tracking page (QR code): no login, no sidebar */}
        <Route path="/track/:token" element={<TrackingPage />} />

        {/* Print pages for logged-in shop owners (no sidebar) */}
        <Route
          path="/repairs/:id/receipt"
          element={
            <ProtectedRoute>
              <RepairReceiptPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/repairs/:id/ticket"
          element={
            <ProtectedRoute>
              <RepairTicketPage />
            </ProtectedRoute>
          }
        />

        {/* Pages for logged-in shop owners (with sidebar + topbar).
            They open while the shop is still loading, so everything loads at the same time */}
        <Route
          element={
            <ProtectedRoute waitForShop={false}>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/repairs" element={<RepairsPage />} />
          <Route path="/repairs/new" element={<NewRepairPage />} />
          <Route path="/repairs/:id" element={<RepairDetailsPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/payments-warranties" element={<PaymentsWarrantiesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          {/* The Settings form is filled with the shop, so this page waits for it */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Anything else → Dashboard (ProtectedRoute sends to Login if needed) */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
