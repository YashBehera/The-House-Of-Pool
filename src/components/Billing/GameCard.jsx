import React, { useState, useEffect } from "react";
import {
  UserOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
  StopOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import ballImg from "../../assets/8ball.png";
import psImg from "../../assets/PS2.png";
import ttImg from "../../assets/tt.jpg";
import turfImg from "../../assets/turf.png";

export default function GameCard({
  tableName,
  gameType,
  size,
  rate,
  activeSession,
  inventoryPrices = {},
  onStart,
  onEdit,
}) {
  const isTurf = tableName === "Turf";
  const isPS = tableName.toLowerCase().includes("controller") || tableName.toLowerCase().includes("ps5");
  const isTT = tableName.toLowerCase().includes("table tennis");

  const isOccupied = !!activeSession;

  // Live timer for active sessions
  const [elapsedString, setElapsedString] = useState("0m");
  const [estimatedCost, setEstimatedCost] = useState(0);

  useEffect(() => {
    if (!isOccupied || !activeSession?.startTime) return;

    const calculateLiveStats = () => {
      const rawStart = activeSession.startTime?.seconds
        ? activeSession.startTime.seconds * 1000
        : activeSession.startTime;
      const start = dayjs(rawStart);
      const now = dayjs();
      const diffSecs = Math.max(0, now.diff(start, "second"));
      const diffMins = Math.max(0, Math.floor(diffSecs / 60));

      const hours = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      const secs = diffSecs % 60;

      const timeStr =
        hours > 0
          ? `${hours}h ${mins}m ${secs}s`
          : `${mins}m ${secs}s`;
      setElapsedString(timeStr);

      // Compute estimated game cost so far
      let gameCost = 0;
      if (isTurf) {
        gameCost = Math.round((diffMins / 60) * 1200);
      } else if (isPS) {
        gameCost = Math.round(diffMins * 2.5);
      } else if (isTT) {
        gameCost = Math.round((diffMins / 60) * 200);
      } else {
        const hourly = typeof rate === "number" ? rate : parseFloat(rate) || 180;
        gameCost = Math.round((diffMins / 60) * hourly);
      }

      // Add snacks cost
      const foodCost = (activeSession.orderedItems || []).reduce(
        (sum, item) => sum + (inventoryPrices[item] || 0),
        0
      );

      const advance = (activeSession.cashAdvance || 0) + (activeSession.onlineAdvance || 0);
      setEstimatedCost(Math.max(0, gameCost + foodCost - advance));
    };

    calculateLiveStats();
    const interval = setInterval(calculateLiveStats, 1000);
    return () => clearInterval(interval);
  }, [isOccupied, activeSession, isTurf, isPS, isTT, rate, inventoryPrices]);

  const getImage = () => {
    if (isTurf) return turfImg;
    if (isPS) return psImg;
    if (isTT) return ttImg;
    return ballImg;
  };

  const snacksCount = (activeSession?.orderedItems || []).length;

  return (
    <div
      className={`group rounded-[20px] p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-200 select-none border w-full ${
        isOccupied
          ? "bg-white border-[#ff3b30]/35 shadow-[0_4px_16px_rgba(255,59,48,0.08)] ring-1 ring-[#ff3b30]/20"
          : "bg-white border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-[0_6px_18px_rgba(0,0,0,0.07)] hover:border-black/[0.12]"
      }`}
    >
      {/* Top Header: Table Name + Rate / Size */}
      <div className="flex items-center justify-between gap-1 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isOccupied ? "bg-[#ff3b30] animate-pulse" : "bg-[#34c759]"
            }`}
          />
          <span className="font-semibold text-xs tracking-tight text-[#1d1d1f] truncate">
            {tableName}
          </span>
        </div>

        {size ? (
          <span className="text-[10px] font-medium text-[#86868b] bg-[#f5f5f7] px-1.5 py-0.5 rounded-full shrink-0">
            {size}
          </span>
        ) : rate ? (
          <span className="text-[10px] font-mono font-medium text-[#86868b] bg-[#f5f5f7] px-1.5 py-0.5 rounded-full shrink-0">
            {isPS ? `₹${rate}/m` : `₹${rate}/h`}
          </span>
        ) : null}
      </div>

      {/* Middle: Visual Product Viewport — Crisp, Never Blurred Image */}
      <div className="relative w-full h-[115px] sm:h-[125px] rounded-[14px] bg-[#fbfbfd] border border-black/[0.04] overflow-hidden flex items-center justify-center my-1">
        {/* Table / Controller Image: Crisp, vibrant, unblurred */}
        <img
          src={getImage()}
          alt={tableName}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        {/* When active: Gracefully display details in the center capsule without blurring the image */}
        {isOccupied && (
          <div className="absolute inset-0 flex items-center justify-center p-2 pointer-events-none">
            {/* Elegant Floating Center Capsule */}
            <div className="bg-[#1d1d1f]/85 backdrop-blur-md rounded-2xl px-3 py-2 text-center shadow-xl border border-white/20 w-[92%] max-w-[170px] text-white pointer-events-auto transition-transform hover:scale-105">
              {/* Customer Name */}
              <div className="text-[11px] font-semibold text-white tracking-tight truncate flex items-center justify-center gap-1">
                <UserOutlined className="text-white/70 text-[9px]" />
                <span>{activeSession.name || "Customer"}</span>
              </div>

              {/* Live Running Timer */}
              <div className="text-[10px] font-mono text-[#ff453a] font-bold flex items-center justify-center gap-1 mt-0.5">
                <ClockCircleOutlined className="text-[9px]" />
                <span>{elapsedString}</span>
              </div>

              {/* Estimated Total & Snacks */}
              <div className="flex items-center justify-center gap-1.5 mt-0.5 text-[10px]">
                <span className="font-semibold text-white tracking-tight">
                  Est. ₹{estimatedCost}
                </span>
                {snacksCount > 0 && (
                  <span className="bg-white/20 text-white text-[9px] px-1.5 py-0.2 rounded-full font-medium">
                    +{snacksCount}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Pill */}
      <div className="mt-2">
        {isOccupied ? (
          <button
            type="button"
            onClick={() => onEdit(activeSession)}
            className="w-full py-1.5 px-3 rounded-full bg-[#ff3b30] hover:bg-[#e03126] active:scale-[0.98] text-white text-xs font-medium tracking-tight shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
          >
            <StopOutlined className="text-[11px]" />
            <span>Stop / Settle</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onStart(tableName)}
            className="w-full py-1.5 px-3 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.98] text-white text-xs font-medium tracking-tight shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer"
          >
            <PlayCircleOutlined className="text-[11px]" />
            <span>Start</span>
          </button>
        )}
      </div>
    </div>
  );
}
