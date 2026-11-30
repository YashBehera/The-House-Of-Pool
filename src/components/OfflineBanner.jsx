import React, { useState } from "react";
import { WifiOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, message } from "antd";

export default function OfflineBanner() {
  const [retrying, setRetrying] = useState(false);

  const handleRetry = () => {
    setRetrying(true);
    setTimeout(() => {
      if (navigator.onLine) {
        message.success("Network connection restored! Reconnecting to live database...");
        window.location.reload();
      } else {
        message.error("Still offline. Please verify Wi-Fi or mobile hotspot.");
        setRetrying(false);
      }
    }, 1200);
  };

  return (
    <div className="min-h-[calc(100vh-56px)] bg-[#f5f5f7] flex items-center justify-center p-6 select-none relative">
      <div className="max-w-md w-full bg-white border border-black/[0.08] rounded-[24px] p-8 text-center shadow-[0_4px_24px_rgba(0,0,0,0.06)] space-y-6">
        {/* Minimalist icon beacon */}
        <div className="w-16 h-16 rounded-2xl bg-[#ff3b30]/10 border border-[#ff3b30]/20 mx-auto flex items-center justify-center text-2xl text-[#ff3b30]">
          <WifiOutlined />
        </div>

        <div>
          <div className="inline-flex items-center gap-1.5 bg-[#ff3b30]/10 text-[#ff3b30] border border-[#ff3b30]/20 px-3 py-1 rounded-full text-xs font-medium mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ff3b30] animate-pulse" />
            Connection Interrupted
          </div>
          <h2 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">
            Network Sync Suspended
          </h2>
          <p className="text-xs text-[#86868b] mt-1.5 leading-relaxed">
            House Of Pool POS requires an active network connection to synchronize real-time billing transactions, table sessions, and inventory with Cloud Firestore.
          </p>
        </div>

        {/* Minimalist Status Diagnostics */}
        <div className="bg-[#f5f5f7] rounded-2xl p-4 border border-black/[0.04] text-left text-xs space-y-2 text-[#86868b]">
          <div className="flex justify-between items-center">
            <span>Local Interface:</span>
            <span className="text-[#ff9500] font-medium">Offline</span>
          </div>
          <div className="flex justify-between items-center">
            <span>Firestore Sync:</span>
            <span className="text-[#86868b]">Standby</span>
          </div>
          <div className="flex justify-between items-center">
            <span>Billing State:</span>
            <span className="text-[#34c759] font-medium">Cached Locally</span>
          </div>
        </div>

        {/* Action Button */}
        <div>
          <Button
            type="primary"
            icon={<ReloadOutlined className={retrying ? "animate-spin" : ""} />}
            onClick={handleRetry}
            loading={retrying}
            size="large"
            className="w-full h-11 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white border-none font-medium text-xs shadow-sm"
          >
            {retrying ? "Checking Network..." : "Check Connection & Retry"}
          </Button>
          <p className="text-[11px] text-[#86868b] mt-2.5">
            System automatically reconnects when signal is restored.
          </p>
        </div>
      </div>
    </div>
  );
}
