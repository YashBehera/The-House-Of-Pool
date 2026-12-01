import React, { useState, useEffect, useMemo } from "react";
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Popconfirm,
  TimePicker,
  message,
  Typography,
  Tooltip,
  Badge,
} from "antd";
import {
  UserAddOutlined,
  PlayCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  MinusOutlined,
  ClockCircleOutlined,
  PhoneOutlined,
  WhatsAppOutlined,
  CheckCircleOutlined,
  CoffeeOutlined,
  FireOutlined,
  HourglassOutlined,
  RocketOutlined,
  OrderedListOutlined,
  TrophyOutlined,
  TableOutlined,
  SafetyCertificateOutlined,
  CopyOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { v4 as uuidv4 } from "uuid";
import {
  doc,
  onSnapshot,
  setDoc,
  getDoc,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import FoodOrderDropdown from "../components/Billing/FoodOrderDropdown";
import {
  LOCATIONS,
  OLD_HOUSE_CONFIG,
  NEW_HOUSE_CONFIG,
  detectGameType,
  DEFAULT_ITEM_PRICES,
} from "../config/locations";

const { Option } = Select;

// Clean undefined values recursively so Firestore never throws "Unsupported field value: undefined"
const cleanForFirestore = (val) => {
  if (val === undefined) return null;
  if (val === null || typeof val !== "object") return val;
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(cleanForFirestore);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined) {
      out[k] = cleanForFirestore(v);
    }
  }
  return out;
};

export default function QueuePage() {
  const { user } = useAuth();
  const {
    selectedLocation,
    selectedDate,
    activeTables,
    setActiveTables,
    inventoryPrices,
  } = useApp();

  const [queueData, setQueueData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(dayjs());

  // Modals
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAppointModalOpen, setIsAppointModalOpen] = useState(false);
  const [isFoodCheckoutModalOpen, setIsFoodCheckoutModalOpen] = useState(false);

  const [selectedQueueItem, setSelectedQueueItem] = useState(null);
  const [joinForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [appointForm] = Form.useForm();
  const [checkoutForm] = Form.useForm();

  // Tick clock every 10 seconds to update waiting elapsed time
  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs()), 10000);
    return () => clearInterval(timer);
  }, []);

  const queueDocId =
    selectedLocation === LOCATIONS.OLD_HOUSE
      ? `oldHouseQueue_${selectedDate}`
      : `newHouseQueue_${selectedDate}`;

  // 1. Listen to Real-time Queue
  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      doc(db, "queue", queueDocId),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().data) {
          setQueueData(docSnap.data().data);
        } else {
          setQueueData([]);
        }
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching queue:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [queueDocId]);

  // 2. Listen to tables to know occupied vs available tables
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, "tables", `${selectedLocation}_${selectedDate}`),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().data) {
          setActiveTables(docSnap.data().data);
        }
      }
    );
    return () => unsub();
  }, [selectedLocation, selectedDate]);

  // 3. Listen to Inventory Stock for the selected location
  const [inventoryStock, setInventoryStock] = useState({});
  useEffect(() => {
    const docId =
      selectedLocation === LOCATIONS.OLD_HOUSE
        ? "oldHouseStock"
        : "newHouseStock";

    const unsub = onSnapshot(
      doc(db, "inventory", docId),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().data) {
          setInventoryStock(docSnap.data().data);
        } else {
          setInventoryStock({});
        }
      },
      (err) => console.error("Error fetching inventory stock:", err)
    );
    return () => unsub();
  }, [selectedLocation]);

  const saveQueueToDb = async (newQueue) => {
    try {
      await setDoc(doc(db, "queue", queueDocId), { data: newQueue }, { merge: true });
    } catch (err) {
      console.error("Error saving queue:", err);
      message.error("Failed to update queue in database");
    }
  };

  // Get available tables that are NOT currently occupied
  const getAvailableTables = () => {
    const occupiedNames = new Set(
      activeTables.filter((t) => !t.isClosed).map((t) => t.table)
    );

    let allSlotNames = [];
    if (selectedLocation === LOCATIONS.OLD_HOUSE) {
      allSlotNames = [
        ...OLD_HOUSE_CONFIG.tables,
        ...OLD_HOUSE_CONFIG.ps,
        ...OLD_HOUSE_CONFIG.tt,
        ...OLD_HOUSE_CONFIG.turf,
      ];
    } else {
      allSlotNames = [
        ...NEW_HOUSE_CONFIG.tables,
        ...NEW_HOUSE_CONFIG.ps,
      ];
    }

    return allSlotNames.filter((slot) => !occupiedNames.has(slot));
  };

  const availableTablesList = getAvailableTables();

  // Helper to compute elapsed wait time
  const getElapsedWaitString = (item) => {
    if (!item.createdAt && !item.addedAt) return "Just now";
    let joinTime = item.createdAt ? dayjs(item.createdAt) : null;
    if (!joinTime || !joinTime.isValid()) {
      // Parse addedAt (e.g. "09:30 PM")
      const parsed = dayjs(`${selectedDate} ${item.addedAt}`, "YYYY-MM-DD hh:mm A");
      if (parsed.isValid()) joinTime = parsed;
    }
    if (!joinTime || !joinTime.isValid()) return item.addedAt || "Just now";

    const diffMins = Math.max(0, now.diff(joinTime, "minute"));
    if (diffMins < 1) return "Just joined";
    if (diffMins < 60) return `${diffMins} min ago`;
    const hrs = Math.floor(diffMins / 60);
    const remMins = diffMins % 60;
    return `${hrs}h ${remMins}m ago`;
  };

  const getElapsedMinutes = (item) => {
    let joinTime = item.createdAt ? dayjs(item.createdAt) : null;
    if (!joinTime || !joinTime.isValid()) {
      const parsed = dayjs(`${selectedDate} ${item.addedAt}`, "YYYY-MM-DD hh:mm A");
      if (parsed.isValid()) joinTime = parsed;
    }
    if (!joinTime || !joinTime.isValid()) return 0;
    return Math.max(0, now.diff(joinTime, "minute"));
  };

  // Join Queue
  const handleJoinQueue = async (values) => {
    const newEntry = {
      id: uuidv4(),
      name: values.name.trim(),
      mobile: values.mobile ? values.mobile.trim() : "",
      gameTypes: values.gameTypes || [],
      addedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      createdAt: new Date().toISOString(),
      foodItems: [],
    };

    const updated = [...queueData, newEntry];
    setQueueData(updated);
    await saveQueueToDb(updated);
    setIsJoinModalOpen(false);
    joinForm.resetFields();
    message.success(`${newEntry.name} added to waiting queue!`);
  };

  // Edit Queue Entry
  const handleOpenEdit = (record) => {
    setSelectedQueueItem(record);
    editForm.setFieldsValue({
      name: record.name,
      mobile: record.mobile,
      gameTypes: record.gameTypes,
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (values) => {
    const updated = queueData.map((q) =>
      q.id === selectedQueueItem.id
        ? {
            ...q,
            name: values.name.trim(),
            mobile: values.mobile ? values.mobile.trim() : "",
            gameTypes: values.gameTypes || [],
          }
        : q
    );
    setQueueData(updated);
    await saveQueueToDb(updated);
    setIsEditModalOpen(false);
    message.success("Queue entry updated");
  };

  // Appoint Table Modal
  const handleOpenAppoint = (record) => {
    setSelectedQueueItem(record);

    // Auto-select first matching available table if possible
    let suggested = undefined;
    if (availableTablesList.length > 0) {
      if (record.gameTypes && record.gameTypes.length > 0) {
        // Try finding one that matches
        suggested = availableTablesList.find((slot) => {
          const type = detectGameType(slot);
          return record.gameTypes.some((pref) => pref.toLowerCase().includes(type.toLowerCase()) || type.toLowerCase().includes(pref.toLowerCase()));
        });
      }
      if (!suggested) suggested = availableTablesList[0];
    }

    appointForm.setFieldsValue({
      table: suggested,
      startTime: dayjs(),
    });
    setIsAppointModalOpen(true);
  };

  // Confirm Table Appointment
  const handleConfirmAppoint = async (values) => {
    const appointedTable = values.table;
    const startObj = values.startTime ? values.startTime.toDate() : new Date();

    const newSession = {
      id: uuidv4(),
      table: appointedTable,
      name: selectedQueueItem.name,
      phone: selectedQueueItem.mobile,
      startTime: startObj.toISOString(),
      endTime: null,
      duration: 0,
      durationString: "—",
      orderedItems: selectedQueueItem.foodItems || [],
      cashAmount: 0,
      onlineAmount: 0,
      totalAmount: 0,
      gameType: detectGameType(appointedTable),
      isClosed: false,
      location: selectedLocation,
      paymentOption: "Paid",
    };

    // 1. Fetch fresh tables document to ensure no race conditions
    const docId = `${selectedLocation}_${selectedDate}`;
    const docRef = doc(db, "tables", docId);
    const snap = await getDoc(docRef);
    let currentTables = [];
    if (snap.exists() && snap.data().data) {
      currentTables = snap.data().data;
    } else {
      currentTables = [...activeTables];
    }

    const sanitizedTables = [...currentTables.filter((t) => t.id !== newSession.id), newSession].map((t) => ({
      ...t,
      startTime: t.startTime ? (typeof t.startTime === "string" ? t.startTime : new Date(t.startTime).toISOString()) : null,
      endTime: t.endTime ? (typeof t.endTime === "string" ? t.endTime : new Date(t.endTime).toISOString()) : null,
    }));

    setActiveTables(sanitizedTables);
    await setDoc(
      docRef,
      cleanForFirestore({ data: sanitizedTables, location: selectedLocation, date: selectedDate }),
      { merge: true }
    );

    // 2. Remove from queue
    const updatedQueue = queueData.filter((q) => q.id !== selectedQueueItem.id);
    setQueueData(updatedQueue);
    await saveQueueToDb(updatedQueue);

    setIsAppointModalOpen(false);
    message.success(`Table ${appointedTable} appointed to ${selectedQueueItem.name}!`);
  };

  // Add / Remove Food in Queue (with real-time inventory stock synchronization)
  const handleQueueFoodChange = async (queueId, item, delta) => {
    const updated = queueData.map((q) => {
      if (q.id !== queueId) return q;
      const items = [...(q.foodItems || [])];
      if (delta > 0) {
        items.push(item);
      } else {
        const idx = items.lastIndexOf(item);
        if (idx !== -1) items.splice(idx, 1);
      }
      return { ...q, foodItems: items };
    });
    setQueueData(updated);
    await saveQueueToDb(updated);

    // Sync inventory stock count in Firestore
    try {
      const docId =
        selectedLocation === LOCATIONS.OLD_HOUSE
          ? "oldHouseStock"
          : "newHouseStock";
      const invRef = doc(db, "inventory", docId);
      const invSnap = await getDoc(invRef);
      if (invSnap.exists() && invSnap.data().data) {
        const invData = invSnap.data().data;
        const curr = invData[item] || { available: 0, sold: 0 };
        if (delta > 0) {
          invData[item] = {
            ...curr,
            available: Math.max(0, (curr.available || 0) - 1),
            sold: (curr.sold || 0) + 1,
          };
        } else {
          invData[item] = {
            ...curr,
            available: (curr.available || 0) + 1,
            sold: Math.max(0, (curr.sold || 0) - 1),
          };
        }
        await setDoc(invRef, { data: invData }, { merge: true });
      }
    } catch (err) {
      console.error("Error updating inventory from queue:", err);
    }
  };

  // Send WhatsApp Ready Notification
  const handleSendReadyWhatsApp = (record) => {
    if (!record.mobile) {
      message.warning("Customer does not have a registered mobile number");
      return;
    }
    const cleanPhone = record.mobile.replace(/\D/g, "");
    const formattedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = `🎱 *The House Of Pool - Table Ready Notification*\n\nHello *${record.name}*! 👋\n\nYour table at *${selectedLocation}* is now ready for you! Please proceed to the billing counter to start your session.\n\nThank you for waiting!`;
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  // Remove from Queue (with food checkout check)
  const handleRemoveClick = (record) => {
    if (record.foodItems && record.foodItems.length > 0) {
      setSelectedQueueItem(record);
      const totalSnacks = record.foodItems.reduce(
        (sum, item) => sum + (inventoryPrices[item] || 0),
        0
      );
      checkoutForm.setFieldsValue({
        cashAmount: totalSnacks,
        onlineAmount: 0,
      });
      setIsFoodCheckoutModalOpen(true);
    } else {
      confirmDeleteQueue(record.id);
    }
  };

  const confirmDeleteQueue = async (id) => {
    const updated = queueData.filter((q) => q.id !== id);
    setQueueData(updated);
    await saveQueueToDb(updated);
    message.success("Removed from queue");
  };

  // Food Checkout upon Queue removal
  const handleCompleteFoodCheckout = async (values) => {
    const cash = parseFloat(values.cashAmount) || 0;
    const online = parseFloat(values.onlineAmount) || 0;
    const items = selectedQueueItem.foodItems || [];

    const tablesSnap = await getDoc(
      doc(db, "tables", `${selectedLocation}_${selectedDate}`)
    );
    let tables = tablesSnap.exists() && tablesSnap.data().data ? tablesSnap.data().data : [];

    let foodRowIndex = tables.findIndex((t) => t.name === "FOOD");
    if (foodRowIndex === -1) {
      const foodRow = {
        id: uuidv4(),
        table: "Food",
        name: "FOOD",
        phone: "",
        startTime: null,
        endTime: null,
        duration: null,
        durationString: "—",
        orderedItems: items,
        cashAmount: Math.round(cash),
        onlineAmount: Math.round(online),
        totalAmount: Math.round(cash + online),
        gameType: "FOOD",
        isClosed: false,
        location: selectedLocation,
      };
      tables = [foodRow, ...tables];
    } else {
      const foodRow = tables[foodRowIndex];
      tables[foodRowIndex] = {
        ...foodRow,
        orderedItems: [...(foodRow.orderedItems || []), ...items],
        cashAmount: (foodRow.cashAmount || 0) + Math.round(cash),
        onlineAmount: (foodRow.onlineAmount || 0) + Math.round(online),
        totalAmount: (foodRow.totalAmount || 0) + Math.round(cash + online),
      };
    }

    await setDoc(
      doc(db, "tables", `${selectedLocation}_${selectedDate}`),
      cleanForFirestore({ data: tables }),
      { merge: true }
    );

    await confirmDeleteQueue(selectedQueueItem.id);
    setIsFoodCheckoutModalOpen(false);
    message.success("Food checkout recorded to walk-in food ledger");
  };

  const gameOptions =
    selectedLocation === LOCATIONS.OLD_HOUSE
      ? ["Small Table (Snooker)", "Medium Table (Snooker)", "Large Table (Snooker)", "Table Tennis", "PS5 Console", "Turf Field"]
      : ["Small Table (Snooker)", "Medium Table (Snooker)", "PS5 Console"];

  // All available items in inventory (combining DEFAULT_ITEM_PRICES, inventoryStock, and inventoryPrices)
  // with a stable, deterministic sort so items NEVER shuffle when quantities change!
  const allAvailableInventoryItems = useMemo(() => {
    const keys = new Set([
      ...Object.keys(DEFAULT_ITEM_PRICES),
      ...Object.keys(inventoryStock || {}),
      ...Object.keys(inventoryPrices || {}),
    ]);
    const defaultKeys = Object.keys(DEFAULT_ITEM_PRICES);
    return Array.from(keys)
      .filter(Boolean)
      .sort((a, b) => {
        const idxA = defaultKeys.indexOf(a);
        const idxB = defaultKeys.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b);
      });
  }, [inventoryStock, inventoryPrices]);

  // Helper to get real-time price of any snack
  const getSnackPrice = (item) => {
    const stockInfo = inventoryStock[item] || {};
    return inventoryPrices[item] !== undefined
      ? inventoryPrices[item]
      : stockInfo.price !== undefined
      ? stockInfo.price
      : DEFAULT_ITEM_PRICES[item] || 0;
  };

  // Queue metrics
  const totalWaiting = queueData.length;
  const activeSessionsList = activeTables.filter((t) => !t.isClosed && t.name !== "FOOD");
  const occupiedCount = activeSessionsList.length;
  const totalSnackRevenueWaiting = queueData.reduce((total, q) => {
    return total + (q.foodItems || []).reduce((sub, it) => sub + getSnackPrice(it), 0);
  }, 0);

  // Per-game-type breakdown across Currently Waiting, Available Slots, and Active Tables
  const gameTypeBreakdown = useMemo(() => {
    const isOldHouse = selectedLocation === LOCATIONS.OLD_HOUSE;
    const baseTypes = isOldHouse
      ? ["Snooker", "PS5", "TT", "Turf"]
      : ["Snooker", "PS5"];

    const categorize = (val) => {
      const lower = (val || "").toLowerCase();
      if (lower.includes("tennis")) return "TT";
      if (lower.includes("turf")) return "Turf";
      if (lower.includes("ps") || lower.includes("controller") || lower.includes("play station")) return "PS5";
      if (lower.includes("snooker") || lower.startsWith("table ")) return "Snooker";
      return null;
    };

    const waiting = Object.fromEntries(baseTypes.map((k) => [k, 0]));
    let waitingAny = 0;
    queueData.forEach((q) => {
      if (!q.gameTypes || q.gameTypes.length === 0) {
        waitingAny += 1;
      } else {
        const matched = new Set(q.gameTypes.map(categorize).filter(Boolean));
        if (matched.size === 0) {
          waitingAny += 1;
        } else {
          matched.forEach((cat) => {
            if (waiting[cat] !== undefined) waiting[cat] += 1;
          });
        }
      }
    });

    const available = Object.fromEntries(baseTypes.map((k) => [k, 0]));
    availableTablesList.forEach((slot) => {
      const cat = categorize(slot);
      if (cat && available[cat] !== undefined) available[cat] += 1;
    });

    const active = Object.fromEntries(baseTypes.map((k) => [k, 0]));
    activeSessionsList.forEach((t) => {
      const cat = categorize(t.gameType || t.table);
      if (cat && active[cat] !== undefined) active[cat] += 1;
    });

    const waitingEntries = Object.entries(waiting);
    if (waitingAny > 0) waitingEntries.push(["Any", waitingAny]);

    return {
      waiting: waitingEntries,
      available: Object.entries(available),
      active: Object.entries(active),
    };
  }, [queueData, availableTablesList, activeSessionsList, selectedLocation]);

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto select-none space-y-6">
      {/* Apple Minimalist Hero Banner & KPI HUD */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
                Customer Waiting Queue
              </h1>
              <span className="text-[10px] font-medium tracking-tight px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20">
                {selectedLocation}
              </span>
            </div>
            <p className="text-xs text-[#86868b] mt-0.5">
              Monitor incoming players, record lounge snacks, and dispatch freed tables seamlessly.
            </p>
          </div>

          <Button
            type="primary"
            icon={<UserAddOutlined />}
            onClick={() => setIsJoinModalOpen(true)}
            size="large"
            className="bg-[#0071e3] hover:bg-[#0077ed] text-xs font-medium border-none rounded-full h-10 px-5 shadow-sm"
          >
            Add to Queue
          </Button>
        </div>

        {/* 4 Clean Apple KPI Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
                <HourglassOutlined className="text-[#ff9500]" /> Currently Waiting
              </div>
              <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 tracking-tight">
                {totalWaiting} <span className="text-xs font-normal text-[#86868b]">players</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-black/[0.05]">
              {gameTypeBreakdown.waiting.map(([label, count]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 bg-white border border-black/[0.06] px-2 py-0.5 rounded-full text-[11px] font-medium text-[#86868b]"
                >
                  <span>{label}</span>
                  <strong className="font-mono font-semibold text-[#1d1d1f]">{count}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
                <CheckCircleOutlined className="text-[#34c759]" /> Available Slots
              </div>
              <div className="text-2xl font-semibold text-[#34c759] mt-1 tracking-tight">
                {availableTablesList.length} <span className="text-xs font-normal text-[#86868b]">ready</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-black/[0.05]">
              {gameTypeBreakdown.available.map(([label, count]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 bg-white border border-black/[0.06] px-2 py-0.5 rounded-full text-[11px] font-medium text-[#86868b]"
                >
                  <span>{label}</span>
                  <strong className="font-mono font-semibold text-[#34c759]">{count}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4 flex flex-col justify-between">
            <div>
              <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
                <FireOutlined className="text-[#ff3b30]" /> Active Tables
              </div>
              <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 tracking-tight">
                {occupiedCount} <span className="text-xs font-normal text-[#86868b]">occupied</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-black/[0.05]">
              {gameTypeBreakdown.active.map(([label, count]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 bg-white border border-black/[0.06] px-2 py-0.5 rounded-full text-[11px] font-medium text-[#86868b]"
                >
                  <span>{label}</span>
                  <strong className="font-mono font-semibold text-[#ff3b30]">{count}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <CoffeeOutlined className="text-[#0071e3]" /> Queue Snacks
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{totalSnackRevenueWaiting}
            </div>
          </div>
        </div>
      </div>

      {/* Main Waiting List Container — Apple Card */}
      <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-black/[0.05]">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#1d1d1f] flex items-center gap-2">
              <OrderedListOutlined className="text-[#0071e3]" /> Active Queue Lineup
              <span className="bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                {totalWaiting} in line
              </span>
            </h2>
            <p className="text-xs text-[#86868b] mt-0.5">
              Sorted by queue arrival order. First-come, first-served allocation with instant table appointment.
            </p>
          </div>

          {availableTablesList.length > 0 && (
            <div className="flex items-center gap-2 bg-[#34c759]/10 text-[#248a3d] border border-[#34c759]/20 px-3.5 py-1.5 rounded-full text-xs font-medium">
              <span className="w-2 h-2 rounded-full bg-[#34c759] animate-pulse" />
              <span>Tables Open Now:</span>
              <span className="font-semibold">{availableTablesList.slice(0, 3).join(", ")}{availableTablesList.length > 3 ? ` +${availableTablesList.length - 3} more` : ""}</span>
            </div>
          )}
        </div>

        {queueData.length === 0 ? (
          <div className="text-center py-14 px-4">
            <div className="w-16 h-16 rounded-[20px] bg-[#f5f5f7] border border-black/[0.04] mx-auto flex items-center justify-center mb-3.5 shadow-xs">
              <TrophyOutlined className="text-[#86868b] text-2xl" />
            </div>
            <h3 className="text-base font-semibold text-[#1d1d1f] mb-1">Queue is Currently Empty</h3>
            <p className="text-xs text-[#86868b] max-w-md mx-auto mb-5 font-normal">
              There are no players currently waiting for a table. All arriving guests can be immediately seated!
            </p>
            <Button
              type="primary"
              icon={<UserAddOutlined />}
              onClick={() => setIsJoinModalOpen(true)}
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium rounded-full px-5 h-9 border-none shadow-sm"
            >
              Add Walk-In to Queue
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {queueData.map((record, index) => {
              const waitMins = getElapsedMinutes(record);
              const waitStr = getElapsedWaitString(record);
              const isNextUp = index === 0;

              // Snack count & price
              const snackCounts = (record.foodItems || []).reduce((acc, it) => {
                acc[it] = (acc[it] || 0) + 1;
                return acc;
              }, {});
              const snackTotal = (record.foodItems || []).reduce(
                (sum, it) => sum + getSnackPrice(it),
                0
              );

              return (
                <div
                  key={record.id}
                  className={`rounded-[22px] p-5 sm:p-5.5 border transition-all duration-200 ${
                    isNextUp
                      ? "bg-white border-[#0071e3]/30 shadow-[0_4px_20px_rgba(0,113,227,0.08)] ring-1 ring-[#0071e3]/20"
                      : "bg-white border-black/[0.06] hover:border-black/[0.12] shadow-[0_2px_8px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.04)]"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    {/* Left: Position Rank + Customer Identity + Contact & Status Strip */}
                    <div className="flex items-start gap-4">
                      {/* Queue position badge (Apple Squircle) */}
                      <div
                        className={`w-12 h-12 rounded-[16px] flex flex-col items-center justify-center shrink-0 font-mono select-none ${
                          isNextUp
                            ? "bg-[#0071e3] text-white shadow-sm ring-4 ring-[#0071e3]/15"
                            : index === 1
                            ? "bg-[#1d1d1f] text-white shadow-sm"
                            : "bg-[#f5f5f7] text-[#1d1d1f] border border-black/[0.06]"
                        }`}
                      >
                        <span className="text-[9px] uppercase font-bold tracking-wider leading-none">
                          {isNextUp ? "NEXT" : "POS"}
                        </span>
                        <span className="text-lg font-bold leading-none mt-1">#{index + 1}</span>
                      </div>

                      {/* Customer Details & Contact Actions Strip */}
                      <div className="space-y-2">
                        {/* Name + Next in Line + Wait Duration Pill */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-base sm:text-lg text-[#1d1d1f] tracking-tight">
                            {record.name}
                          </span>

                          {isNextUp && (
                            <span className="bg-[#34c759]/10 text-[#248a3d] border border-[#34c759]/20 text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full flex items-center gap-1.5 shadow-2xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#34c759] animate-pulse" />
                              Next in Line
                            </span>
                          )}

                          {/* Wait duration pill */}
                          <span
                            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 border ${
                              waitMins >= 25
                                ? "bg-[#ff3b30]/10 text-[#ff3b30] border-[#ff3b30]/20"
                                : waitMins >= 12
                                ? "bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/20"
                                : "bg-[#f5f5f7] text-[#86868b] border-black/[0.04]"
                            }`}
                          >
                            <HourglassOutlined className={waitMins >= 25 ? "text-[#ff3b30]" : "text-[#86868b]"} />
                            <span>Wait: <strong className="font-semibold text-[#1d1d1f]">{waitStr}</strong></span>
                          </span>
                        </div>

                        {/* Contact details & direct actions card bar */}
                        <div className="flex items-center gap-2 flex-wrap pt-0.5">
                          {record.mobile ? (
                            <>
                              {/* Phone Pill with 1-click call and copy */}
                              <div className="inline-flex items-center bg-[#f5f5f7] border border-black/[0.06] rounded-full pl-2.5 pr-1 py-0.5 gap-1.5 hover:bg-[#e8e8ed] transition-colors">
                                <a
                                  href={`tel:${record.mobile}`}
                                  className="text-xs font-mono font-medium text-[#1d1d1f] hover:text-[#0071e3] flex items-center gap-1.5 transition-colors"
                                  title="Click to dial"
                                >
                                  <PhoneOutlined className="text-[#0071e3] text-xs" />
                                  <span>{record.mobile}</span>
                                </a>
                                <Tooltip title="Copy Phone Number">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(record.mobile);
                                      message.success("Phone number copied!");
                                    }}
                                    className="w-5 h-5 rounded-full flex items-center justify-center text-[#86868b] hover:text-[#1d1d1f] hover:bg-white transition-all cursor-pointer"
                                  >
                                    <CopyOutlined className="text-[10px]" />
                                  </button>
                                </Tooltip>
                              </div>

                              {/* WhatsApp Direct Action Pill */}
                              <Tooltip title="Send WhatsApp Table Ready Alert">
                                <button
                                  type="button"
                                  onClick={() => handleSendReadyWhatsApp(record)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#34c759]/10 hover:bg-[#34c759]/20 text-[#248a3d] border border-[#34c759]/25 text-xs font-semibold transition-all active:scale-95 cursor-pointer shadow-2xs group"
                                >
                                  <WhatsAppOutlined className="text-[#34c759] text-xs transition-transform group-hover:scale-110" />
                                  <span>Notify Ready</span>
                                </button>
                              </Tooltip>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f5f5f7] text-[#86868b] text-[11px] border border-black/[0.04] italic">
                              <PhoneOutlined className="text-[10px] opacity-40" />
                              <span>No phone provided</span>
                            </span>
                          )}

                          {/* Joined Arrival Timestamp Pill */}
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f5f5f7] text-[#86868b] text-[11px] font-medium border border-black/[0.04]">
                            <ClockCircleOutlined className="text-[10px] text-[#86868b]" />
                            <span>Joined <strong>{record.addedAt}</strong></span>
                          </span>
                        </div>

                        {/* Preferred Game tags ("Wants") */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[11px] text-[#86868b] font-medium mr-0.5">Wants:</span>
                          {(record.gameTypes && record.gameTypes.length > 0) ? (
                            record.gameTypes.map((type) => (
                              <span
                                key={type}
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#f5f5f7] text-[#1d1d1f] border border-black/[0.06]"
                              >
                                {type.includes("Snooker") || type.includes("Table") ? (
                                  <TrophyOutlined className="text-[#0071e3] text-xs" />
                                ) : type.includes("PS") ? (
                                  <PlayCircleOutlined className="text-[#0071e3] text-xs" />
                                ) : type.includes("Tennis") ? (
                                  <TableOutlined className="text-[#0071e3] text-xs" />
                                ) : (
                                  <SafetyCertificateOutlined className="text-[#34c759] text-xs" />
                                )}
                                <span>{type}</span>
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-[#86868b] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full border border-black/[0.04]">
                              Any Available Slot
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Snacks Ordered + Dispatch Direct Actions */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 lg:self-center">
                      {/* Snacks in queue (Apple Card - Graceful Fixed Height) */}
                      <div className="bg-[#f5f5f7] rounded-2xl p-2.5 sm:p-3 border border-black/[0.04] w-full sm:w-[320px] lg:w-[340px] shrink-0">
                        {/* Header: Title + Count + Total + Menu Button */}
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#1d1d1f] mb-1.5">
                          <span className="flex items-center gap-1.5 text-[#86868b]">
                            <CoffeeOutlined className="text-[#ff9500]" />
                            <span className="font-semibold text-[#1d1d1f]">Lounge Snacks</span>
                            {(record.foodItems || []).length > 0 && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-[#0071e3]/10 text-[#0071e3] font-semibold">
                                {record.foodItems.length}
                              </span>
                            )}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {snackTotal > 0 && (
                              <span className="text-[#0071e3] font-semibold font-mono text-xs">₹{snackTotal}</span>
                            )}
                            <FoodOrderDropdown
                              recordId={record.id}
                              orderedItems={record.foodItems || []}
                              inventoryStock={inventoryStock}
                              inventoryPrices={inventoryPrices}
                              onAddItem={(id, itm) => handleQueueFoodChange(id, itm, 1)}
                              onRemoveItem={(id, itm) => handleQueueFoodChange(id, itm, -1)}
                            >
                              <Button
                                size="small"
                                className="h-5.5 px-2 text-[10px] rounded-full bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] border border-black/[0.06] flex items-center gap-1 shadow-2xs font-medium cursor-pointer"
                              >
                                <PlusOutlined className="text-[8px] text-[#0071e3]" />
                                <span>Menu</span>
                              </Button>
                            </FoodOrderDropdown>
                          </div>
                        </div>

                        {/* Ordered snacks chips (single-row horizontal scrollable) */}
                        {Object.keys(snackCounts).length > 0 ? (
                          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 mb-1.5">
                            {Object.entries(snackCounts).map(([item, qty]) => (
                              <span
                                key={item}
                                className="shrink-0 inline-flex items-center gap-1 bg-white text-[#1d1d1f] border border-black/[0.06] text-[10px] font-medium px-2 py-0.5 rounded-full shadow-2xs"
                              >
                                <span>{qty}× {item}</span>
                                <button
                                  type="button"
                                  onClick={() => handleQueueFoodChange(record.id, item, -1)}
                                  className="text-[#86868b] hover:text-[#ff3b30] ml-0.5 cursor-pointer font-bold transition-colors text-[11px] leading-none"
                                  title="Remove 1 item"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[10px] text-[#86868b] italic mb-1.5 flex items-center justify-between">
                            <span>No snacks ordered</span>
                            <span className="text-[9px] text-[#86868b]/70 font-mono">1-tap add below</span>
                          </div>
                        )}

                        {/* Graceful 1-Row Quick Add Rail with wheel scroll & left/right buttons */}
                        <div className="relative group/snackrail flex items-center">
                          {/* Left Scroll Chevron */}
                          <button
                            type="button"
                            onClick={(e) => {
                              const track = e.currentTarget.parentElement?.querySelector(".snack-rail-track");
                              if (track) track.scrollBy({ left: -140, behavior: "smooth" });
                            }}
                            className="hidden group-hover/snackrail:flex absolute -left-1.5 z-10 w-4 h-4 rounded-full bg-white/95 shadow-sm border border-black/[0.08] items-center justify-center text-[#1d1d1f] hover:bg-[#f5f5f7] text-[8px] transition-all cursor-pointer"
                            title="Scroll left"
                          >
                            <LeftOutlined />
                          </button>

                          {/* Horizontal scroll track with wheel listener */}
                          <div
                            onWheel={(e) => {
                              if (e.deltaY !== 0) {
                                e.currentTarget.scrollLeft += e.deltaY;
                              }
                            }}
                            className="snack-rail-track flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 w-full"
                          >
                            {allAvailableInventoryItems.map((item) => {
                              const price = getSnackPrice(item);
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => handleQueueFoodChange(record.id, item, 1)}
                                  className="shrink-0 whitespace-nowrap text-[10px] bg-white hover:bg-[#e8e8ed] active:bg-[#dcdce0] border border-black/[0.06] text-[#1d1d1f] px-2 py-0.5 rounded-full font-medium transition cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1"
                                  title={`Add 1 ${item} (₹${price})`}
                                >
                                  <span>+{item}</span>
                                  <span className="text-[#86868b] font-mono text-[9px]">₹{price}</span>
                                </button>
                              );
                            })}
                          </div>

                          {/* Right Scroll Chevron */}
                          <button
                            type="button"
                            onClick={(e) => {
                              const track = e.currentTarget.parentElement?.querySelector(".snack-rail-track");
                              if (track) track.scrollBy({ left: 140, behavior: "smooth" });
                            }}
                            className="hidden group-hover/snackrail:flex absolute -right-1.5 z-10 w-4 h-4 rounded-full bg-white/95 shadow-sm border border-black/[0.08] items-center justify-center text-[#1d1d1f] hover:bg-[#f5f5f7] text-[8px] transition-all cursor-pointer"
                            title="Scroll right"
                          >
                            <RightOutlined />
                          </button>
                        </div>
                      </div>

                      {/* Direct Actions: Appoint Table, Edit, Delete */}
                      <div className="flex items-center gap-2">
                        <Button
                          type="primary"
                          icon={<PlayCircleOutlined />}
                          onClick={() => handleOpenAppoint(record)}
                          className="bg-[#34c759] hover:bg-[#30b753] text-white text-xs font-semibold h-9 px-4 rounded-full border-none shadow-sm flex items-center gap-1.5 active:scale-95 transition-all"
                        >
                          Appoint Table
                        </Button>

                        <Tooltip title="Edit queue details">
                          <Button
                            icon={<EditOutlined className="text-xs" />}
                            onClick={() => handleOpenEdit(record)}
                            className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border border-black/[0.06] flex items-center justify-center p-0 transition-all cursor-pointer shadow-2xs"
                          />
                        </Tooltip>

                        <Tooltip title="Remove from queue">
                          <Button
                            icon={<DeleteOutlined className="text-xs text-[#86868b] hover:text-[#ff3b30]" />}
                            onClick={() => handleRemoveClick(record)}
                            className="h-9 w-9 rounded-full bg-[#f5f5f7] hover:bg-rose-50 text-[#86868b] hover:text-[#ff3b30] border border-black/[0.06] hover:border-rose-200 flex items-center justify-center p-0 transition-all cursor-pointer shadow-2xs"
                          />
                        </Tooltip>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal 1: Join Queue */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            <span className="w-7 h-7 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center text-xs">
              <UserAddOutlined />
            </span>
            <span>Add Customer to Waiting Queue</span>
          </div>
        }
        open={isJoinModalOpen}
        onCancel={() => setIsJoinModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={480}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={joinForm} layout="vertical" onFinish={handleJoinQueue} className="pt-3 space-y-3">
          <Form.Item
            name="name"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Customer Full Name *</span>}
            rules={[{ required: true, message: "Please enter customer name" }]}
          >
            <Input placeholder="e.g. Vikram Singhania" size="large" autoFocus className="rounded-xl bg-[#f5f5f7] border-black/[0.06]" />
          </Form.Item>

          <Form.Item
            name="mobile"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Mobile Phone (for Ready SMS/WhatsApp)</span>}
          >
            <Input
              placeholder="e.g. 9876543210"
              size="large"
              prefix={<span className="text-[#86868b] font-mono text-xs">+91</span>}
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06]"
            />
          </Form.Item>

          <Form.Item
            name="gameTypes"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Preferred Game / Table Categories</span>}
          >
            <Select
              mode="multiple"
              placeholder="Select preferred tables (or leave blank for any)"
              size="large"
              className="rounded-xl"
            >
              {gameOptions.map((g) => (
                <Option key={g} value={g}>
                  {g}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-5">
            <Button onClick={() => setIsJoinModalOpen(false)} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-full px-6 border-none shadow-sm h-10"
            >
              Place in Queue
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 2: Edit Queue Entry */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            <span className="w-7 h-7 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center text-xs">
              <EditOutlined />
            </span>
            <span>Edit Queue Entry</span>
          </div>
        }
        open={isEditModalOpen}
        onCancel={() => setIsEditModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={480}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={editForm} layout="vertical" onFinish={handleSaveEdit} className="pt-3 space-y-3">
          <Form.Item
            name="name"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Customer Name</span>}
            rules={[{ required: true }]}
          >
            <Input size="large" className="rounded-xl bg-[#f5f5f7] border-black/[0.06]" />
          </Form.Item>

          <Form.Item
            name="mobile"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Mobile Phone</span>}
          >
            <Input size="large" className="rounded-xl bg-[#f5f5f7] border-black/[0.06]" />
          </Form.Item>

          <Form.Item
            name="gameTypes"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Game Preferences</span>}
          >
            <Select mode="multiple" size="large" className="rounded-xl">
              {gameOptions.map((g) => (
                <Option key={g} value={g}>
                  {g}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-5">
            <Button onClick={() => setIsEditModalOpen(false)} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs rounded-full px-6 border-none shadow-sm h-10"
            >
              Update Queue
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 3: Appoint Table */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            <span className="w-7 h-7 rounded-full bg-[#34c759]/10 text-[#34c759] flex items-center justify-center text-xs">
              <RocketOutlined />
            </span>
            <span>Dispatch Table to {selectedQueueItem?.name}</span>
          </div>
        }
        open={isAppointModalOpen}
        onCancel={() => setIsAppointModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={500}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={appointForm} layout="vertical" onFinish={handleConfirmAppoint} className="pt-3 space-y-3">
          <div className="bg-[#f5f5f7] p-4 rounded-2xl border border-black/[0.04] mb-4 text-xs space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[#86868b]">Customer:</span>
              <span className="font-semibold text-[#1d1d1f]">{selectedQueueItem?.name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#86868b]">Mobile:</span>
              <span className="font-mono text-[#1d1d1f]">{selectedQueueItem?.mobile || "—"}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#86868b]">Preferences:</span>
              <span className="font-medium text-[#0071e3]">
                {(selectedQueueItem?.gameTypes || []).join(", ") || "Any Table"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[#86868b]">Pre-ordered Snacks:</span>
              <span className="font-semibold text-[#ff9500]">
                {(selectedQueueItem?.foodItems || []).length} items (transferred to table bill)
              </span>
            </div>
          </div>

          <Form.Item
            name="table"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Select Available Table / Slot *</span>}
            rules={[{ required: true, message: "Please select an available table" }]}
          >
            <Select
              placeholder="Choose available table / controller"
              size="large"
              className="rounded-xl"
            >
              {availableTablesList.map((tbl) => (
                <Option key={tbl} value={tbl}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                    <span>{tbl} ({detectGameType(tbl)})</span>
                  </span>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="startTime"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Session Start Time *</span>}
            rules={[{ required: true }]}
          >
            <TimePicker use12Hours format="h:mm a" className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
          </Form.Item>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-5">
            <Button onClick={() => setIsAppointModalOpen(false)} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              className="bg-[#34c759] hover:bg-[#30b753] text-white font-medium text-xs px-6 rounded-full border-none shadow-sm h-10"
            >
              Confirm & Start Session
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 4: Food Checkout on Queue Removal */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            <span className="w-7 h-7 rounded-full bg-[#ff9500]/10 text-[#ff9500] flex items-center justify-center text-xs">
              <CoffeeOutlined />
            </span>
            <span>Settle Snack Order Before Departure</span>
          </div>
        }
        open={isFoodCheckoutModalOpen}
        onCancel={() => setIsFoodCheckoutModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={480}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <div className="pt-2">
          <p className="text-xs text-[#86868b] mb-4 leading-relaxed font-normal">
            Customer <strong className="text-[#1d1d1f] font-semibold">{selectedQueueItem?.name}</strong> ordered snacks while waiting in lounge. Settle their payment to log it to the walk-in food ledger before removing them from queue:
          </p>

          <div className="bg-[#f5f5f7] p-4 rounded-2xl border border-black/[0.04] mb-4 text-xs">
            <div className="font-semibold text-[#1d1d1f] mb-1">Snack Items Consumed:</div>
            <div className="text-[#86868b] font-medium">
              {(selectedQueueItem?.foodItems || []).join(", ")}
            </div>
            <div className="mt-3 pt-2.5 border-t border-black/[0.06] flex justify-between items-center">
              <span className="font-medium text-[#1d1d1f]">Total Snack Bill:</span>
              <span className="text-lg font-semibold text-[#0071e3] font-mono">
                ₹
                {(selectedQueueItem?.foodItems || []).reduce(
                  (sum, item) => sum + getSnackPrice(item),
                  0
                )}
              </span>
            </div>
          </div>

          <Form form={checkoutForm} layout="vertical" onFinish={handleCompleteFoodCheckout} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Form.Item
                name="cashAmount"
                label={<span className="font-medium text-xs text-[#1d1d1f]">Cash Received (₹)</span>}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
              </Form.Item>

              <Form.Item
                name="onlineAmount"
                label={<span className="font-medium text-xs text-[#1d1d1f]">Online / UPI (₹)</span>}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
              </Form.Item>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-5">
              <Button onClick={() => setIsFoodCheckoutModalOpen(false)} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium text-xs px-6 rounded-full border-none shadow-sm h-10"
              >
                Complete Payment & Exit
              </Button>
            </div>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
