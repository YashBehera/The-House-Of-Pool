import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, Spin, App as AntdApp } from "antd";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppProvider, useApp } from "./context/AppContext";

import Navbar from "./components/Navbar";
import OfflineBanner from "./components/OfflineBanner";
import AuthModal from "./components/AuthModal";
import AdminPasswordModal from "./components/AdminPasswordModal";

import BillingPage from "./pages/BillingPage";
import ReportsPage from "./pages/ReportsPage";
import InventoryPage from "./pages/InventoryPage";
import ExpensesPage from "./pages/ExpensesPage";
import QueuePage from "./pages/QueuePage";
import LoginPage from "./pages/LoginPage";

function AppContent() {
  const { isOnline } = useApp();
  const { user, loading } = useAuth();

  // 1. Initial Authentication Check State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f7] flex flex-col items-center justify-center p-4">
        <Spin size="large" />
        <p className="mt-4 text-xs font-semibold text-[#86868b] tracking-wider uppercase font-sans">
          Verifying Venue Credentials...
        </p>
      </div>
    );
  }

  // 2. Strict Access Control: Only Logged In Users Can Access The Site
  if (!user) {
    return (
      <>
        <LoginPage />
        <ToastContainer
          position="top-right"
          autoClose={2400}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
        />
      </>
    );
  }

  // 3. Authenticated Site Environment
  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col font-sans selection:bg-[#0071e3] selection:text-white">
      <Navbar />

      {/* Main Content Area (with offset for fixed Navbar) */}
      <main className="mt-14 flex-1 pb-16">
        {!isOnline ? (
          <OfflineBanner />
        ) : (
          <Routes>
            <Route path="/" element={<BillingPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/queue" element={<QueuePage />} />
            {/* Fallback to home */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>

      {/* Global Modals */}
      <AuthModal />
      <AdminPasswordModal />

      {/* Global Toast Notifications */}
      <ToastContainer
        position="top-right"
        autoClose={2400}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </div>
  );
}

export default function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#0071e3",
          colorSuccess: "#34c759",
          colorWarning: "#ff9500",
          colorError: "#ff3b30",
          colorInfo: "#0071e3",
          colorTextBase: "#1d1d1f",
          colorBgBase: "#ffffff",
          borderRadius: 12,
          fontFamily: "'Urbanist', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          controlHeight: 36,
          fontSize: 13,
        },
        components: {
          Button: {
            controlHeight: 34,
            borderRadius: 9999,
            fontWeight: 500,
          },
          Table: {
            borderRadius: 16,
            headerBg: "#fafafc",
            headerColor: "#86868b",
            rowHoverBg: "#f5f5f7",
          },
          Modal: {
            borderRadiusLG: 24,
          },
          Card: {
            borderRadiusLG: 18,
          },
          Input: {
            controlHeight: 36,
            borderRadius: 12,
          },
          Select: {
            controlHeight: 36,
            borderRadius: 12,
          },
        },
      }}
    >
      <AntdApp>
        <Router>
          <AuthProvider>
            <AppProvider>
              <AppContent />
            </AppProvider>
          </AuthProvider>
        </Router>
      </AntdApp>
    </ConfigProvider>
  );
}
