import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { DatePicker, Button, Avatar, Tooltip } from "antd";
import {
  MenuOutlined,
  CloseOutlined,
  UserOutlined,
  EnvironmentOutlined,
  CalendarOutlined,
  DashboardOutlined,
  OrderedListOutlined,
  ShopOutlined,
  BarChartOutlined,
  WalletOutlined,
  CrownOutlined,
  SafetyCertificateOutlined,
  ClockCircleOutlined,
  LockOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { LOCATIONS } from "../config/locations";
import logo from "../assets/logo.png";


export default function Navbar() {
  const { user, userDetails, userRole, setIsAuthModalOpen, runWithAdminAuth } = useAuth();
  const { selectedLocation, setSelectedLocation, selectedDate, setSelectedDate, activeTables } = useApp();
  
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef(null);

  // Live real-time clock
  const [currentTime, setCurrentTime] = useState(dayjs().format("hh:mm A"));
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(dayjs().format("hh:mm A"));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Count active occupied sessions
  const occupiedCount = activeTables.filter((t) => !t.isClosed && t.name !== "FOOD").length;

  // Close mobile menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setIsMobileMenuOpen(false);
      }
    };
    if (isMobileMenuOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isMobileMenuOpen]);

  const navLinks = [
    { name: "Billing", path: "/", icon: <DashboardOutlined />, restricted: false },
    { name: "Queue", path: "/queue", icon: <OrderedListOutlined />, restricted: false },
    { name: "Inventory", path: "/inventory", icon: <ShopOutlined />, restricted: true },
    { name: "Reports", path: "/reports", icon: <BarChartOutlined />, restricted: true },
    { name: "Expenses", path: "/expenses", icon: <WalletOutlined />, restricted: false },
  ];

  const handleNavClick = (link, e) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);

    if (link.restricted) {
      runWithAdminAuth(() => {
        navigate(`${link.path}?location=${encodeURIComponent(selectedLocation)}`);
      }, `Access ${link.name}`);
    } else {
      navigate(`${link.path}?location=${encodeURIComponent(selectedLocation)}`);
    }
  };

  const handleLocationChange = (newLocation) => {
    if (newLocation === selectedLocation) return;

    if (userRole === "admin") {
      setSelectedLocation(newLocation);
    } else {
      runWithAdminAuth(() => {
        setSelectedLocation(newLocation);
      }, "Switch Venue Location");
    }
  };

  const isActiveRoute = (path) => {
    return location.pathname === path;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-2xl border-b border-black/[0.08] h-14 flex items-center px-4 sm:px-6 select-none transition-all shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="w-full flex items-center justify-between gap-3 max-w-[1800px] mx-auto">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3">
          <Link
            to={`/?location=${encodeURIComponent(selectedLocation)}`}
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="relative">
              <img
                src={logo}
                alt="House of Pool"
                className="w-8 h-8 rounded-[10px] object-cover ring-1 ring-black/[0.08] group-hover:scale-105 transition-all"
              />
              <span className="absolute -bottom-0.5 -right-0.5 bg-[#34c759] w-2.5 h-2.5 rounded-full ring-2 ring-white"></span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm sm:text-base tracking-tight text-[#1d1d1f]">
                House Of Pool
              </span>
              <span className="text-[10px] font-medium tracking-tight px-2 py-0.5 rounded-full bg-black/[0.04] text-[#86868b] border border-black/[0.04] hidden sm:inline-block">
                POS
              </span>
            </div>
          </Link>
        </div>

        {/* Desktop Navigation Links — Apple Minimalist Segment Pills */}
        <nav className="hidden lg:flex items-center gap-1 bg-[#f5f5f7] p-1 rounded-full border border-black/[0.04]">
          {navLinks.map((link) => {
            const active = isActiveRoute(link.path);
            return (
              <button
                key={link.name}
                onClick={(e) => handleNavClick(link, e)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-[#1d1d1f] text-white font-medium shadow-sm"
                    : "text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] font-normal"
                }`}
              >
                <span className="text-xs">{link.icon}</span>
                <span>{link.name}</span>
                {link.restricted && !user && (
                  <LockOutlined className="text-[10px] text-[#ff9500]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Venue Controls: Location + Date Picker + Time + Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Active Tables Count Indicator */}
          <div className="hidden xl:flex items-center gap-1.5 bg-[#f5f5f7] border border-black/[0.06] px-2.5 py-1 rounded-full text-xs">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34c759] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#34c759]"></span>
            </span>
            <span className="text-[#86868b] text-[11px]">
              <strong className="text-[#1d1d1f] font-semibold">{occupiedCount}</strong> Live
            </span>
          </div>

          {/* Location Selector: Apple Segmented Pill Switcher */}
          <div className="flex items-center bg-[#f5f5f7] p-1 rounded-full border border-black/[0.06] text-xs">
            <button
              type="button"
              onClick={() => handleLocationChange(LOCATIONS.OLD_HOUSE)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-all duration-200 cursor-pointer ${
                selectedLocation === LOCATIONS.OLD_HOUSE
                  ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${selectedLocation === LOCATIONS.OLD_HOUSE ? "bg-[#0071e3]" : "bg-[#86868b]/40"}`}></span>
              <span>Old House</span>
            </button>
            <button
              type="button"
              onClick={() => handleLocationChange(LOCATIONS.NEW_HOUSE)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-all duration-200 cursor-pointer ${
                selectedLocation === LOCATIONS.NEW_HOUSE
                  ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                  : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${selectedLocation === LOCATIONS.NEW_HOUSE ? "bg-[#0071e3]" : "bg-[#86868b]/40"}`}></span>
              <span>New House</span>
            </button>
          </div>

          {/* Operational Date Picker Pill */}
          <div className="hidden md:flex items-center bg-[#f5f5f7] rounded-full px-2.5 py-1 border border-black/[0.06] hover:border-black/[0.15] transition-colors">
            <CalendarOutlined className="text-[#86868b] mr-1.5 text-xs" />
            <DatePicker
              value={dayjs(selectedDate)}
              onChange={(date, dateString) => {
                if (dateString) setSelectedDate(dateString);
              }}
              allowClear={false}
              bordered={false}
              className="text-[#1d1d1f] w-24 p-0 text-xs font-medium cursor-pointer"
              format="YYYY-MM-DD"
            />
          </div>

          {/* Live Clock Pill */}
          <div className="hidden 2xl:flex items-center gap-1.5 bg-[#f5f5f7] border border-black/[0.06] px-2.5 py-1 rounded-full text-xs text-[#86868b] font-mono text-[11px]">
            <ClockCircleOutlined className="text-[#86868b]" />
            <span>{currentTime}</span>
          </div>

          {/* Profile / Auth Button */}
          <Tooltip title={user ? `Signed in as ${user.email}` : "Click to Sign In"}>
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.06] px-2.5 py-1 rounded-full transition-all focus:outline-none cursor-pointer"
            >
              {user ? (
                <Avatar
                  size={24}
                  src={userDetails?.photo}
                  className="bg-[#0071e3] text-[10px] font-semibold text-white"
                >
                  {(userDetails?.firstName?.[0] || user.email?.[0] || "U").toUpperCase()}
                </Avatar>
              ) : (
                <Avatar size={24} icon={<UserOutlined />} className="bg-[#86868b] text-[10px]" />
              )}
              
              <div className="hidden sm:flex flex-col text-left leading-none">
                <span className="text-xs font-medium text-[#1d1d1f] max-w-[85px] truncate">
                  {user ? (userDetails?.firstName || user.email.split("@")[0]) : "Sign In"}
                </span>
                {userRole && (
                  <span className="text-[9px] text-[#0071e3] font-medium flex items-center gap-0.5 mt-0.5">
                    {userRole === "admin" ? <CrownOutlined className="text-[#ff9500]" /> : <SafetyCertificateOutlined />}
                    {userRole.toUpperCase()}
                  </span>
                )}
              </div>
            </button>
          </Tooltip>

          {/* Mobile Menu Hamburger */}
          <div className="lg:hidden">
            <Button
              type="text"
              icon={isMobileMenuOpen ? <CloseOutlined /> : <MenuOutlined />}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-[#1d1d1f] hover:bg-black/[0.04] flex items-center justify-center h-8 w-8 rounded-full border border-black/[0.06]"
            />
          </div>
        </div>
      </div>

      {/* Mobile Drawer / Dropdown Menu */}
      {isMobileMenuOpen && (
        <div
          ref={mobileMenuRef}
          className="lg:hidden absolute top-14 left-0 right-0 bg-white/95 backdrop-blur-2xl border-b border-black/[0.08] shadow-xl p-4 flex flex-col gap-3"
        >
          {/* Mobile Location Selector */}
          <div className="flex items-center justify-between bg-[#f5f5f7] p-2 rounded-2xl border border-black/[0.04]">
            <span className="text-xs text-[#86868b] font-medium flex items-center gap-1.5 ml-1">
              <EnvironmentOutlined className="text-[#0071e3]" /> Venue:
            </span>
            <div className="flex items-center bg-white/80 p-0.5 rounded-full border border-black/[0.06] text-xs">
              <button
                type="button"
                onClick={() => {
                  handleLocationChange(LOCATIONS.OLD_HOUSE);
                  setIsMobileMenuOpen(false);
                }}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  selectedLocation === LOCATIONS.OLD_HOUSE
                    ? "bg-[#1d1d1f] text-white font-medium"
                    : "text-[#86868b]"
                }`}
              >
                Old House
              </button>
              <button
                type="button"
                onClick={() => {
                  handleLocationChange(LOCATIONS.NEW_HOUSE);
                  setIsMobileMenuOpen(false);
                }}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  selectedLocation === LOCATIONS.NEW_HOUSE
                    ? "bg-[#1d1d1f] text-white font-medium"
                    : "text-[#86868b]"
                }`}
              >
                New House
              </button>
            </div>
          </div>

          {/* Mobile Date Picker */}
          <div className="flex items-center justify-between bg-[#f5f5f7] p-2.5 rounded-2xl border border-black/[0.04]">
            <span className="text-xs text-[#86868b] font-medium flex items-center gap-1.5">
              <CalendarOutlined className="text-[#0071e3]" /> Operational Date:
            </span>
            <DatePicker
              value={dayjs(selectedDate)}
              onChange={(date, dateString) => {
                if (dateString) setSelectedDate(dateString);
              }}
              allowClear={false}
              size="small"
              className="w-32 rounded-lg"
              format="YYYY-MM-DD"
            />
          </div>

          {/* Mobile Nav Links */}
          <div className="grid grid-cols-2 gap-2 mt-1">
            {navLinks.map((link) => {
              const active = isActiveRoute(link.path);
              return (
                <button
                  key={link.name}
                  onClick={(e) => handleNavClick(link, e)}
                  className={`flex items-center gap-2 py-2.5 px-3.5 rounded-xl text-xs font-medium text-left transition-all ${
                    active
                      ? "bg-[#1d1d1f] text-white shadow-sm"
                      : "bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed]"
                  }`}
                >
                  <span className={active ? "text-white" : "text-[#0071e3]"}>
                    {link.icon}
                  </span>
                  <span>{link.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
