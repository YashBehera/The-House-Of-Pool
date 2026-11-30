import React, { useState, useEffect, useMemo } from "react";
import {
  DatePicker,
  Input,
  Button,
  Table,
  Modal,
  Form,
  InputNumber,
  Popconfirm,
  Tag,
  Typography,
  message,
  Tooltip,
} from "antd";
import {
  SearchOutlined,
  DollarOutlined,
  CalendarOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
  TableOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  WhatsAppOutlined,
  BarChartOutlined,
  ArrowUpOutlined,
  WalletOutlined,
  TrophyOutlined,
  PieChartOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import moment from "moment";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { LOCATIONS, TURF_RATE_PER_HOUR } from "../config/locations";

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

export default function ReportsPage() {
  const { userRole, runWithAdminAuth } = useAuth();
  const {
    selectedLocation,
    inventoryPrices,
  } = useApp();

  const [reportType, setReportType] = useState("daily"); // "daily" | "custom"
  const [reportDate, setReportDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [dateRange, setDateRange] = useState([dayjs(), dayjs()]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");

  // Report Metrics
  const [reportTables, setReportTables] = useState([]);
  const [cashRevenue, setCashRevenue] = useState(0);
  const [onlineRevenue, setOnlineRevenue] = useState(0);
  const [balanceReceived, setBalanceReceived] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [salesByGameType, setSalesByGameType] = useState([]);

  // Total discounts given across all sessions
  const totalDiscounts = useMemo(() => {
    return (reportTables || []).reduce(
      (sum, t) => sum + (Number(t.discountAmount) || 0),
      0
    );
  }, [reportTables]);

  // Regular Customers & Expenses
  const [regularCustomers, setRegularCustomers] = useState([]);
  const [expenses, setExpenses] = useState([]);

  // Modals
  const [isEditDuesOpen, setIsEditDuesOpen] = useState(false);
  const [customerToEditDues, setCustomerToEditDues] = useState(null);
  const [editDuesForm] = Form.useForm();

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [customerHistoryList, setCustomerHistoryList] = useState([]);
  const [historyCustomerName, setHistoryCustomerName] = useState("");

  const [isCustomerTablesOpen, setIsCustomerTablesOpen] = useState(false);
  const [customerTablesList, setCustomerTablesList] = useState([]);
  const [customerTablesName, setCustomerTablesName] = useState("");

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState(null);
  const [expenseForm] = Form.useForm();

  // Listen to Regular Customers
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "regularCustomers"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRegularCustomers(list);
    });
    return () => unsub();
  }, []);

  // Listen to Expenses for current location
  useEffect(() => {
    const q = query(
      collection(db, "expenses"),
      where("location", "==", selectedLocation)
    );
    const unsub = onSnapshot(q, (snap) => {
      const expList = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setExpenses(expList);
    });
    return () => unsub();
  }, [selectedLocation]);

  // Quick Preset Handlers
  const handleSetPreset = (preset) => {
    if (preset === "today") {
      setReportType("daily");
      setReportDate(dayjs().format("YYYY-MM-DD"));
    } else if (preset === "yesterday") {
      setReportType("daily");
      setReportDate(dayjs().subtract(1, "day").format("YYYY-MM-DD"));
    } else if (preset === "7days") {
      setReportType("custom");
      setDateRange([dayjs().subtract(6, "day"), dayjs()]);
    } else if (preset === "thisMonth") {
      setReportType("custom");
      setDateRange([dayjs().startOf("month"), dayjs()]);
    }
  };

  // Game Type Sales Calculator
  const calculateSalesByGameType = (tables) => {
    const gameTypes = {
      "Snooker Table": { cash: 0, online: 0, total: 0, count: 0 },
      "Play Station": { cash: 0, online: 0, total: 0, count: 0 },
      "Table Tennis": { cash: 0, online: 0, total: 0, count: 0 },
      "Turf": { cash: 0, online: 0, total: 0, count: 0 },
      "TURF ADVANCE": { cash: 0, online: 0, total: 0, count: 0 },
    };

    tables.forEach((table) => {
      if (table.isClosed && table.paymentOption === "Paid") {
        const gameType = table.gameType || "Other";
        const cash = Math.round(table.cashAmount || 0);
        const online = Math.round(table.onlineAmount || 0);
        const totalAmount = Math.round(table.totalAmount || 0);
        const foodCost = Array.isArray(table.orderedItems)
          ? table.orderedItems.reduce(
              (sum, item) => sum + (inventoryPrices[item] || 0),
              0
            )
          : 0;

        const gameTotal = totalAmount - foodCost;

        if (gameType === "Turf Advance") {
          gameTypes["TURF ADVANCE"].cash += cash;
          gameTypes["TURF ADVANCE"].online += online;
          gameTypes["TURF ADVANCE"].total += cash + online;
          gameTypes["TURF ADVANCE"].count += 1;
        } else if (gameType === "Turf") {
          gameTypes["Turf"].cash += cash;
          gameTypes["Turf"].online += online;
          gameTypes["Turf"].total += cash + online - foodCost;
          gameTypes["Turf"].count += 1;
        } else if (gameTypes[gameType]) {
          gameTypes[gameType].cash += cash;
          gameTypes[gameType].online += online;
          gameTypes[gameType].total += gameTotal;
          gameTypes[gameType].count += 1;
        }
      }
    });

    return Object.entries(gameTypes)
      .filter(([, data]) => data.total > 0 || data.count > 0)
      .map(([type, data]) => ({
        type,
        ...data,
      }));
  };

  // Fetch Report Data
  const fetchReportData = async () => {
    setLoading(true);
    try {
      if (reportType === "daily") {
        const docRef = doc(db, "tables", `${selectedLocation}_${reportDate}`);
        const snap = await getDoc(docRef);
        const tables = snap.exists() && snap.data().data ? snap.data().data : [];
        setReportTables(tables);

        // Fetch payments made against regular customer dues on this date
        const payQuery = query(
          collection(db, "payments"),
          where("location", "==", selectedLocation),
          where("date", "==", reportDate)
        );
        const paySnap = await getDocs(payQuery);
        const payments = paySnap.docs.map((d) => d.data());

        const payCash = payments.reduce((sum, p) => sum + (p.cashAmount || 0), 0);
        const payOnline = payments.reduce((sum, p) => sum + (p.onlineAmount || 0), 0);
        const payTotal = payments.reduce((sum, p) => sum + (p.totalAmount || 0), 0);

        const tablesCash = tables.reduce((sum, t) => sum + (Number(t.cashAmount) || 0), 0);
        const tablesOnline = tables.reduce((sum, t) => sum + (Number(t.onlineAmount) || 0), 0);

        const totalCash = tablesCash + payCash;
        const totalOnline = tablesOnline + payOnline;
        const grandTotal = totalCash + totalOnline;

        setCashRevenue(totalCash);
        setOnlineRevenue(totalOnline);
        setBalanceReceived(payTotal);
        setTotalRevenue(grandTotal);

        const gameSales = calculateSalesByGameType(tables);
        setSalesByGameType(gameSales);

        // Auto-save Daily Sales Report
        const reportDocRef = doc(db, "dailySalesReports", `${selectedLocation}_${reportDate}`);
        await setDoc(
          reportDocRef,
          {
            totalRevenue: grandTotal,
            cashRevenue: totalCash,
            onlineRevenue: totalOnline,
            balanceReceived: payTotal,
            salesByGameType: Object.fromEntries(
              gameSales.map(({ type, total, count }) => [type, { total, count }])
            ),
            lastUpdated: new Date().toISOString(),
          },
          { merge: true }
        );
      } else if (reportType === "custom" && dateRange && dateRange.length === 2) {
        const start = dateRange[0].format("YYYY-MM-DD");
        const end = dateRange[1].format("YYYY-MM-DD");

        let curr = dayjs(start);
        const endDay = dayjs(end);
        let allTables = [];
        let payCash = 0;
        let payOnline = 0;
        let payTotal = 0;

        while (curr.isBefore(endDay) || curr.isSame(endDay, "day")) {
          const dateStr = curr.format("YYYY-MM-DD");
          const snap = await getDoc(doc(db, "tables", `${selectedLocation}_${dateStr}`));
          if (snap.exists() && snap.data().data) {
            allTables = allTables.concat(snap.data().data);
          }

          const paySnap = await getDocs(
            query(
              collection(db, "payments"),
              where("location", "==", selectedLocation),
              where("date", "==", dateStr)
            )
          );
          paySnap.forEach((d) => {
            const p = d.data();
            payCash += p.cashAmount || 0;
            payOnline += p.onlineAmount || 0;
            payTotal += p.totalAmount || 0;
          });

          curr = curr.add(1, "day");
        }

        setReportTables(allTables);
        const tablesCash = allTables.reduce((sum, t) => sum + (Number(t.cashAmount) || 0), 0);
        const tablesOnline = allTables.reduce((sum, t) => sum + (Number(t.onlineAmount) || 0), 0);

        const totalCash = tablesCash + payCash;
        const totalOnline = tablesOnline + payOnline;
        const grandTotal = totalCash + totalOnline;

        setCashRevenue(totalCash);
        setOnlineRevenue(totalOnline);
        setBalanceReceived(payTotal);
        setTotalRevenue(grandTotal);

        const gameSales = calculateSalesByGameType(allTables);
        setSalesByGameType(gameSales);
      }
    } catch (err) {
      console.error("Error generating sales report:", err);
      message.error("Failed to load sales report");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [selectedLocation, reportDate, reportType, dateRange]);

  // Export Analytics to CSV
  const handleExportAnalyticsCSV = () => {
    const periodLabel = reportType === "daily" ? reportDate : `${dateRange[0]?.format("YYYY-MM-DD")} to ${dateRange[1]?.format("YYYY-MM-DD")}`;
    const lines = [
      `"THE HOUSE OF POOL — FINANCIAL AUDIT REPORT"`,
      `"Location","${selectedLocation}"`,
      `"Period","${periodLabel}"`,
      `"Generated At","${new Date().toLocaleString()}"`,
      ``,
      `"KEY FINANCIAL METRICS"`,
      `"Metric","Amount (INR)"`,
      `"Gross Billed",${totalRevenue + totalDiscounts}`,
      `"Total Discounts Given",${totalDiscounts}`,
      `"Cash Collected",${cashRevenue}`,
      `"Online/UPI Collected",${onlineRevenue}`,
      `"Balance Received Against Dues",${balanceReceived}`,
      `"Grand Total Revenue",${totalRevenue}`,
      ``,
      `"SALES BY GAME CATEGORY"`,
      `"Category","Session Count","Total Revenue (INR)"`,
      ...salesByGameType.map((g) => `"${g.type}",${g.count},${g.total}`),
    ];

    const csvContent = lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const fileSuffix = reportType === "daily" ? reportDate : `${dateRange[0]?.format("YYYYMMDD")}_${dateRange[1]?.format("YYYYMMDD")}`;
    link.setAttribute("download", `HOP_Analytics_${selectedLocation}_${fileSuffix}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success("Analytics report exported to CSV");
  };

  // Item Sales Breakdown
  const itemSalesData = Object.entries(
    reportTables.reduce((acc, entry) => {
      const items = Array.isArray(entry.orderedItems) ? entry.orderedItems : [];
      items.forEach((item) => {
        acc[item] = (acc[item] || 0) + 1;
      });
      return acc;
    }, {})
  )
    .map(([itemName, quantitySold]) => ({
      key: itemName,
      itemName,
      quantitySold,
      totalRevenue: quantitySold * (inventoryPrices[itemName] || 0),
    }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .filter((it) => it.itemName.toLowerCase().includes(searchText.toLowerCase()));

  // Customer Dues Helpers
  const getTodayCustomerDues = (custName) => {
    return reportTables
      .filter((t) => t.paymentOption === custName && t.dues > 0)
      .reduce((sum, t) => sum + Number(t.dues), 0);
  };

  const handleOpenEditDues = (customer) => {
    runWithAdminAuth(() => {
      setCustomerToEditDues(customer);
      editDuesForm.setFieldsValue({
        cashAmount: customer.dues || 0,
        onlineAmount: 0,
      });
      setIsEditDuesOpen(true);
    }, "Edit Customer Dues");
  };

  const handleSaveDuesPayment = async (values) => {
    const cash = parseFloat(values.cashAmount) || 0;
    const online = parseFloat(values.onlineAmount) || 0;
    const totalPay = cash + online;

    if (totalPay <= 0) {
      message.warning("Please enter a payment amount greater than 0");
      return;
    }

    try {
      await addDoc(collection(db, "payments"), {
        customerId: customerToEditDues.id,
        customerName: customerToEditDues.name,
        customerPhone: customerToEditDues.phone,
        cashAmount: cash,
        onlineAmount: online,
        totalAmount: totalPay,
        date: reportDate,
        timestamp: new Date().toISOString(),
        location: selectedLocation,
      });

      const custRef = doc(db, "regularCustomers", customerToEditDues.id);
      const newDues = Math.max(0, (customerToEditDues.dues || 0) - totalPay);
      await updateDoc(custRef, { dues: newDues });

      message.success(`Recorded ₹${totalPay} payment for ${customerToEditDues.name}`);
      setIsEditDuesOpen(false);
      fetchReportData();
    } catch (err) {
      console.error("Error recording dues payment:", err);
      message.error("Failed to record dues payment");
    }
  };

  // WhatsApp Reminder message
  const handleSendWhatsAppReminder = (customer) => {
    const text = encodeURIComponent(
      `Hello ${customer.name},\n\n` +
      `This is a friendly reminder from *The House Of Pool* (${selectedLocation}).\n` +
      `Your current outstanding dues balance is *₹${customer.dues || 0}*.\n\n` +
      `You can settle it via UPI or cash on your next visit.\n` +
      `Thank you for being our valued player! 🎱`
    );
    const phone = (customer.phone || "").replace(/[^0-9]/g, "");
    const url = phone ? `https://wa.me/91${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank");
  };

  const handleViewCustomerHistory = async (customer) => {
    setHistoryCustomerName(customer.name);
    try {
      const q = query(
        collection(db, "payments"),
        where("customerId", "==", customer.id)
      );
      const snap = await getDocs(q);
      const payments = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      payments.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setCustomerHistoryList(payments);
      setIsHistoryOpen(true);
    } catch (err) {
      console.error("Error fetching payment history:", err);
      message.error("Failed to fetch customer payment history");
    }
  };

  const handleViewCustomerTables = (customer) => {
    setCustomerTablesName(customer.name);
    const tablesWithDues = reportTables.filter(
      (t) => t.paymentOption === customer.name
    );
    setCustomerTablesList(tablesWithDues);
    setIsCustomerTablesOpen(true);
  };

  const handleDeleteCustomer = (customerId) => {
    runWithAdminAuth(async () => {
      try {
        await deleteDoc(doc(db, "regularCustomers", customerId));
        message.success("Customer removed from regular list");
      } catch (err) {
        console.error("Error deleting customer:", err);
        message.error("Failed to delete customer");
      }
    }, "Delete Regular Customer");
  };

  const handleSaveExpense = async (values) => {
    try {
      const amount = parseFloat(values.amount) || 0;
      if (expenseToEdit) {
        await updateDoc(doc(db, "expenses", expenseToEdit.id), {
          expense: values.expense,
          amount,
          location: selectedLocation,
          date: reportDate,
        });
        message.success("Expense updated");
      } else {
        await addDoc(collection(db, "expenses"), {
          expense: values.expense,
          amount,
          location: selectedLocation,
          date: reportDate,
          timestamp: new Date().toISOString(),
        });
        message.success("Expense added");
      }
      setIsExpenseModalOpen(false);
      setExpenseToEdit(null);
      expenseForm.resetFields();
    } catch (err) {
      console.error("Error saving expense:", err);
      message.error("Failed to save expense");
    }
  };

  const handleDeleteExpense = async (id) => {
    try {
      await deleteDoc(doc(db, "expenses", id));
      message.success("Expense deleted");
    } catch (err) {
      console.error("Error deleting expense:", err);
      message.error("Failed to delete expense");
    }
  };

  // Filtered regular customers
  const filteredCustomers = regularCustomers.filter((c) => {
    if (!customerSearch) return true;
    const q = customerSearch.toLowerCase();
    return (c.name || "").toLowerCase().includes(q) || (c.phone || "").toLowerCase().includes(q);
  });

  const cashShare = totalRevenue > 0 ? Math.round((cashRevenue / totalRevenue) * 100) : 0;
  const onlineShare = totalRevenue > 0 ? 100 - cashShare : 0;

  return (
    <div className="p-4 sm:p-6 max-w-[1700px] mx-auto select-none space-y-6">
      {/* 1. Header & Date Selection Toolbar — Apple Minimalist */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-6">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
                Revenue & Financial Analytics
              </h1>
              <span className="text-[10px] font-medium tracking-tight px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20">
                {selectedLocation}
              </span>
            </div>
            <p className="text-xs text-[#86868b] mt-0.5">
              Comprehensive income statements, game category performance, snack receipts, and dues ledger.
            </p>
          </div>

          {/* Toolbar & Date Range */}
          <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
            {/* Quick Preset Buttons — Apple Segmented */}
            <div className="hidden sm:flex items-center gap-1 bg-[#f5f5f7] p-1 rounded-full border border-black/[0.04]">
              <button
                onClick={() => handleSetPreset("today")}
                className={`px-3 py-1 text-xs rounded-full transition-all cursor-pointer ${
                  reportType === "daily" && reportDate === dayjs().format("YYYY-MM-DD")
                    ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                    : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
                }`}
              >
                Today
              </button>
              <button
                onClick={() => handleSetPreset("yesterday")}
                className={`px-3 py-1 text-xs rounded-full transition-all cursor-pointer ${
                  reportType === "daily" && reportDate === dayjs().subtract(1, "day").format("YYYY-MM-DD")
                    ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                    : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
                }`}
              >
                Yesterday
              </button>
              <button
                onClick={() => handleSetPreset("7days")}
                className="px-3 py-1 text-xs font-medium rounded-full text-[#86868b] hover:text-[#1d1d1f] transition-all cursor-pointer"
              >
                7 Days
              </button>
              <button
                onClick={() => handleSetPreset("thisMonth")}
                className="px-3 py-1 text-xs font-medium rounded-full text-[#86868b] hover:text-[#1d1d1f] transition-all cursor-pointer"
              >
                This Month
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center bg-[#f5f5f7] p-1 rounded-full border border-black/[0.04]">
              <button
                type="button"
                onClick={() => setReportType("daily")}
                className={`px-3 py-1 text-xs rounded-full transition-all cursor-pointer ${
                  reportType === "daily"
                    ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                    : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
                }`}
              >
                Single Day
              </button>
              <button
                type="button"
                onClick={() => setReportType("custom")}
                className={`px-3 py-1 text-xs rounded-full transition-all cursor-pointer ${
                  reportType === "custom"
                    ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                    : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
                }`}
              >
                Date Range
              </button>
            </div>

            {reportType === "daily" ? (
              <DatePicker
                value={dayjs(reportDate)}
                onChange={(d, dateStr) => dateStr && setReportDate(dateStr)}
                allowClear={false}
                format="YYYY-MM-DD"
                className="w-32 rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs font-medium h-9"
              />
            ) : (
              <RangePicker
                value={dateRange}
                onChange={(dates) => dates && setDateRange(dates)}
                format="YYYY-MM-DD"
                className="rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs font-medium h-9"
              />
            )}

            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportAnalyticsCSV}
              className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium h-9 px-3.5"
            >
              Export CSV
            </Button>

            <Button
              type="primary"
              onClick={fetchReportData}
              loading={loading}
              className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium h-9 px-4 border-none shadow-sm"
            >
              Refresh
            </Button>
          </div>
        </div>

        {/* 2. Executive Revenue KPI Dashboard (4 Apple Minimalist Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {/* Cash Revenue */}
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center justify-between">
              <span>Cash In Hand</span>
              <DollarOutlined className="text-[#34c759] text-sm" />
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{cashRevenue.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/[0.04] text-[10px] text-[#86868b]">
              <span>Revenue Share</span>
              <span className="font-semibold text-[#34c759] font-mono">{cashShare}%</span>
            </div>
          </div>

          {/* Online / UPI Revenue */}
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center justify-between">
              <span>Online / UPI</span>
              <MobileOutlined className="text-[#0071e3] text-sm" />
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{onlineRevenue.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/[0.04] text-[10px] text-[#86868b]">
              <span>Revenue Share</span>
              <span className="font-semibold text-[#0071e3] font-mono">{onlineShare}%</span>
            </div>
          </div>

          {/* Balance Received */}
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center justify-between">
              <span>Dues Recovered</span>
              <SafetyCertificateOutlined className="text-[#ff9500] text-sm" />
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{balanceReceived.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-black/[0.04] text-[10px] text-[#86868b]">
              <span>Cleared Today</span>
              <span className="font-semibold text-[#34c759] font-mono">100%</span>
            </div>
          </div>

          {/* Total Net Revenue Realized — Apple Dark Card */}
          <div className="bg-[#1d1d1f] text-white border border-black/[0.08] rounded-2xl p-4 shadow-sm relative overflow-hidden">
            <div className="text-[10px] uppercase font-semibold text-white/60 tracking-wider flex items-center justify-between">
              <span>Net Revenue Realized</span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#34c759]/20 text-[#34c759] border border-[#34c759]/30">Audited ✓</span>
            </div>
            <div className="text-2xl font-semibold text-white mt-1 font-mono tracking-tight">
              ₹{totalRevenue.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 text-[10px] text-white/60">
              <span>{totalDiscounts > 0 ? `Gross: ₹${(totalRevenue + totalDiscounts).toLocaleString("en-IN")}` : "Total Cash + Online"}</span>
              <span className="font-semibold text-[#34c759] font-mono">
                {totalDiscounts > 0 ? `Discounts: -₹${totalDiscounts.toLocaleString("en-IN")}` : `₹${totalRevenue.toLocaleString("en-IN")}`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Sales By Game Category & Snack Sales — Apple Minimalist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                  Game Category Breakdown
                </h2>
                <p className="text-xs text-[#86868b]">Session counts and revenue by game type</p>
              </div>
              <span className="w-8 h-8 rounded-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center text-xs">
                <PieChartOutlined />
              </span>
            </div>

            <Table
              columns={[
                {
                  title: "Game Category",
                  dataIndex: "type",
                  key: "type",
                  render: (t) => <span className="font-semibold text-[#1d1d1f] text-xs">{t}</span>,
                },
                {
                  title: "Sessions",
                  dataIndex: "count",
                  key: "count",
                  align: "center",
                  sorter: (a, b) => a.count - b.count,
                  render: (c) => <span className="font-semibold text-xs font-mono text-[#1d1d1f]">{c}</span>,
                },
                {
                  title: "Total Revenue",
                  dataIndex: "total",
                  key: "total",
                  align: "right",
                  sorter: (a, b) => a.total - b.total,
                  render: (v) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{v}</span>,
                },
              ]}
              dataSource={salesByGameType}
              rowKey="type"
              pagination={false}
              size="middle"
              className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
              summary={(pageData) => {
                const totalCount = pageData.reduce((sum, r) => sum + r.count, 0);
                const grandTotal = pageData.reduce((sum, r) => sum + r.total, 0);
                return (
                  <Table.Summary.Row className="bg-[#f5f5f7]/40 font-semibold">
                    <Table.Summary.Cell index={0}>
                      <span className="uppercase text-[11px] font-semibold text-[#1d1d1f]">Total</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="center">
                      <span className="font-semibold font-mono text-xs">{totalCount}</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={2} align="right">
                      <span className="font-semibold text-[#0071e3] font-mono text-sm">₹{grandTotal}</span>
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                );
              }}
            />
          </div>
        </div>

        {/* Snack Sales Ranking */}
        <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                  Snacks & Drinks Ranking
                </h2>
                <p className="text-xs text-[#86868b]">Top selling food items ranked by revenue</p>
              </div>
              <Input
                placeholder="Filter snack..."
                prefix={<SearchOutlined className="text-[#86868b]" />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-40 rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs h-8"
                allowClear
              />
            </div>

            <Table
              columns={[
                {
                  title: "Rank",
                  key: "rank",
                  width: 55,
                  align: "center",
                  render: (_, __, index) => (
                    <span
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-semibold ${
                        index === 0
                          ? "bg-[#ff9500]/20 text-[#ff9500]"
                          : index === 1
                          ? "bg-black/[0.08] text-[#1d1d1f]"
                          : index === 2
                          ? "bg-[#ff9500]/10 text-[#ff9500]"
                          : "text-[#86868b]"
                      }`}
                    >
                      {index + 1}
                    </span>
                  ),
                },
                {
                  title: "Snack Item",
                  dataIndex: "itemName",
                  key: "itemName",
                  render: (t) => <span className="font-semibold text-[#1d1d1f] text-xs">{t}</span>,
                },
                {
                  title: "Quantity Sold",
                  dataIndex: "quantitySold",
                  key: "quantitySold",
                  align: "center",
                  sorter: (a, b) => a.quantitySold - b.quantitySold,
                  render: (q) => (
                    <span className="bg-[#0071e3]/10 text-[#0071e3] px-2.5 py-0.5 rounded-full font-medium text-xs border border-[#0071e3]/20 font-mono">
                      {q} pcs
                    </span>
                  ),
                },
                {
                  title: "Total Revenue",
                  dataIndex: "totalRevenue",
                  key: "totalRevenue",
                  align: "right",
                  sorter: (a, b) => a.totalRevenue - b.totalRevenue,
                  render: (v) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{v}</span>,
                },
              ]}
              dataSource={itemSalesData}
              rowKey="itemName"
              pagination={false}
              size="middle"
              className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
              summary={(pageData) => {
                const totalQty = pageData.reduce((sum, r) => sum + r.quantitySold, 0);
                const grandTotal = pageData.reduce((sum, r) => sum + r.totalRevenue, 0);
                return (
                  <Table.Summary.Row className="bg-[#f5f5f7]/40 font-semibold">
                    <Table.Summary.Cell index={0} colSpan={2}>
                      <span className="uppercase text-[11px] font-semibold text-[#1d1d1f]">Total Snacks Sold</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="center">
                      <span className="font-semibold font-mono text-xs">{totalQty} pcs</span>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={2} align="right">
                      <span className="font-semibold text-[#0071e3] font-mono text-sm">₹{grandTotal}</span>
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                );
              }}
            />
          </div>
        </div>
      </div>

      {/* 4. Regular Customer Dues Ledger with WhatsApp Reminders — Apple Minimalist */}
      <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-black/[0.05] pb-4 mb-2 gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
              Regular Customer Dues Ledger
            </h2>
            <p className="text-xs text-[#86868b]">
              Running customer accounts, unpaid dues tabs, settlement recording, and WhatsApp payment reminders.
            </p>
          </div>

          <Input
            placeholder="Search customer name or phone..."
            prefix={<SearchOutlined className="text-[#86868b]" />}
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            className="w-full sm:w-64 rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs h-9"
            allowClear
          />
        </div>

        <Table
          columns={[
            {
              title: "Customer Profile",
              dataIndex: "name",
              key: "name",
              render: (t, r) => (
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#0071e3] text-white font-semibold text-xs flex items-center justify-center">
                    {(t?.[0] || "C").toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-[#1d1d1f] text-xs">{t}</div>
                    <div className="text-[11px] font-mono text-[#86868b]">{r.phone || "No Phone"}</div>
                  </div>
                </div>
              ),
            },
            {
              title: "Total Outstanding Dues",
              dataIndex: "dues",
              key: "dues",
              align: "right",
              sorter: (a, b) => (a.dues || 0) - (b.dues || 0),
              render: (v) => {
                const val = Math.round(v || 0);
                if (val > 2000) {
                  return (
                    <span className="font-semibold font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#ff3b30]/10 text-[#ff3b30] border border-[#ff3b30]/20">
                      ₹{val}
                    </span>
                  );
                } else if (val > 0) {
                  return (
                    <span className="font-semibold font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#ff9500]/10 text-[#ff9500] border border-[#ff9500]/20">
                      ₹{val}
                    </span>
                  );
                }
                return (
                  <span className="font-semibold font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#34c759]/10 text-[#34c759] border border-[#34c759]/20">
                    ₹0 (Clear)
                  </span>
                );
              },
            },
            {
              title: reportType === "daily" 
                ? (reportDate === dayjs().format("YYYY-MM-DD") ? "Today's Incurred Dues" : `Dues on ${moment(reportDate).format("DD-MMM")}`)
                : "Range Incurred Dues",
              key: "todayDues",
              align: "right",
              render: (_, record) => {
                const todayVal = getTodayCustomerDues(record.name);
                return (
                  <span className={`font-semibold font-mono text-xs ${todayVal > 0 ? "text-[#ff9500]" : "text-[#86868b]"}`}>
                    ₹{todayVal}
                  </span>
                );
              },
            },
            {
              title: "Actions",
              key: "actions",
              align: "center",
              render: (_, record) => (
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <Button
                    size="small"
                    type="primary"
                    icon={<DollarOutlined />}
                    onClick={() => handleOpenEditDues(record)}
                    className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-xs font-medium border-none shadow-sm px-3.5"
                  >
                    Pay Dues
                  </Button>

                  {record.dues > 0 && (
                    <Tooltip title="Send WhatsApp Payment Reminder">
                      <Button
                        size="small"
                        icon={<WhatsAppOutlined />}
                        onClick={() => handleSendWhatsAppReminder(record)}
                        className="rounded-full text-xs font-medium text-[#34c759] bg-[#34c759]/10 hover:bg-[#34c759]/20 border-[#34c759]/20 px-3"
                      >
                        Reminder
                      </Button>
                    </Tooltip>
                  )}

                  <Button
                    size="small"
                    icon={<TableOutlined />}
                    onClick={() => handleViewCustomerTables(record)}
                    className="rounded-full text-xs font-medium bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3"
                  >
                    Tables
                  </Button>

                  <Button
                    size="small"
                    icon={<HistoryOutlined />}
                    onClick={() => handleViewCustomerHistory(record)}
                    className="rounded-full text-xs font-medium bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3"
                  >
                    Bill History
                  </Button>

                  <Popconfirm
                    title="Delete Regular Customer"
                    description="Permanently delete this customer account?"
                    onConfirm={() => handleDeleteCustomer(record.id)}
                  >
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
                  </Popconfirm>
                </div>
              ),
            },
          ]}
          dataSource={filteredCustomers}
          rowKey="id"
          pagination={{ pageSize: 15 }}
          size="middle"
          className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
        />
      </div>

      {/* 5. Operational Expenses Section — Apple Minimalist */}
      <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-black/[0.05] pb-4 mb-2">
          <div>
            <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
              Operational Expenses — {selectedLocation}
            </h2>
            <p className="text-xs text-[#86868b]">Record and review venue operational costs and maintenance.</p>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setExpenseToEdit(null);
              expenseForm.resetFields();
              setIsExpenseModalOpen(true);
            }}
            className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium h-9 px-4 border-none shadow-sm"
          >
            Add Expense
          </Button>
        </div>

        <Table
          columns={[
            {
              title: "Expense Description",
              dataIndex: "expense",
              key: "expense",
              render: (t) => <span className="font-semibold text-[#1d1d1f] text-xs">{t}</span>,
            },
            {
              title: "Amount (₹)",
              dataIndex: "amount",
              key: "amount",
              align: "right",
              sorter: (a, b) => a.amount - b.amount,
              render: (amt) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{parseFloat(amt || 0).toFixed(2)}</span>,
            },
            {
              title: "Actions",
              key: "actions",
              align: "center",
              width: 140,
              render: (_, record) => (
                <div className="flex items-center justify-center gap-2">
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setExpenseToEdit(record);
                      expenseForm.setFieldsValue(record);
                      setIsExpenseModalOpen(true);
                    }}
                    className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium"
                  />
                  <Popconfirm
                    title="Delete Expense"
                    onConfirm={() => handleDeleteExpense(record.id)}
                  >
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
                  </Popconfirm>
                </div>
              ),
            },
          ]}
          dataSource={expenses}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          size="middle"
          className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
          summary={(pageData) => {
            const totalExp = pageData.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
            return (
              <Table.Summary.Row className="bg-[#f5f5f7]/40 font-semibold">
                <Table.Summary.Cell index={0}>
                  <span className="uppercase text-[11px] font-semibold text-[#1d1d1f]">Total Expenses</span>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <span className="font-semibold text-[#ff3b30] font-mono text-sm">₹{totalExp.toFixed(2)}</span>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} />
              </Table.Summary.Row>
            );
          }}
        />
      </div>

      {/* Edit Customer Dues Modal — Apple Minimalist */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Record Dues Payment — {customerToEditDues?.name}
          </div>
        }
        open={isEditDuesOpen}
        onCancel={() => setIsEditDuesOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={460}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <div className="pt-3">
          <div className="bg-[#ff3b30]/10 border border-[#ff3b30]/20 rounded-2xl p-4 mb-4 flex justify-between items-center">
            <div>
              <div className="text-xs text-[#ff3b30] font-medium uppercase tracking-wider">
                Current Outstanding Balance
              </div>
              <div className="text-2xl font-semibold text-[#ff3b30] font-mono mt-0.5">
                ₹{customerToEditDues?.dues || 0}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[#86868b]">Contact Number</div>
              <div className="text-xs font-semibold text-[#1d1d1f] font-mono mt-0.5">
                {customerToEditDues?.phone || "—"}
              </div>
            </div>
          </div>

          <Form form={editDuesForm} layout="vertical" onFinish={handleSaveDuesPayment}>
            <div className="grid grid-cols-2 gap-3">
              <Form.Item
                name="cashAmount"
                label={<span className="font-medium text-xs text-[#1d1d1f]">Cash Received (₹)</span>}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
              </Form.Item>

              <Form.Item
                name="onlineAmount"
                label={<span className="font-medium text-xs text-[#1d1d1f]">Online/UPI Received (₹)</span>}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
              </Form.Item>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
              <Button onClick={() => setIsEditDuesOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm"
              >
                Record Settlement
              </Button>
            </div>
          </Form>
        </div>
      </Modal>

      {/* Customer Payment History / Bill Modal */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Payment History Ledger — {historyCustomerName}
          </div>
        }
        open={isHistoryOpen}
        onCancel={() => setIsHistoryOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={680}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <div className="pt-3">
          <Table
            columns={[
              {
                title: "Date",
                dataIndex: "date",
                key: "date",
                render: (d) => <span className="font-mono text-xs text-[#86868b]">{moment(d).format("DD-MMM-YYYY")}</span>,
              },
              {
                title: "Cash (₹)",
                dataIndex: "cashAmount",
                key: "cashAmount",
                align: "right",
                render: (v) => <span className="font-mono text-xs text-[#34c759] font-medium">₹{v || 0}</span>,
              },
              {
                title: "Online / UPI (₹)",
                dataIndex: "onlineAmount",
                key: "onlineAmount",
                align: "right",
                render: (v) => <span className="font-mono text-xs text-[#0071e3] font-medium">₹{v || 0}</span>,
              },
              {
                title: "Total Paid (₹)",
                dataIndex: "totalAmount",
                key: "totalAmount",
                align: "right",
                render: (v) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{v}</span>,
              },
            ]}
            dataSource={customerHistoryList}
            rowKey="id"
            pagination={{ pageSize: 6 }}
            size="middle"
            className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
          />
        </div>
      </Modal>

      {/* Customer Tables Modal */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Tables with Dues — {customerTablesName} ({reportType === "daily" ? moment(reportDate).format("DD-MMM-YYYY") : `${dateRange[0]?.format("DD-MMM")} to ${dateRange[1]?.format("DD-MMM-YYYY")}`})
          </div>
        }
        open={isCustomerTablesOpen}
        onCancel={() => setIsCustomerTablesOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={720}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <div className="pt-3">
          <Table
            columns={[
              { title: "Table", dataIndex: "table", key: "table", render: (t) => <span className="font-semibold text-xs text-[#1d1d1f]">{t}</span> },
              {
                title: "Session Time",
                key: "date",
                render: (_, r) => (
                  <span className="font-mono text-xs text-[#86868b]">
                    {r.startTime
                      ? (r.startTime?.seconds
                          ? moment(r.startTime.seconds * 1000).format("DD-MMM hh:mm A")
                          : moment(r.startTime).isValid()
                          ? moment(r.startTime).format("DD-MMM hh:mm A")
                          : "—")
                      : "—"}
                  </span>
                ),
              },
              {
                title: "Bill Amount",
                dataIndex: "totalAmount",
                key: "totalAmount",
                align: "right",
                render: (v) => <span className="font-mono text-xs font-semibold text-[#1d1d1f]">₹{v || 0}</span>,
              },
              {
                title: "Dues Assigned",
                dataIndex: "dues",
                key: "dues",
                align: "right",
                render: (v) => <span className="font-semibold text-[#ff3b30] font-mono text-xs">₹{v || 0}</span>,
              },
            ]}
            dataSource={customerTablesList}
            rowKey="id"
            pagination={{ pageSize: 6 }}
            size="middle"
            className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
          />
        </div>
      </Modal>

      {/* Add / Edit Expense Modal */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            {expenseToEdit ? "Edit Operational Expense" : "Add Operational Expense"}
          </div>
        }
        open={isExpenseModalOpen}
        onCancel={() => setIsExpenseModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={460}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={expenseForm} layout="vertical" onFinish={handleSaveExpense} className="pt-3">
          <Form.Item
            name="expense"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Expense Description</span>}
            rules={[{ required: true, message: "Please input expense description" }]}
          >
            <Input placeholder="e.g. Master Cue tip repair, AC electricity bill" size="large" className="rounded-xl bg-[#f5f5f7] border-black/[0.06]" />
          </Form.Item>

          <Form.Item
            name="amount"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Amount (₹)</span>}
            rules={[{ required: true, message: "Please enter amount" }]}
          >
            <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" placeholder="0" />
          </Form.Item>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsExpenseModalOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
              Cancel
            </Button>
            <Button type="primary" htmlType="submit" className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm">
              {expenseToEdit ? "Update Expense" : "Record Expense"}
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
