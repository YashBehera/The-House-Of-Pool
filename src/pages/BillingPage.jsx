import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Button,
  Table,
  Modal,
  Tag,
  Popconfirm,
  message,
  Typography,
  Input,
  Badge,
  Tooltip,
} from "antd";
import {
  UsergroupAddOutlined,
  DeleteOutlined,
  EditOutlined,
  StopOutlined,
  EyeOutlined,
  DollarOutlined,
  PrinterOutlined,
  SearchOutlined,
  DownloadOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  FireOutlined,
  TrophyOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  AimOutlined,
  PlayCircleOutlined,
  TableOutlined,
  ApartmentOutlined,
  SafetyCertificateOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  updateDoc,
} from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";
import moment from "moment";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import {
  LOCATIONS,
  OLD_HOUSE_CONFIG,
  NEW_HOUSE_CONFIG,
  getTableSize,
  getHourlyRate,
  detectGameType,
  TURF_RATE_PER_HOUR,
} from "../config/locations";

import GameCard from "../components/Billing/GameCard";
import StartSessionModal from "../components/Billing/StartSessionModal";
import EditSessionModal from "../components/Billing/EditSessionModal";
import FoodOrderDropdown from "../components/Billing/FoodOrderDropdown";
import FoodPaymentModal from "../components/Billing/FoodPaymentModal";
import ViewFoodModal from "../components/Billing/ViewFoodModal";
import TurfReservationModal from "../components/Billing/TurfReservationModal";
import AddCustomerModal from "../components/Billing/AddCustomerModal";
import ReceiptModal from "../components/Billing/ReceiptModal";

const { Title, Text } = Typography;

export default function BillingPage() {
  const { user, userRole, runWithAdminAuth } = useAuth();
  const {
    selectedLocation,
    selectedDate,
    setSelectedDate,
    activeTables,
    setActiveTables,
    inventoryPrices,
  } = useApp();

  // Modals state
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [selectedTableForStart, setSelectedTableForStart] = useState("");

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [sessionToEdit, setSessionToEdit] = useState(null);

  const [turfModalOpen, setTurfModalOpen] = useState(false);
  const [editingTurfReservation, setEditingTurfReservation] = useState(null);

  const [addCustomerModalOpen, setAddCustomerModalOpen] = useState(false);
  const [foodPaymentModalOpen, setFoodPaymentModalOpen] = useState(false);
  const [foodRowForPayment, setFoodRowForPayment] = useState(null);

  const [viewFoodModalOpen, setViewFoodModalOpen] = useState(false);
  const [viewFoodItemsList, setViewFoodItemsList] = useState([]);
  const [viewFoodTableName, setViewFoodTableName] = useState("");

  // Receipt Modal
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptRecord, setReceiptRecord] = useState(null);

  // Filters & Search
  const [gameCategoryFilter, setGameCategoryFilter] = useState("all");
  const [occupancyFilter, setOccupancyFilter] = useState("all"); // "all" | "occupied" | "available"
  const [ledgerSearchText, setLedgerSearchText] = useState("");
  const [ledgerTabFilter, setLedgerTabFilter] = useState("all"); // "all" | "active" | "closed" | "food"

  // Regular customers, Turf reservations, Stock
  const [regularCustomers, setRegularCustomers] = useState([]);
  const [turfReservations, setTurfReservations] = useState([]);
  const [inventoryStock, setInventoryStock] = useState({});
  const [monthlyTableCount, setMonthlyTableCount] = useState(0);

  // Debounce ref for item updates & active session guard to prevent snapshot echoes from dropping new sessions
  const pendingUpdates = useRef({});
  const recentlyStartedSessions = useRef(new Map());

  // 1. Listen to Regular Customers
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "regularCustomers"),
      (snapshot) => {
        const custs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setRegularCustomers(custs);
      },
      (err) => console.error("Error fetching regular customers:", err)
    );
    return () => unsub();
  }, []);

  // 2. Listen to Inventory Stock for the selected location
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

  // 3. Listen to Turf Reservations (Old House only)
  useEffect(() => {
    if (selectedLocation !== LOCATIONS.OLD_HOUSE) {
      setTurfReservations([]);
      return;
    }

    const q = query(
      collection(db, "turfReservations"),
      where("location", "==", LOCATIONS.OLD_HOUSE)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const resList = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setTurfReservations(resList);
      },
      (err) => console.error("Error fetching turf reservations:", err)
    );
    return () => unsub();
  }, [selectedLocation]);

  // 4. Fetch Monthly Table Count up to yesterday (excluding FOOD)
  useEffect(() => {
    const fetchMonthlyCount = async () => {
      try {
        if (moment(selectedDate).date() === 1) {
          setMonthlyTableCount(0);
          return;
        }

        const promises = [];
        let curr = moment(selectedDate).startOf("month");
        const yesterday = moment(selectedDate).subtract(1, "day");

        while (curr.isBefore(yesterday) || curr.isSame(yesterday, "day")) {
          const dateStr = curr.format("YYYY-MM-DD");
          promises.push(getDoc(doc(db, "tables", `${selectedLocation}_${dateStr}`)));
          curr.add(1, "day");
        }

        const snaps = await Promise.all(promises);
        let count = 0;
        snaps.forEach((snap) => {
          if (snap.exists() && snap.data()?.data) {
            const tableList = snap.data().data || [];
            count += tableList.filter((t) => t.name !== "FOOD").length;
          }
        });
        setMonthlyTableCount(count);
      } catch (err) {
        console.error("Error fetching monthly table count:", err);
      }
    };

    fetchMonthlyCount();
  }, [selectedDate, selectedLocation]);

// Robust ISO string converter to prevent Firestore from converting Dates to Timestamp objects
const toIsoString = (val) => {
  if (!val) return null;
  if (typeof val === "string") {
    const d = new Date(val);
    return !isNaN(d.getTime()) ? d.toISOString() : null;
  }
  if (val?.toDate && typeof val.toDate === "function") return val.toDate().toISOString();
  if (val?.seconds) return new Date(val.seconds * 1000).toISOString();
  if (val instanceof Date) return !isNaN(val.getTime()) ? val.toISOString() : null;
  const d = new Date(val);
  return !isNaN(d.getTime()) ? d.toISOString() : null;
};

// Robust display formatter for table cells to eliminate "Invalid date"
const formatDisplayTime = (val) => {
  if (!val) return "—";
  if (val?.toDate && typeof val.toDate === "function") {
    return moment(val.toDate()).format("hh:mm A");
  }
  if (val?.seconds) {
    return moment(val.seconds * 1000).format("hh:mm A");
  }
  if (val instanceof Date) {
    return moment(val).format("hh:mm A");
  }
  const m = moment(val);
  return m.isValid() ? m.format("hh:mm A") : "—";
};

  // 5. Listen to tables/{location}_{date} document with real-time sync & ensure persistent active FOOD row
  useEffect(() => {
    const docId = `${selectedLocation}_${selectedDate}`;
    const docRef = doc(db, "tables", docId);

    const unsub = onSnapshot(
      docRef,
      (docSnap) => {
        let tables = [];
        if (docSnap.exists() && docSnap.data().data) {
          tables = docSnap.data().data;
        }

        // Sanitize existing dates to standard ISO strings to fix any previous "Invalid date" issues
        tables = tables.map((t) => ({
          ...t,
          startTime: toIsoString(t.startTime),
          endTime: toIsoString(t.endTime),
        }));

        // Ensure strictly ONE persistent active walk-in FOOD row exists at the top
        // and consolidate any legacy closed FOOD rows into the top row in-memory
        let foodRow = tables.find((t) => t.name === "FOOD" && !t.isClosed);
        const legacyClosedFood = tables.filter((t) => t.name === "FOOD" && t.isClosed);
        const nonFoodTables = tables.filter((t) => t.name !== "FOOD");

        if (!foodRow) {
          foodRow = {
            id: uuidv4(),
            table: "Food",
            name: "FOOD",
            phone: "",
            startTime: null,
            endTime: null,
            duration: null,
            durationString: "—",
            orderedItems: [],
            pendingItems: [],
            cashAmount: 0,
            onlineAmount: 0,
            totalAmount: 0,
            gameType: "FOOD",
            isClosed: false,
            location: selectedLocation,
          };
        } else {
          foodRow = {
            ...foodRow,
            pendingItems: Array.isArray(foodRow.pendingItems) ? foodRow.pendingItems : [],
            orderedItems: Array.isArray(foodRow.orderedItems) ? foodRow.orderedItems : [],
          };
        }

        // Consolidate legacy closed food rows into top food row in-memory without firing extraneous snapshot writes
        if (legacyClosedFood.length > 0) {
          const mergedOrdered = [
            ...(foodRow.orderedItems || []),
            ...legacyClosedFood.flatMap((f) => f.orderedItems || []),
          ];
          const mergedCash = (Number(foodRow.cashAmount) || 0) + legacyClosedFood.reduce((s, f) => s + (Number(f.cashAmount) || 0), 0);
          const mergedOnline = (Number(foodRow.onlineAmount) || 0) + legacyClosedFood.reduce((s, f) => s + (Number(f.onlineAmount) || 0), 0);
          const mergedTotal = (Number(foodRow.totalAmount) || 0) + legacyClosedFood.reduce((s, f) => s + (Number(f.totalAmount) || 0), 0);

          foodRow = {
            ...foodRow,
            orderedItems: mergedOrdered,
            cashAmount: mergedCash,
            onlineAmount: mergedOnline,
            totalAmount: mergedTotal,
          };
        }

        let consolidated = [foodRow, ...nonFoodTables];

        // Re-inject any session that was recently started (within 15s) but not yet reflected in this snapshot
        const now = Date.now();
        recentlyStartedSessions.current.forEach((val, id) => {
          if (now - val.timestamp > 15000) {
            recentlyStartedSessions.current.delete(id);
          } else if (!consolidated.some((t) => t.id === id)) {
            consolidated.push(val.session);
          }
        });

        setActiveTables(consolidated);
      },
      (err) => console.error("Error syncing tables doc:", err)
    );

    return () => unsub();
  }, [selectedLocation, selectedDate]);

  // Save tables array to Firestore with guaranteed ISO date string format
  const saveTablesToDb = async (updatedTables) => {
    try {
      const sanitized = updatedTables.map((t) => ({
        ...t,
        startTime: toIsoString(t.startTime),
        endTime: toIsoString(t.endTime),
      }));

      const docId = `${selectedLocation}_${selectedDate}`;
      await setDoc(
        doc(db, "tables", docId),
        { data: sanitized, location: selectedLocation, date: selectedDate },
        { merge: true }
      );
    } catch (err) {
      console.error("Error saving tables:", err);
      message.error("Failed to save changes to Firestore");
    }
  };

  // Handle Walk-in Food & Snack Settlement
  const handleSettleFood = async (paymentValues) => {
    try {
      const { cashAmount, onlineAmount, totalAmount, discountType, discountValue, discountAmount } = paymentValues;
      const currentBatch =
        foodRowForPayment?.pendingItems && foodRowForPayment.pendingItems.length > 0
          ? foodRowForPayment.pendingItems
          : foodRowForPayment?.orderedItems || [];

      // Update the top FOOD row directly in-place without adding any new row:
      // 1. Accumulate cash, online, and total amounts
      // 2. Append the current batch to orderedItems (settled snacks)
      // 3. Reset pendingItems to [] (so next order starts fresh at 0)
      const updated = activeTables.map((t) => {
        if (t.name === "FOOD" && !t.isClosed) {
          const prevOrdered = Array.isArray(t.orderedItems) ? t.orderedItems : [];
          const prevCash = Number(t.cashAmount) || 0;
          const prevOnline = Number(t.onlineAmount) || 0;
          const prevTotal = Number(t.totalAmount) || 0;
          const prevDiscount = Number(t.discountAmount) || 0;

          return {
            ...t,
            orderedItems: [...prevOrdered, ...currentBatch],
            pendingItems: [], // Reset quantity for everything in + Snacks
            cashAmount: Math.round(prevCash + (Number(cashAmount) || 0)),
            onlineAmount: Math.round(prevOnline + (Number(onlineAmount) || 0)),
            totalAmount: Math.round(prevTotal + (Number(totalAmount) || 0)),
            discountAmount: Math.round(prevDiscount + (Number(discountAmount) || 0)),
            discountType: discountType || t.discountType,
            discountValue: discountValue || t.discountValue,
          };
        }
        return t;
      });

      setActiveTables(updated);
      await saveTablesToDb(updated);

      setFoodPaymentModalOpen(false);
      setFoodRowForPayment(null);
      message.success("Food & snacks settled successfully in top food row!");
    } catch (err) {
      console.error("Error settling food row:", err);
      message.error("Failed to settle food order");
    }
  };

  // Start a new table session with atomic read-and-append
  const handleStartSession = async ({ table, name, phone, startTimeString, startTimeObj }) => {
    try {
      const gameType = detectGameType(table);

      const newSession = {
        id: uuidv4(),
        table,
        name: (name || "").trim(),
        phone: (phone || "").trim(),
        startTime: startTimeObj.toISOString(),
        endTime: null,
        duration: 0,
        durationString: "—",
        orderedItems: [],
        cashAmount: 0,
        onlineAmount: 0,
        totalAmount: 0,
        gameType,
        isClosed: false,
        location: selectedLocation,
        paymentOption: "Paid",
      };

      // Guard new session against any immediate snapshot echoes
      recentlyStartedSessions.current.set(newSession.id, {
        session: newSession,
        timestamp: Date.now(),
      });

      // Optimistic update so UI responds instantly
      const updated = [...activeTables.filter((t) => t.id !== newSession.id), newSession];
      setActiveTables(updated);

      // Read fresh document from Firestore to guarantee we don't clobber concurrent changes
      const docId = `${selectedLocation}_${selectedDate}`;
      const docRef = doc(db, "tables", docId);
      const snap = await getDoc(docRef);
      let currentTables = [];
      if (snap.exists() && snap.data().data) {
        currentTables = snap.data().data;
      } else {
        currentTables = updated;
      }

      // Check if table was already started concurrently
      const existing = currentTables.find(
        (t) => t.table?.trim() === table.trim() && !t.isClosed && t.id !== newSession.id
      );
      if (existing) {
        message.warning(`Table ${table} is already occupied!`);
        recentlyStartedSessions.current.delete(newSession.id);
        setActiveTables(currentTables);
        return;
      }

      const merged = [
        ...currentTables.filter((t) => t.id !== newSession.id),
        newSession,
      ];

      await saveTablesToDb(merged);
      message.success(`Session started on ${table}!`);
    } catch (err) {
      console.error("Error starting session:", err);
      message.error("Failed to start session. Please try again.");
    }
  };

  // Stop / Open Edit Modal
  const handleStopSession = (record) => {
    const now = new Date();
    setSessionToEdit({
      ...record,
      endTime: record.endTime || now.toISOString(),
    });
    setEditModalOpen(true);
  };

  const handleEditRecord = (record) => {
    if (record.isClosed) {
      runWithAdminAuth(() => {
        setSessionToEdit(record);
        setEditModalOpen(true);
      }, "Edit Closed Session");
    } else {
      setSessionToEdit(record);
      setEditModalOpen(true);
    }
  };

  // Save session from Edit modal
  const handleSaveSession = async (updatedSession) => {
    recentlyStartedSessions.current.delete(updatedSession.id);
    const updated = activeTables.map((t) =>
      t.id === updatedSession.id ? updatedSession : t
    );
    setActiveTables(updated);
    await saveTablesToDb(updated);

    // If regular customer dues were updated
    if (updatedSession.paymentOption && updatedSession.paymentOption !== "Paid" && updatedSession.dues > 0) {
      const cust = regularCustomers.find((c) => c.name === updatedSession.paymentOption);
      if (cust) {
        try {
          const custRef = doc(db, "regularCustomers", cust.id);
          await updateDoc(custRef, {
            dues: (cust.dues || 0) + updatedSession.dues,
          });
          message.info(`Added ₹${updatedSession.dues} to ${cust.name}'s dues ledger`);
        } catch (err) {
          console.error("Error updating customer dues:", err);
        }
      }
    }

    message.success("Session saved successfully");
  };

  // Delete session
  const handleDeleteSession = (recordId) => {
    runWithAdminAuth(async () => {
      const updated = activeTables.filter((t) => t.id !== recordId);
      setActiveTables(updated);
      await saveTablesToDb(updated);
      message.success("Record deleted");
    }, "Delete Table Session");
  };

  // Add food item to table order with inventory deduction & debounce
  const handleAddFoodItem = async (recordId, itemName) => {
    const updated = activeTables.map((t) => {
      if (t.id !== recordId) return t;
      if (t.name === "FOOD" && !t.isClosed) {
        const newPending = [...(t.pendingItems || []), itemName];
        return { ...t, pendingItems: newPending };
      }
      const newItems = [...(t.orderedItems || []), itemName];
      return { ...t, orderedItems: newItems };
    });
    setActiveTables(updated);
    await saveTablesToDb(updated);

    // Debounced Firestore inventory update
    const key = `${recordId}-${itemName}`;
    clearTimeout(pendingUpdates.current[key]);
    pendingUpdates.current[key] = setTimeout(async () => {
      try {
        const docId =
          selectedLocation === LOCATIONS.OLD_HOUSE
            ? "oldHouseStock"
            : "newHouseStock";
        const invRef = doc(db, "inventory", docId);
        const invSnap = await getDoc(invRef);

        if (invSnap.exists() && invSnap.data().data) {
          const invData = invSnap.data().data;
          const curr = invData[itemName] || { available: 0, sold: 0 };
          const newAvail = Math.max(0, (curr.available || 0) - 1);
          const newSold = (curr.sold || 0) + 1;

          invData[itemName] = {
            ...curr,
            available: newAvail,
            sold: newSold,
          };

          await setDoc(invRef, { data: invData }, { merge: true });
        }
      } catch (err) {
        console.error("Error updating inventory:", err);
      }
    }, 500);
  };

  // Remove food item from table order with inventory restoration
  const handleRemoveFoodItem = async (recordId, itemName) => {
    const updated = activeTables.map((t) => {
      if (t.id !== recordId) return t;
      if (t.name === "FOOD" && !t.isClosed) {
        const items = [...(t.pendingItems || [])];
        const idx = items.lastIndexOf(itemName);
        if (idx !== -1) items.splice(idx, 1);
        return { ...t, pendingItems: items };
      }
      const items = [...(t.orderedItems || [])];
      const idx = items.lastIndexOf(itemName);
      if (idx !== -1) items.splice(idx, 1);
      return { ...t, orderedItems: items };
    });
    setActiveTables(updated);
    await saveTablesToDb(updated);

    const key = `${recordId}-${itemName}`;
    clearTimeout(pendingUpdates.current[key]);
    pendingUpdates.current[key] = setTimeout(async () => {
      try {
        const docId =
          selectedLocation === LOCATIONS.OLD_HOUSE
            ? "oldHouseStock"
            : "newHouseStock";
        const invRef = doc(db, "inventory", docId);
        const invSnap = await getDoc(invRef);

        if (invSnap.exists() && invSnap.data().data) {
          const invData = invSnap.data().data;
          const curr = invData[itemName] || { available: 0, sold: 0 };
          const newAvail = (curr.available || 0) + 1;
          const newSold = Math.max(0, (curr.sold || 0) - 1);

          invData[itemName] = {
            ...curr,
            available: newAvail,
            sold: newSold,
          };

          await setDoc(invRef, { data: invData }, { merge: true });
        }
      } catch (err) {
        console.error("Error restoring inventory:", err);
      }
    }, 500);
  };

  // Turf Reservation Operations
  const handleSaveTurfReservation = async (resValues) => {
    try {
      const resId = resValues.id || uuidv4();
      const resDocRef = doc(db, "turfReservations", resId);

      const reservationPayload = {
        id: resId,
        name: resValues.name,
        phone: resValues.phone,
        startTime: resValues.startTime.toISOString(),
        endTime: resValues.endTime.toISOString(),
        cashAdvance: resValues.cashAdvance || 0,
        onlineAdvance: resValues.onlineAdvance || 0,
        advancePayment: resValues.advancePayment || 0,
        location: LOCATIONS.OLD_HOUSE,
      };

      await setDoc(resDocRef, reservationPayload);

      // Create "Turf Advance" entry in day's tables collection if new
      if (!resValues.id) {
        const advanceEntry = {
          id: uuidv4(),
          table: "Turf Advance",
          name: resValues.name,
          phone: resValues.phone,
          startTime: resValues.startTime.toISOString(),
          endTime: resValues.endTime.toISOString(),
          cashAdvance: resValues.cashAdvance || 0,
          onlineAdvance: resValues.onlineAdvance || 0,
          gameType: "Turf Advance",
          isClosed: true,
          location: LOCATIONS.OLD_HOUSE,
          orderedItems: [],
          totalAmount: resValues.advancePayment || 0,
          cashAmount: resValues.cashAdvance || 0,
          onlineAmount: resValues.onlineAdvance || 0,
          duration: Math.round(
            (resValues.endTime - resValues.startTime) / 60000
          ),
          durationString: `${Math.floor(
            (resValues.endTime - resValues.startTime) / 3600000
          )} hr`,
          paymentOption: "Paid",
        };

        const updated = [...activeTables, advanceEntry];
        setActiveTables(updated);
        await saveTablesToDb(updated);
      }

      message.success("Turf reservation confirmed!");
    } catch (err) {
      console.error("Error saving turf reservation:", err);
      message.error("Failed to save turf reservation");
    }
  };

  const handleDeleteTurfReservation = async (reservationId) => {
    try {
      await deleteDoc(doc(db, "turfReservations", reservationId));
      message.success("Turf reservation removed");
    } catch (err) {
      console.error("Error deleting reservation:", err);
      message.error("Failed to delete reservation");
    }
  };

  const handleStartTurfFromReservation = async (reservation) => {
    const start = new Date(reservation.startTime);
    const end = new Date(reservation.endTime);
    const durationHours = Math.max(1, (end - start) / 3600000);
    const totalTurfCost = Math.round(durationHours * TURF_RATE_PER_HOUR);

    const activeTurf = {
      id: reservation.id,
      table: "Turf",
      name: reservation.name,
      phone: reservation.phone,
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      gameType: "Turf",
      cashAdvance: reservation.cashAdvance || 0,
      onlineAdvance: reservation.onlineAdvance || 0,
      isClosed: false,
      location: LOCATIONS.OLD_HOUSE,
      orderedItems: [],
      totalAmount: totalTurfCost,
      cashAmount: 0,
      onlineAmount: 0,
      duration: Math.round(durationHours * 60),
      durationString: `${Math.floor(durationHours)} hr ${Math.round(
        (durationHours % 1) * 60
      )} min`,
      paymentOption: "Paid",
    };

    const updated = activeTables.filter((t) => t.id !== reservation.id).concat(activeTurf);
    setActiveTables(updated);
    await saveTablesToDb(updated);
    await deleteDoc(doc(db, "turfReservations", reservation.id));
    message.success("Turf session started from reservation!");
  };

  const handleAddRegularCustomer = async (custValues) => {
    try {
      const custId = uuidv4();
      await setDoc(doc(db, "regularCustomers", custId), {
        id: custId,
        name: custValues.name,
        phone: custValues.phone,
        dues: custValues.dues || 0,
        createdAt: new Date().toISOString(),
      });
      message.success(`Regular customer ${custValues.name} added!`);
    } catch (err) {
      console.error("Error adding regular customer:", err);
      message.error("Failed to add regular customer");
    }
  };

  // Helper to open digital receipt modal
  const handleOpenReceipt = (record) => {
    setReceiptRecord(record);
    setReceiptModalOpen(true);
  };

  // Export ledger to CSV
  const handleExportCSV = () => {
    const headers = [
      "Table",
      "Customer",
      "Mobile",
      "Start Time",
      "End Time",
      "Duration",
      "Ordered Items",
      "Cash (Rs)",
      "Online (Rs)",
      "Total Amount (Rs)",
      "Status",
    ];

    const rows = activeTables.map((t) => [
      `"${t.table}"`,
      `"${t.name || ""}"`,
      `"${t.phone || ""}"`,
      `"${t.startTime ? moment(t.startTime).format("YYYY-MM-DD hh:mm A") : ""}"`,
      `"${t.endTime ? moment(t.endTime).format("YYYY-MM-DD hh:mm A") : ""}"`,
      `"${t.durationString || ""}"`,
      `"${(t.orderedItems || []).join(", ")}"`,
      t.cashAmount || 0,
      t.onlineAmount || 0,
      t.totalAmount || 0,
      t.isClosed ? "Closed" : "Active",
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `HOP_Ledger_${selectedLocation}_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success("Billing ledger exported to CSV");
  };

  const aggregateItems = (items) => {
    if (!items || items.length === 0) return "—";
    const counts = items.reduce((acc, it) => {
      acc[it] = (acc[it] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([item, qty]) => `${qty} ${item}`)
      .join(", ");
  };

  // Calculate strictly increasing serial number following the exact order of the tables
  const calculateSerialNo = (record) => {
    if (record.name === "FOOD" && !record.isClosed) return "—";
    const billableRows = activeTables.filter(
      (t) => !(t.name === "FOOD" && !t.isClosed)
    );
    const idx = billableRows.findIndex((t) => t.id === record.id);
    if (idx === -1) return "—";
    return monthlyTableCount + idx + 1;
  };

  // Helper to find active session for a table card (trim-safe to eliminate subtle name mismatches)
  const getActiveSession = (tableName) => {
    return activeTables.find(
      (t) => t.table?.trim() === tableName?.trim() && !t.isClosed
    );
  };

  // Filtered Ledger Rows
  const filteredLedger = useMemo(() => {
    return activeTables.filter((record) => {
      // Tab filter
      if (ledgerTabFilter === "active" && record.isClosed) return false;
      if (ledgerTabFilter === "closed" && !record.isClosed) return false;
      if (ledgerTabFilter === "food" && record.name !== "FOOD") return false;

      // Text search
      if (ledgerSearchText) {
        const q = ledgerSearchText.toLowerCase();
        const matchesTable = (record.table || "").toLowerCase().includes(q);
        const matchesName = (record.name || "").toLowerCase().includes(q);
        const matchesPhone = (record.phone || "").toLowerCase().includes(q);
        return matchesTable || matchesName || matchesPhone;
      }
      return true;
    });
  }, [activeTables, ledgerTabFilter, ledgerSearchText]);

  // Live Metrics calculations for Top Strip
  const metrics = useMemo(() => {
    const activeGames = activeTables.filter((t) => !t.isClosed && t.name !== "FOOD");
    const totalRevenueToday = activeTables.reduce((sum, t) => {
      return sum + (Number(t.cashAmount) || 0) + (Number(t.onlineAmount) || 0);
    }, 0);
    const totalSnacksSold = activeTables.reduce((sum, t) => {
      return sum + (t.orderedItems || []).length;
    }, 0);

    const totalAvailableSlots =
      selectedLocation === LOCATIONS.OLD_HOUSE ? 26 : 17;
    const occupancyRate = Math.round((activeGames.length / totalAvailableSlots) * 100);

    return {
      activeGamesCount: activeGames.length,
      totalAvailableSlots,
      occupancyRate,
      totalRevenueToday,
      totalSnacksSold,
    };
  }, [activeTables, selectedLocation]);

  // Table columns definition — Apple Minimalist
  const columns = [
    {
      title: "S.No.",
      key: "sno",
      align: "center",
      width: 65,
      render: (_, record) => (
        <span className="font-mono text-xs text-[#86868b] font-medium">
          {calculateSerialNo(record)}
        </span>
      ),
    },
    {
      title: "Slot / Table",
      dataIndex: "table",
      key: "table",
      render: (tbl, record) => (
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-[#1d1d1f] text-xs">{tbl}</span>
          {record.gameType === "Turf Advance" && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#af52de]/10 text-[#af52de] border border-[#af52de]/20">
              ADVANCE
            </span>
          )}

        </div>
      ),
    },
    {
      title: "Type / Size",
      key: "size",
      align: "center",
      render: (_, record) => {
        if (record.name === "FOOD") return <span className="text-[#86868b]">—</span>;
        const s = getTableSize(record.table, selectedLocation);
        return s ? (
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
              s === "Large"
                ? "bg-[#ff9500]/10 text-[#ff9500] border-[#ff9500]/20"
                : s === "Medium"
                ? "bg-[#0071e3]/10 text-[#0071e3] border-[#0071e3]/20"
                : "bg-[#34c759]/10 text-[#34c759] border-[#34c759]/20"
            }`}
          >
            {s}
          </span>
        ) : (
          <span className="text-[#86868b] text-xs font-medium">{record.gameType || "Play"}</span>
        );
      },
    },
    {
      title: "Customer Name",
      dataIndex: "name",
      key: "name",
      render: (name) => (
        <span className="font-semibold text-[#1d1d1f] text-xs">{name || "—"}</span>
      ),
    },
    {
      title: "Mobile",
      dataIndex: "phone",
      key: "phone",
      render: (ph) => (
        <span className="text-xs text-[#86868b] font-mono">{ph || "—"}</span>
      ),
    },
    {
      title: "Start Time",
      dataIndex: "startTime",
      key: "startTime",
      align: "center",
      render: (t) => (
        <span className="text-xs text-[#86868b] font-mono">
          {formatDisplayTime(t)}
        </span>
      ),
    },
    {
      title: "End Time",
      dataIndex: "endTime",
      key: "endTime",
      align: "center",
      render: (t, record) => (
        <span className="text-xs text-[#86868b] font-mono">
          {record.isClosed && t ? formatDisplayTime(t) : "—"}
        </span>
      ),
    },
    {
      title: "Duration",
      dataIndex: "durationString",
      key: "duration",
      align: "center",
      render: (dur, record) => {
        if (record.name === "FOOD") return <span className="text-[#86868b]">—</span>;
        if (!record.isClosed) {
          return (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#ff3b30] bg-[#ff3b30]/10 px-2.5 py-0.5 rounded-full border border-[#ff3b30]/20">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff3b30] animate-pulse"></span>
              Live
            </span>
          );
        }
        return <span className="text-xs font-medium text-[#1d1d1f]">{dur || "—"}</span>;
      },
    },
    {
      title: "Ordered Snacks",
      dataIndex: "orderedItems",
      key: "orderedItems",
      render: (items, record) => {
        const displayItems = record.orderedItems || [];
        if (!displayItems || displayItems.length === 0) {
          return <span className="text-[#86868b]">—</span>;
        }

        return (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[#86868b] truncate max-w-[130px]">
              {aggregateItems(displayItems)}
            </span>
            {displayItems && displayItems.length > 0 && (
              <Tooltip title="View Itemized Snacks">
                <Button
                  size="small"
                  type="text"
                  icon={<EyeOutlined className="text-[#0071e3]" />}
                  onClick={() => {
                    setViewFoodItemsList(displayItems);
                    setViewFoodTableName(record.table);
                    setViewFoodModalOpen(true);
                  }}
                  className="h-6 w-6 p-0 flex items-center justify-center rounded-full hover:bg-black/[0.04]"
                />
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: "Cash (₹)",
      dataIndex: "cashAmount",
      key: "cashAmount",
      align: "right",
      render: (val) => (
        <span className="text-xs font-semibold text-[#34c759] font-mono">
          ₹{Math.round(val || 0)}
        </span>
      ),
    },
    {
      title: "Online (₹)",
      dataIndex: "onlineAmount",
      key: "onlineAmount",
      align: "right",
      render: (val) => (
        <span className="text-xs font-semibold text-[#0071e3] font-mono">
          ₹{Math.round(val || 0)}
        </span>
      ),
    },
    {
      title: "Total Bill (₹)",
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right",
      render: (val, record) => {
        if (record.name === "FOOD") {
          const tot = Number(record.totalAmount) || (Number(record.cashAmount) || 0) + (Number(record.onlineAmount) || 0);
          return (
            <span className="text-xs font-semibold text-[#1d1d1f] font-mono">
              {tot > 0 ? `₹${Math.round(tot)}` : "—"}
            </span>
          );
        }
        const disc = Number(record.discountAmount) || 0;
        return (
          <div className="flex flex-col items-end">
            <span className="text-xs font-semibold text-[#1d1d1f] font-mono">
              {record.isClosed ? `₹${Math.round(val || 0)}` : "—"}
            </span>
            {record.isClosed && disc > 0 && (
              <span className="text-[10px] font-semibold text-[#ff3b30] bg-[#ff3b30]/10 px-1.5 py-0.5 rounded-full border border-[#ff3b30]/20 font-mono mt-0.5">
                -₹{disc} off
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      align: "center",
      width: 210,
      render: (_, record) => {
        // Walk-in FOOD row actions — everything handled directly in top food row
        if (record.name === "FOOD") {
          const pendingCount = (record.pendingItems || []).length;
          const hasSettled = (record.totalAmount || 0) > 0 || (record.orderedItems || []).length > 0;

          return (
            <div className="flex items-center justify-center gap-1.5">
              <FoodOrderDropdown
                recordId={record.id}
                orderedItems={record.pendingItems || []}
                inventoryStock={inventoryStock}
                inventoryPrices={inventoryPrices}
                onAddItem={handleAddFoodItem}
                onRemoveItem={handleRemoveFoodItem}
              >
                <Button
                  size="small"
                  type="default"
                  className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3 flex items-center gap-1"
                >
                  <span>+ Snacks</span>
                  {pendingCount > 0 && (
                    <span className="bg-[#0071e3] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                      {pendingCount}
                    </span>
                  )}
                </Button>
              </FoodOrderDropdown>

              <Button
                size="small"
                type="primary"
                icon={<DollarOutlined />}
                disabled={pendingCount === 0}
                onClick={() => {
                  setFoodRowForPayment(record);
                  setFoodPaymentModalOpen(true);
                }}
                className="bg-[#34c759] hover:bg-[#30b753] disabled:opacity-40 text-xs font-medium rounded-full border-none shadow-sm px-3.5"
              >
                Settle
              </Button>

              {hasSettled && (
                <Tooltip title="View / Print Food Receipt">
                  <Button
                    size="small"
                    type="default"
                    icon={<PrinterOutlined className="text-[#0071e3]" />}
                    onClick={() => handleOpenReceipt(record)}
                    className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-2.5"
                  />
                </Tooltip>
              )}
            </div>
          );
        }

        // Active game session
        if (!record.isClosed) {
          return (
            <div className="flex items-center justify-center gap-1.5">
              <Button
                size="small"
                type="primary"
                danger
                icon={<StopOutlined />}
                onClick={() => handleStopSession(record)}
                className="text-xs font-medium rounded-full bg-[#ff3b30] hover:bg-[#e0342a] border-none shadow-sm px-3.5"
              >
                Settle
              </Button>

              <FoodOrderDropdown
                recordId={record.id}
                orderedItems={record.orderedItems}
                inventoryStock={inventoryStock}
                inventoryPrices={inventoryPrices}
                onAddItem={handleAddFoodItem}
                onRemoveItem={handleRemoveFoodItem}
              >
                <Button size="small" type="default" className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3">
                  + Snack
                </Button>
              </FoodOrderDropdown>

              <Popconfirm
                title="Delete Session"
                description="Are you sure you want to delete this table session?"
                onConfirm={() => handleDeleteSession(record.id)}
                okText="Yes"
                cancelText="No"
              >
                <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
              </Popconfirm>
            </div>
          );
        }

        // Closed session
        return (
          <div className="flex items-center justify-center gap-1.5">
            <Tooltip title="View & Print Receipt">
              <Button
                size="small"
                icon={<PrinterOutlined />}
                onClick={() => handleOpenReceipt(record)}
                className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3"
              >
                Receipt
              </Button>
            </Tooltip>

            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEditRecord(record)}
              className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3"
            >
              Edit
            </Button>

            <Popconfirm
              title="Delete Record"
              description="Are you sure you want to delete this closed session?"
              onConfirm={() => handleDeleteSession(record.id)}
              okText="Yes"
              cancelText="No"
            >
              <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
            </Popconfirm>
          </div>
        );
      },
    },
  ];

  // Turf reservations table columns (Old House only) — Apple Minimalist
  const turfColumns = [
    { title: "Customer Name", dataIndex: "name", key: "name", render: (t) => <span className="font-semibold text-xs text-[#1d1d1f]">{t}</span> },
    { title: "Mobile", dataIndex: "phone", key: "phone", render: (p) => <span className="font-mono text-xs text-[#86868b]">{p}</span> },
    {
      title: "Slot Time",
      key: "time",
      render: (_, r) => (
        <span className="text-xs font-medium text-[#1d1d1f]">
          {moment(r.startTime).format("DD-MMM hh:mm A")} – {moment(r.endTime).format("hh:mm A")}
        </span>
      ),
    },
    {
      title: "Advance Paid (₹)",
      dataIndex: "advancePayment",
      key: "advancePayment",
      render: (v) => <span className="font-semibold text-[#34c759] font-mono">₹{v}</span>,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <div className="flex items-center gap-2">
          <Button
            size="small"
            type="primary"
            onClick={() => handleStartTurfFromReservation(record)}
            className="bg-[#34c759] hover:bg-[#30b753] text-xs font-medium rounded-full border-none px-3.5"
          >
            Start Turf Now
          </Button>
          <Button
            size="small"
            onClick={() => {
              setEditingTurfReservation(record);
              setTurfModalOpen(true);
            }}
            className="text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-3"
          >
            Edit
          </Button>
          <Popconfirm
            title="Remove Turf Reservation?"
            onConfirm={() => handleDeleteTurfReservation(record.id)}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-[1800px] mx-auto select-none space-y-6">
      {/* Past Date Warning Banner */}
      {selectedDate !== moment().format("YYYY-MM-DD") && (
        <div className="bg-[#ff9500]/10 border border-[#ff9500]/25 rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#1d1d1f]">
          <div className="flex items-center gap-2">
            <CalendarOutlined className="text-[#ff9500] text-sm shrink-0" />
            <span>
              <strong>Viewing Past Date:</strong> You are checking billing ledger for <strong>{moment(selectedDate).format("DD MMMM YYYY")}</strong>. New sessions or settlements will be recorded for this date.
            </span>
          </div>
          <Button
            size="small"
            type="primary"
            onClick={() => setSelectedDate(moment().format("YYYY-MM-DD"))}
            className="rounded-full bg-[#ff9500] hover:bg-[#e08300] text-white text-xs font-medium border-none shadow-xs px-3.5 shrink-0"
          >
            Jump to Today
          </Button>
        </div>
      )}

      {/* 1. Apple Minimalist Venue Top Banner & KPI Strip */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-[#f5f5f7] border border-black/[0.04] flex items-center justify-center shadow-sm">
            <TrophyOutlined className="text-[#0071e3] text-lg" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
                {selectedLocation}
              </h1>
              <span className="text-[10px] font-medium tracking-tight px-2.5 py-0.5 rounded-full bg-[#34c759]/10 text-[#248a3d] border border-[#34c759]/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34c759] animate-pulse"></span>
                Floor Active
              </span>
            </div>
            <p className="text-xs text-[#86868b] font-normal mt-0.5">
              Live table allocation, running timers, and fast snack ordering.
            </p>
          </div>
        </div>

        {/* Live KPI Cards — Apple Clean Pills */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Occupancy KPI */}
          <div className="bg-[#f5f5f7] border border-black/[0.04] px-4 py-2 rounded-2xl flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
              <AimOutlined className="text-[#0071e3] text-sm" />
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider">
                Occupancy
              </div>
              <div className="text-xs font-semibold text-[#1d1d1f]">
                {metrics.activeGamesCount} / {metrics.totalAvailableSlots} ({metrics.occupancyRate}%)
              </div>
            </div>
          </div>

          {/* Regular Customer Trigger */}
          <Button
            type="primary"
            icon={<UsergroupAddOutlined />}
            onClick={() => setAddCustomerModalOpen(true)}
            size="large"
            className="bg-[#0071e3] hover:bg-[#0077ed] text-xs font-medium border-none rounded-full h-10 px-5 shadow-sm"
          >
            Regular Customer
          </Button>
        </div>
      </div>

      {/* 2. Visual Game Floor Section: OLD HOUSE OF POOL */}
      {selectedLocation === LOCATIONS.OLD_HOUSE && (
        <div className="space-y-6">
          {/* Snooker Tables Section — Exactly 7 tables in each row irrespective of screen size */}
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <TrophyOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  Snooker Tables (15 Tables)
                </h2>
              </div>
              <span className="text-xs text-[#86868b] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Large: ₹300/h • Medium: ₹240/h • Small: ₹180/h
              </span>
            </div>

            {/* Row 1: Tables 1 – 7 (Strictly 7 tables in 1 row) */}
            <div>
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 1 (Tables 1 – 7)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {OLD_HOUSE_CONFIG.row1.map((tbl) => (
                    <GameCard
                      key={tbl}
                      tableName={tbl}
                      gameType="Snooker Table"
                      size={getTableSize(tbl, selectedLocation)}
                      rate={getHourlyRate(tbl, selectedLocation)}
                      activeSession={getActiveSession(tbl)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2: Tables 8 – 14 (Strictly 7 tables in 1 row) */}
            <div className="pt-2">
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 2 (Tables 8 – 14)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {OLD_HOUSE_CONFIG.row2.slice(0, 7).map((tbl) => (
                    <GameCard
                      key={tbl}
                      tableName={tbl}
                      gameType="Snooker Table"
                      size={getTableSize(tbl, selectedLocation)}
                      rate={getHourlyRate(tbl, selectedLocation)}
                      activeSession={getActiveSession(tbl)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Row 3: Table 15 (Aligned to 7-column grid) */}
            <div className="pt-2">
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 3 (Table 15)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {OLD_HOUSE_CONFIG.row2.slice(7, 8).map((tbl) => (
                    <GameCard
                      key={tbl}
                      tableName={tbl}
                      gameType="Snooker Table"
                      size={getTableSize(tbl, selectedLocation)}
                      rate={getHourlyRate(tbl, selectedLocation)}
                      activeSession={getActiveSession(tbl)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* PlayStation 5 Gaming Station (8 Controllers) - Commented out for Old House of Pool while preserving core logic */}

          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <PlayCircleOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  PlayStation 5 Gaming Station (8 Controllers)
                </h2>
              </div>
              <span className="text-xs font-mono text-[#0071e3] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Rate: ₹2.5 / min (₹150 / hr)
              </span>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 1 (Controllers 1 – 7)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {OLD_HOUSE_CONFIG.ps.slice(0, 7).map((controller) => (
                    <GameCard
                      key={controller}
                      tableName={controller}
                      gameType="Play Station"
                      rate="2.5"
                      activeSession={getActiveSession(controller)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 2 (Controller 8)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {OLD_HOUSE_CONFIG.ps.slice(7, 8).map((controller) => (
                    <GameCard
                      key={controller}
                      tableName={controller}
                      gameType="Play Station"
                      rate="2.5"
                      activeSession={getActiveSession(controller)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Table Tennis Arena (Old House) */}
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06]">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <TableOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  Table Tennis (2 Tables)
                </h2>
              </div>
              <span className="text-xs font-mono text-[#86868b] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Rate: ₹200 / hr
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[420px]">
              {OLD_HOUSE_CONFIG.tt.map((ttTable) => (
                <GameCard
                  key={ttTable}
                  tableName={ttTable}
                  gameType="Table Tennis"
                  rate="200"
                  activeSession={getActiveSession(ttTable)}
                  inventoryPrices={inventoryPrices}
                  onStart={(table) => {
                    setSelectedTableForStart(table);
                    setStartModalOpen(true);
                  }}
                  onEdit={handleStopSession}
                />
              ))}
            </div>
          </div>

          {/* Turf Arena - Commented out for Old House of Pool while preserving core logic */}
          {/*
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-black/[0.05] pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                    <SafetyCertificateOutlined className="text-[#34c759] text-xs" />
                  </span>
                  <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                    Turf Field Arena
                  </h2>
                </div>
                <span className="text-xs font-mono text-[#34c759] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                  Rate: ₹1200 / hr
                </span>
              </div>
              <div className="max-w-[210px]">
                <GameCard
                  tableName="Turf"
                  gameType="Turf"
                  rate="1200"
                  activeSession={getActiveSession("Turf")}
                  inventoryPrices={inventoryPrices}
                  onStart={() => {
                    setEditingTurfReservation(null);
                    setTurfModalOpen(true);
                  }}
                  onEdit={handleStopSession}
                />
              </div>
            </div>

            {turfReservations.length > 0 && (
              <div className="mt-5 pt-4 border-t border-black/[0.05]">
                <div className="text-xs font-semibold text-[#1d1d1f] mb-2.5 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#34c759]"></span>
                  <span>Advance Bookings ({turfReservations.length})</span>
                </div>
                <Table
                  columns={turfColumns}
                  dataSource={turfReservations}
                  rowKey="id"
                  pagination={false}
                  size="small"
                />
              </div>
            )}
          </div>
          */}
        </div>
      )}

      {/* 2. Visual Game Floor Section: NEW HOUSE OF POOL */}
      {selectedLocation === LOCATIONS.NEW_HOUSE && (
        <div className="space-y-6">
          {/* 1st Floor — 5 Snooker Tables in 7-column grid */}
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <ApartmentOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  1st Floor — Snooker Tables (5 Tables)
                </h2>
              </div>
              <span className="text-xs text-[#86868b] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Rate: ₹180 / hr
              </span>
            </div>
            <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
              <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                {NEW_HOUSE_CONFIG.floor1.map((tbl) => (
                  <GameCard
                    key={tbl}
                    tableName={tbl}
                    gameType="Snooker Table"
                    size={getTableSize(tbl, selectedLocation)}
                    rate={getHourlyRate(tbl, selectedLocation)}
                    activeSession={getActiveSession(tbl)}
                    inventoryPrices={inventoryPrices}
                    onStart={(table) => {
                      setSelectedTableForStart(table);
                      setStartModalOpen(true);
                    }}
                    onEdit={handleStopSession}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 2nd Floor — 4 Snooker Tables in 7-column grid */}
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <ApartmentOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  2nd Floor — Snooker Tables (4 Tables)
                </h2>
              </div>
              <span className="text-xs text-[#86868b] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Rate: ₹180 – ₹240 / hr
              </span>
            </div>
            <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
              <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                {NEW_HOUSE_CONFIG.floor2.map((tbl) => (
                  <GameCard
                    key={tbl}
                    tableName={tbl}
                    gameType="Snooker Table"
                    size={getTableSize(tbl, selectedLocation)}
                    rate={getHourlyRate(tbl, selectedLocation)}
                    activeSession={getActiveSession(tbl)}
                    inventoryPrices={inventoryPrices}
                    onStart={(table) => {
                      setSelectedTableForStart(table);
                      setStartModalOpen(true);
                    }}
                    onEdit={handleStopSession}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* PlayStation 5 Gaming Station — Strictly 7 PS5 in 1 row */}
          <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#f5f5f7] flex items-center justify-center">
                  <PlayCircleOutlined className="text-[#0071e3] text-xs" />
                </span>
                <h2 className="text-base font-semibold text-[#1d1d1f] tracking-tight">
                  PlayStation 5 Gaming Station (8 Controllers)
                </h2>
              </div>
              <span className="text-xs font-mono text-[#0071e3] bg-[#f5f5f7] px-3 py-1 rounded-full font-medium">
                Rate: ₹2.5 / min
              </span>
            </div>

            {/* Row 1: Controllers 1 – 7 (Strictly 7 in 1 row) */}
            <div>
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 1 (Controllers 1 – 7)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {NEW_HOUSE_CONFIG.ps.slice(0, 7).map((controller) => (
                    <GameCard
                      key={controller}
                      tableName={controller}
                      gameType="Play Station"
                      rate="2.5"
                      activeSession={getActiveSession(controller)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2: Controller 8 */}
            <div className="pt-2">
              <div className="text-[11px] font-semibold text-[#86868b] tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <span>Row 2 (Controller 8)</span>
              </div>
              <div className="overflow-x-auto pb-2 no-scrollbar -mx-1 px-1">
                <div className="grid grid-cols-7 gap-2.5 sm:gap-3 min-w-[1020px]">
                  {NEW_HOUSE_CONFIG.ps.slice(7, 8).map((controller) => (
                    <GameCard
                      key={controller}
                      tableName={controller}
                      gameType="Play Station"
                      rate="2.5"
                      activeSession={getActiveSession(controller)}
                      inventoryPrices={inventoryPrices}
                      onStart={(table) => {
                        setSelectedTableForStart(table);
                        setStartModalOpen(true);
                      }}
                      onEdit={handleStopSession}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Comprehensive Billing Ledger Table — Apple Minimalist */}
      <div className="bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06]">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-black/[0.05] pb-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                Billing Registry & Tab Ledger
              </h2>
              <span className="bg-[#f5f5f7] text-[#86868b] font-mono text-xs font-medium px-2.5 py-0.5 rounded-full">
                {moment(selectedDate).format("DD MMMM YYYY")}
              </span>
            </div>
            <p className="text-xs text-[#86868b] mt-0.5">
              Live sessions, food and beverage add-ons, invoice generation, and tab settlements.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* Search Box */}
            <Input
              placeholder="Search customer, table, mobile..."
              prefix={<SearchOutlined className="text-[#86868b]" />}
              value={ledgerSearchText}
              onChange={(e) => setLedgerSearchText(e.target.value)}
              allowClear
              className="w-full sm:w-60 rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs h-9"
            />

            {/* Apple Segmented Filter Pills */}
            <div className="flex items-center bg-[#f5f5f7] p-1 rounded-full border border-black/[0.04]">
              {[
                { key: "all", label: `All (${activeTables.length})` },
                { key: "active", label: "Live" },
                { key: "closed", label: "Settled" },
                { key: "food", label: "Snacks" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setLedgerTabFilter(tab.key)}
                  className={`px-3 py-1 text-xs rounded-full transition-all cursor-pointer ${
                    ledgerTabFilter === tab.key
                      ? "bg-white text-[#1d1d1f] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                      : "text-[#86868b] hover:text-[#1d1d1f] font-medium"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Export CSV */}
            <Tooltip title="Export Ledger to CSV">
              <Button
                icon={<DownloadOutlined />}
                onClick={handleExportCSV}
                className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium h-9 px-3.5"
              >
                Export CSV
              </Button>
            </Tooltip>
          </div>
        </div>

        <Table
          columns={columns}
          dataSource={filteredLedger}
          rowKey="id"
          pagination={{ pageSize: 25, showSizeChanger: true }}
          size="middle"
          scroll={{ x: 1300 }}
          className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
        />
      </div>

      {/* Modals */}
      <StartSessionModal
        isOpen={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        tableName={selectedTableForStart}
        rate={getHourlyRate(selectedTableForStart, selectedLocation)}
        size={getTableSize(selectedTableForStart, selectedLocation)}
        regularCustomers={regularCustomers}
        onStartSession={handleStartSession}
      />

      <EditSessionModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        sessionData={sessionToEdit}
        selectedLocation={selectedLocation}
        regularCustomers={regularCustomers}
        inventoryPrices={inventoryPrices}
        inventoryStock={inventoryStock}
        onSaveSession={handleSaveSession}
        onAddFoodItem={handleAddFoodItem}
        onRemoveFoodItem={handleRemoveFoodItem}
      />

      <TurfReservationModal
        isOpen={turfModalOpen}
        onClose={() => setTurfModalOpen(false)}
        editingReservation={editingTurfReservation}
        onSaveReservation={handleSaveTurfReservation}
      />

      <AddCustomerModal
        isOpen={addCustomerModalOpen}
        onClose={() => setAddCustomerModalOpen(false)}
        onAddCustomer={handleAddRegularCustomer}
      />

      <FoodPaymentModal
        isOpen={foodPaymentModalOpen}
        onClose={() => setFoodPaymentModalOpen(false)}
        foodRow={foodRowForPayment}
        inventoryPrices={inventoryPrices}
        onSavePayment={handleSettleFood}
      />

      <ViewFoodModal
        isOpen={viewFoodModalOpen}
        onClose={() => setViewFoodModalOpen(false)}
        orderedItems={viewFoodItemsList}
        inventoryPrices={inventoryPrices}
        tableName={viewFoodTableName}
      />

      {/* Customer Receipt / Invoice Modal */}
      <ReceiptModal
        isOpen={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        record={receiptRecord}
        inventoryPrices={inventoryPrices}
        selectedLocation={selectedLocation}
      />
    </div>
  );
}
