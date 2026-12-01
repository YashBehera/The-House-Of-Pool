import React, { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Button,
  Select,
  TimePicker,
  message,
} from "antd";
import {
  UserOutlined,
  PhoneOutlined,
  DollarOutlined,
  ClockCircleOutlined,
  ShoppingCartOutlined,
  PlusOutlined,
  MinusOutlined,
  CheckCircleOutlined,
  MobileOutlined,
  SwapOutlined,
  TrophyOutlined,
  PercentageOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  LOCATIONS,
  OLD_HOUSE_POOL_RATES,
  NEW_HOUSE_POOL_RATES,
  TURF_RATE_PER_HOUR,
  TT_RATE_PER_HOUR,
  POOL_RATE_PER_MIN,
} from "../../config/locations";

// Robust parser for date/time values from strings, Timestamps, or Dates
export const parseToDayjs = (val) => {
  if (!val) return dayjs();
  if (dayjs.isDayjs(val)) return val.isValid() ? val : dayjs();
  if (val?.toDate && typeof val.toDate === "function") return dayjs(val.toDate());
  if (val?.seconds) return dayjs(val.seconds * 1000);
  if (val instanceof Date) return dayjs(val);
  const parsed = dayjs(val);
  return parsed.isValid() ? parsed : dayjs();
};

const { Option } = Select;

export default function EditSessionModal({
  isOpen,
  onClose,
  sessionData,
  selectedLocation,
  regularCustomers = [],
  inventoryPrices = {},
  inventoryStock = {},
  onSaveSession,
  onAddFoodItem,
  onRemoveFoodItem,
}) {
  const [form] = Form.useForm();
  const [paymentOption, setPaymentOption] = useState("Paid");
  const [currentStartTime, setCurrentStartTime] = useState(null);
  const [currentEndTime, setCurrentEndTime] = useState(null);
  const [orderedItems, setOrderedItems] = useState([]);
  const [quickPreset, setQuickPreset] = useState("cash");

  // Discount options: amount (₹) or percentage (%)
  const [discountType, setDiscountType] = useState("amount"); // "amount" | "percentage"
  const [discountValue, setDiscountValue] = useState(0);

  const [calculatedSummary, setCalculatedSummary] = useState({
    durationMinutes: 0,
    durationString: "0 min",
    gameCost: 0,
    foodCost: 0,
    advancePaid: 0,
    subtotal: 0,
    discountType: "amount",
    discountValue: 0,
    discountAmount: 0,
    totalAmount: 0,
  });

  // Calculate session financials with robust duration, midnight crossover, and discount support
  const computeFinancials = (start, end, items, session, dType = discountType, dVal = discountValue) => {
    if (!start || !end) return calculatedSummary;

    const startObj = dayjs(start).second(0).millisecond(0);
    let endObj = dayjs(end).second(0).millisecond(0);
    if (!startObj.isValid() || !endObj.isValid()) return calculatedSummary;

    let durationMinutes = endObj.diff(startObj, "minute");
    // Handle midnight crossover if end time is on the same day but earlier hour than start
    if (durationMinutes < 0) {
      const nextDayEnd = endObj.add(1, "day");
      const crossDiff = nextDayEnd.diff(startObj, "minute");
      if (crossDiff > 0 && crossDiff < 1440) {
        durationMinutes = crossDiff;
      } else {
        durationMinutes = 0;
      }
    }
    durationMinutes = Math.max(0, durationMinutes);

    const hours = Math.floor(durationMinutes / 60);
    const minutes = durationMinutes % 60;
    const durationString =
      hours > 0
        ? `${hours}h ${minutes > 0 ? `${minutes}m` : ""}`
        : `${minutes}m`;

    // Food Cost
    const foodCost = (items || []).reduce((sum, item) => {
      return sum + (Number(inventoryPrices[item]) || 0);
    }, 0);

    // Game Cost
    let gameCost = 0;
    const gType = session?.gameType;
    const tbl = session?.table || "";

    if (gType === "Turf Advance") {
      const advance = Number(session?.cashAdvance || 0) + Number(session?.onlineAdvance || 0);
      const subtotal = advance;
      let discountAmount = 0;
      if (dVal > 0) {
        discountAmount = dType === "percentage"
          ? Math.round((subtotal * Math.min(100, Math.max(0, dVal))) / 100)
          : Math.round(Math.min(subtotal, Math.max(0, dVal)));
      }
      return {
        durationMinutes,
        durationString,
        gameCost: 0,
        foodCost: 0,
        advancePaid: advance,
        subtotal,
        discountType: dType,
        discountValue: Number(dVal) || 0,
        discountAmount: Number(discountAmount) || 0,
        totalAmount: Math.max(0, subtotal - Number(discountAmount)),
      };
    }

    if (gType === "Turf") {
      gameCost = Math.round((durationMinutes / 60) * TURF_RATE_PER_HOUR);
    } else if (gType === "Play Station" || tbl.toLowerCase().includes("controller")) {
      gameCost = Math.round(durationMinutes * POOL_RATE_PER_MIN);
    } else if (gType === "Table Tennis") {
      gameCost = Math.round((durationMinutes / 60) * TT_RATE_PER_HOUR);
    } else {
      // Snooker Table
      const rates =
        selectedLocation === LOCATIONS.OLD_HOUSE
          ? OLD_HOUSE_POOL_RATES
          : NEW_HOUSE_POOL_RATES;
      const hourlyRate = rates[tbl] || 180;
      gameCost = Math.round((durationMinutes / 60) * hourlyRate);
    }

    const advancePaid = Number(session?.cashAdvance || 0) + Number(session?.onlineAdvance || 0);
    const subtotal = Math.max(0, (Number(gameCost) || 0) + (Number(foodCost) || 0) - advancePaid);

    let discountAmount = 0;
    if (dVal > 0) {
      discountAmount = dType === "percentage"
        ? Math.round((subtotal * Math.min(100, Math.max(0, dVal))) / 100)
        : Math.round(Math.min(subtotal, Math.max(0, dVal)));
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);

    return {
      durationMinutes,
      durationString,
      gameCost: Number(gameCost) || 0,
      foodCost: Number(foodCost) || 0,
      advancePaid,
      subtotal: Number(subtotal) || 0,
      discountType: dType,
      discountValue: Number(dVal) || 0,
      discountAmount: Number(discountAmount) || 0,
      totalAmount: Number(totalAmount) || 0,
    };
  };

  // Keep Cash + Online strictly synced to totalAmount when preset or total changes
  const syncPaymentsToTotal = (newTotal, preset = quickPreset) => {
    if (paymentOption !== "Paid") return;

    if (preset === "cash") {
      form.setFieldsValue({ cashAmount: newTotal, onlineAmount: 0 });
    } else if (preset === "online") {
      form.setFieldsValue({ cashAmount: 0, onlineAmount: newTotal });
    } else {
      // Custom: ensure sum equals newTotal by auto-adjusting online
      const currentCash = Number(form.getFieldValue("cashAmount")) || 0;
      if (currentCash <= newTotal) {
        form.setFieldsValue({ onlineAmount: newTotal - currentCash });
      } else {
        form.setFieldsValue({ cashAmount: newTotal, onlineAmount: 0 });
      }
    }
  };

  useEffect(() => {
    if (isOpen && sessionData) {
      const initialStart = parseToDayjs(sessionData.startTime).second(0).millisecond(0);
      // If already closed, use existing endTime; otherwise use current time as default end time
      const initialEnd = (
        sessionData.isClosed && sessionData.endTime
          ? parseToDayjs(sessionData.endTime)
          : dayjs()
      ).second(0).millisecond(0);

      const items = sessionData.orderedItems || [];

      setCurrentStartTime(initialStart);
      setCurrentEndTime(initialEnd);
      setOrderedItems(items);
      const initialPaymentOption = sessionData.paymentOption || "Paid";
      setPaymentOption(initialPaymentOption);

      const initialDiscountType = sessionData.discountType || "amount";
      const initialDiscountValue = sessionData.discountValue || 0;
      setDiscountType(initialDiscountType);
      setDiscountValue(initialDiscountValue);

      const financials = computeFinancials(
        initialStart,
        initialEnd,
        items,
        sessionData,
        initialDiscountType,
        initialDiscountValue
      );
      setCalculatedSummary(financials);

      // Default cash/online amounts
      let initialCash = sessionData.cashAmount !== undefined
        ? Math.round(sessionData.cashAmount)
        : financials.totalAmount;
      let initialOnline = sessionData.onlineAmount !== undefined
        ? Math.round(sessionData.onlineAmount)
        : 0;

      // If Paid option, ensure cash + online equals totalAmount on open
      if (initialPaymentOption === "Paid" && initialCash + initialOnline !== financials.totalAmount) {
        if (initialOnline === 0) {
          initialCash = financials.totalAmount;
        } else {
          initialOnline = Math.max(0, financials.totalAmount - initialCash);
        }
      }

      const detectedPreset =
        initialCash > 0 && initialOnline === 0
          ? "cash"
          : initialOnline > 0 && initialCash === 0
          ? "online"
          : initialCash > 0 && initialOnline > 0
          ? "custom"
          : "cash";

      setQuickPreset(detectedPreset);

      form.setFieldsValue({
        name: sessionData.name || "",
        phone: sessionData.phone || "",
        startTime: initialStart,
        endTime: initialEnd,
        cashAmount: initialCash,
        onlineAmount: initialOnline,
        paymentOption: initialPaymentOption,
      });
    }
  }, [isOpen, sessionData]);

  // Recalculate on time changes with hour/minute merge (preserving date)
  const handleStartTimeChange = (timeVal) => {
    if (!timeVal) return;
    const updated = (currentStartTime || dayjs())
      .hour(timeVal.hour())
      .minute(timeVal.minute())
      .second(0);
    setCurrentStartTime(updated);
    const financials = computeFinancials(updated, currentEndTime, orderedItems, sessionData, discountType, discountValue);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
  };

  const handleEndTimeChange = (timeVal) => {
    if (!timeVal) return;
    let updated = (currentEndTime || dayjs())
      .hour(timeVal.hour())
      .minute(timeVal.minute())
      .second(0);

    // If session crossed midnight, adjust date forward
    if (currentStartTime && updated.isBefore(currentStartTime)) {
      const crossCandidate = currentStartTime
        .clone()
        .add(1, "day")
        .hour(timeVal.hour())
        .minute(timeVal.minute())
        .second(0);
      if (crossCandidate.diff(currentStartTime, "hour") < 24) {
        updated = crossCandidate;
      }
    }

    setCurrentEndTime(updated);
    const financials = computeFinancials(currentStartTime, updated, orderedItems, sessionData, discountType, discountValue);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
  };

  // Discount Handlers
  const handleDiscountTypeChange = (type) => {
    setDiscountType(type);
    let val = discountValue;
    if (type === "percentage" && val > 100) val = 100;
    setDiscountValue(val);
    const financials = computeFinancials(currentStartTime, currentEndTime, orderedItems, sessionData, type, val);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
  };

  const handleDiscountValueChange = (val) => {
    const num = val === null || val === undefined ? 0 : Math.max(0, Number(val));
    setDiscountValue(num);
    const financials = computeFinancials(currentStartTime, currentEndTime, orderedItems, sessionData, discountType, num);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
  };

  const handleClearDiscount = () => {
    setDiscountValue(0);
    const financials = computeFinancials(currentStartTime, currentEndTime, orderedItems, sessionData, discountType, 0);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
  };

  // Quick 1-tap End Time Presets
  const handleEndTimePreset = (minsAgo) => {
    const newEnd = minsAgo === 0 ? dayjs() : dayjs().subtract(minsAgo, "minute");
    form.setFieldsValue({ endTime: newEnd });
    handleEndTimeChange(newEnd);
  };

  // Quick payment presets
  const handleExactCash = () => {
    setQuickPreset("cash");
    form.setFieldsValue({
      cashAmount: calculatedSummary.totalAmount,
      onlineAmount: 0,
    });
  };

  const handleExactOnline = () => {
    setQuickPreset("online");
    form.setFieldsValue({
      cashAmount: 0,
      onlineAmount: calculatedSummary.totalAmount,
    });
  };

  const handleCustomPayment = () => {
    setQuickPreset("custom");
  };

  // Reciprocal auto-balancing: Cash entered + Online entered = Total Settlement Due
  const handleCashChange = (val) => {
    setQuickPreset("custom");
    const newCash = val === null || val === undefined ? 0 : Math.max(0, Number(val));
    const total = calculatedSummary.totalAmount;
    if (paymentOption === "Paid") {
      const balancedOnline = Math.max(0, total - newCash);
      form.setFieldsValue({ onlineAmount: balancedOnline });
    }
  };

  const handleOnlineChange = (val) => {
    setQuickPreset("custom");
    const newOnline = val === null || val === undefined ? 0 : Math.max(0, Number(val));
    const total = calculatedSummary.totalAmount;
    if (paymentOption === "Paid") {
      const balancedCash = Math.max(0, total - newOnline);
      form.setFieldsValue({ cashAmount: balancedCash });
    }
  };

  const handleAutoBalance = () => {
    const total = calculatedSummary.totalAmount;
    const currentCash = Number(form.getFieldValue("cashAmount")) || 0;
    if (currentCash <= total) {
      form.setFieldsValue({ onlineAmount: total - currentCash });
    } else {
      form.setFieldsValue({ cashAmount: total, onlineAmount: 0 });
    }
  };

  const handlePaymentOptionChange = (val) => {
    setPaymentOption(val);
    if (val === "Paid") {
      syncPaymentsToTotal(calculatedSummary.totalAmount);
    }
  };

  // Inline food addition/removal inside checkout
  const handleItemAdd = (item) => {
    const updated = [...orderedItems, item];
    setOrderedItems(updated);
    const financials = computeFinancials(currentStartTime, currentEndTime, updated, sessionData, discountType, discountValue);
    setCalculatedSummary(financials);
    syncPaymentsToTotal(financials.totalAmount);
    if (onAddFoodItem && sessionData?.id) {
      onAddFoodItem(sessionData.id, item);
    }
  };

  const handleItemRemove = (item) => {
    const idx = orderedItems.lastIndexOf(item);
    if (idx !== -1) {
      const updated = [...orderedItems];
      updated.splice(idx, 1);
      setOrderedItems(updated);
      const financials = computeFinancials(currentStartTime, currentEndTime, updated, sessionData, discountType, discountValue);
      setCalculatedSummary(financials);
      syncPaymentsToTotal(financials.totalAmount);
      if (onRemoveFoodItem && sessionData?.id) {
        onRemoveFoodItem(sessionData.id, item);
      }
    }
  };

  const handleFinish = (values) => {
    let cash = parseFloat(values.cashAmount) || 0;
    let online = parseFloat(values.onlineAmount) || 0;
    const { durationMinutes, durationString, totalAmount, subtotal, discountAmount } = calculatedSummary;

    // Strict guarantee: Cash entered + Online entered equals Total Settlement Due when Paid
    if (paymentOption === "Paid") {
      const sum = Math.round(cash) + Math.round(online);
      if (sum !== Math.round(totalAmount)) {
        if (online === 0) {
          cash = totalAmount;
        } else {
          online = Math.max(0, totalAmount - cash);
        }
      }
    }

    // Calculate dues if regular customer is selected
    let dues = 0;
    if (paymentOption !== "Paid") {
      const remaining = totalAmount - (cash + online);
      if (remaining > 0) {
        dues = remaining;
      }
    }

    const startIso = currentStartTime && currentStartTime.isValid()
      ? currentStartTime.toISOString()
      : (sessionData.startTime ? parseToDayjs(sessionData.startTime).toISOString() : new Date().toISOString());

    const endIso = currentEndTime && currentEndTime.isValid()
      ? currentEndTime.toISOString()
      : new Date().toISOString();

    onSaveSession({
      ...sessionData,
      name: (values.name || "").trim(),
      phone: values.phone ? values.phone.trim() : "",
      startTime: startIso,
      endTime: endIso,
      duration: durationMinutes,
      durationString,
      orderedItems,
      subtotal: subtotal || totalAmount,
      discountType: discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount: Number(discountAmount) || 0,
      totalAmount,
      cashAmount: Math.round(cash),
      onlineAmount: Math.round(online),
      paymentOption,
      dues,
      isClosed: true,
    });

    onClose();
  };

  // Group ordered items
  const groupedItems = orderedItems.reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});

  const cashValue = Form.useWatch("cashAmount", form) || 0;
  const onlineValue = Form.useWatch("onlineAmount", form) || 0;
  const currentTotal = calculatedSummary.totalAmount;
  const totalPaidNow = Number(cashValue) + Number(onlineValue);
  const balanceRemaining = Math.max(0, currentTotal - totalPaidNow);
  const isBalanced = Math.round(totalPaidNow) === Math.round(currentTotal);

  return (
    <Modal
      title={
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-[#0071e3]/10 flex items-center justify-center text-xs">
              <TrophyOutlined className="text-[#0071e3]" />
            </span>
            <span className="font-semibold text-base text-[#1d1d1f] tracking-tight">
              {sessionData?.isClosed ? "Edit Session" : "Checkout & Settle"} — {sessionData?.table}
            </span>
          </div>
          <span className="text-xs text-[#86868b] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1">
            <ClockCircleOutlined className="text-[#86868b]" /> {calculatedSummary.durationString}
          </span>
        </div>
      }
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      width={480}
      style={{ top: 24 }}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        className="pt-3 space-y-3"
      >
        {/* Apple Clean Total Due Card */}
        <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider">
              Total Settlement Due
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-bold text-[#1d1d1f] tracking-tight font-mono">
                ₹{calculatedSummary.totalAmount}
              </span>
              {calculatedSummary.discountAmount > 0 && (
                <span className="text-xs line-through text-[#86868b] font-mono">
                  ₹{calculatedSummary.subtotal}
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#86868b] mt-0.5">
              Game: ₹{calculatedSummary.gameCost} • Snacks: ₹{calculatedSummary.foodCost}
              {calculatedSummary.advancePaid > 0 ? ` • Adv: -₹${calculatedSummary.advancePaid}` : ""}
              {calculatedSummary.discountAmount > 0 ? ` • Disc: -₹${calculatedSummary.discountAmount}` : ""}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white text-[#1d1d1f] border border-black/[0.06] shadow-xs">
              {calculatedSummary.durationString} play
            </span>
          </div>
        </div>

        {/* Customer Information (Editable) */}
        <div className="grid grid-cols-2 gap-2.5">
          <Form.Item
            name="name"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Customer Name</span>}
            rules={[{ required: true, message: "Required" }]}
            className="mb-0"
          >
            <Input
              prefix={<UserOutlined className="text-[#86868b]" />}
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
            />
          </Form.Item>

          <Form.Item
            name="phone"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Mobile Phone</span>}
            className="mb-0"
          >
            <Input
              prefix={<PhoneOutlined className="text-[#86868b]" />}
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
            />
          </Form.Item>
        </div>

        {/* Start & End Times — Using compact TimePicker (No screen overshooting!) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Start Time */}
          <div>
            <div className="font-medium text-xs text-[#1d1d1f] mb-1 flex items-center justify-between">
              <span>Start Time</span>
              {currentStartTime && (
                <span className="text-[10px] text-[#86868b]">
                  {currentStartTime.format("DD MMM")}
                </span>
              )}
            </div>
            <Form.Item name="startTime" className="mb-0">
              <TimePicker
                use12Hours
                format="h:mm a"
                needConfirm={false}
                placement="bottomLeft"
                className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white text-xs"
                prefix={<ClockCircleOutlined className="text-[#86868b]" />}
                onChange={handleStartTimeChange}
              />
            </Form.Item>
          </div>

          {/* End Time with Fast Presets */}
          <div>
            <div className="font-medium text-xs text-[#1d1d1f] mb-1 flex items-center justify-between">
              <span>End Time</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleEndTimePreset(0)}
                  className="text-[10px] text-[#0071e3] bg-[#0071e3]/10 hover:bg-[#0071e3]/20 px-1.5 py-0.2 rounded-full font-medium cursor-pointer"
                >
                  Now
                </button>
                <button
                  type="button"
                  onClick={() => handleEndTimePreset(5)}
                  className="text-[10px] text-[#86868b] bg-[#f5f5f7] hover:bg-[#e8e8ed] px-1.5 py-0.2 rounded-full font-medium cursor-pointer"
                >
                  -5m
                </button>
                <button
                  type="button"
                  onClick={() => handleEndTimePreset(10)}
                  className="text-[10px] text-[#86868b] bg-[#f5f5f7] hover:bg-[#e8e8ed] px-1.5 py-0.2 rounded-full font-medium cursor-pointer"
                >
                  -10m
                </button>
              </div>
            </div>
            <Form.Item name="endTime" className="mb-0">
              <TimePicker
                use12Hours
                format="h:mm a"
                needConfirm={false}
                placement="bottomLeft"
                className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white text-xs"
                prefix={<ClockCircleOutlined className="text-[#86868b]" />}
                onChange={handleEndTimeChange}
              />
            </Form.Item>
          </div>
        </div>

        {/* Discount Option — Apple Minimalist Segmented Pill */}
        <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-xs text-[#1d1d1f] flex items-center gap-1.5">
              <PercentageOutlined className="text-[#0071e3]" />
              <span>Discount</span>
            </span>
            <div className="flex items-center bg-white p-0.5 rounded-full border border-black/[0.06]">
              <button
                type="button"
                onClick={() => handleDiscountTypeChange("amount")}
                className={`px-3 py-0.5 text-xs rounded-full transition-all cursor-pointer font-medium ${
                  discountType === "amount"
                    ? "bg-[#1d1d1f] text-white shadow-xs"
                    : "text-[#86868b] hover:text-[#1d1d1f]"
                }`}
              >
                ₹ Amount
              </button>
              <button
                type="button"
                onClick={() => handleDiscountTypeChange("percentage")}
                className={`px-3 py-0.5 text-xs rounded-full transition-all cursor-pointer font-medium ${
                  discountType === "percentage"
                    ? "bg-[#1d1d1f] text-white shadow-xs"
                    : "text-[#86868b] hover:text-[#1d1d1f]"
                }`}
              >
                % Percentage
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <InputNumber
              min={0}
              max={discountType === "percentage" ? 100 : (calculatedSummary.subtotal || 99999)}
              value={discountValue || undefined}
              placeholder={discountType === "percentage" ? "Enter discount % (e.g. 10)" : "Enter discount ₹ (e.g. 50)"}
              prefix={<span className="text-[#86868b] font-mono text-xs">{discountType === "percentage" ? "%" : "₹"}</span>}
              onChange={handleDiscountValueChange}
              className="flex-1 rounded-xl bg-white border-black/[0.06] text-xs h-9"
            />
            {calculatedSummary.discountAmount > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-semibold text-[#ff3b30] font-mono bg-[#ff3b30]/10 px-2.5 py-1.5 rounded-xl border border-[#ff3b30]/20">
                  -₹{calculatedSummary.discountAmount} off
                </span>
                <button
                  type="button"
                  onClick={handleClearDiscount}
                  className="w-7 h-7 rounded-full bg-white hover:bg-rose-50 text-[#86868b] hover:text-[#ff3b30] border border-black/[0.06] flex items-center justify-center text-xs cursor-pointer transition-colors"
                  title="Remove discount"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quick Payment Preset Strip — Apple Segmented Pill */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-medium text-xs text-[#1d1d1f]">Quick Payment Presets</span>
            <span className="text-[11px] text-[#86868b] font-mono">Due: ₹{calculatedSummary.totalAmount}</span>
          </div>
          <div className="bg-[#f5f5f7] p-1 rounded-full flex gap-1 border border-black/[0.04]">
            <button
              type="button"
              onClick={handleExactCash}
              className={`flex-1 py-1.5 text-xs rounded-full transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                quickPreset === "cash"
                  ? "bg-[#1d1d1f] text-white font-medium shadow-sm"
                  : "text-[#86868b] hover:text-[#1d1d1f]"
              }`}
            >
              <DollarOutlined className={quickPreset === "cash" ? "text-[#34c759]" : "text-[#86868b]"} />
              <span>All Cash</span>
            </button>
            <button
              type="button"
              onClick={handleExactOnline}
              className={`flex-1 py-1.5 text-xs rounded-full transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                quickPreset === "online"
                  ? "bg-[#1d1d1f] text-white font-medium shadow-sm"
                  : "text-[#86868b] hover:text-[#1d1d1f]"
              }`}
            >
              <MobileOutlined className={quickPreset === "online" ? "text-[#0071e3]" : "text-[#86868b]"} />
              <span>All Online</span>
            </button>
            <button
              type="button"
              onClick={handleCustomPayment}
              className={`flex-1 py-1.5 text-xs rounded-full transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                quickPreset === "custom"
                  ? "bg-[#1d1d1f] text-white font-medium shadow-sm"
                  : "text-[#86868b] hover:text-[#1d1d1f]"
              }`}
            >
              <SwapOutlined className={quickPreset === "custom" ? "text-[#ff9500]" : "text-[#86868b]"} />
              <span>Custom</span>
            </button>
          </div>
        </div>

        {/* Custom Cash & Online Inputs (visible when Custom or Dues mode is active, hidden otherwise while preserving Form state) */}
        <div
          className={
            quickPreset === "custom" || paymentOption !== "Paid"
              ? "grid grid-cols-2 gap-3"
              : "hidden"
          }
        >
          <Form.Item
            name="cashAmount"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Cash (₹)</span>}
            className="mb-0"
          >
            <InputNumber
              min={0}
              size="large"
              onChange={handleCashChange}
              className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]"
              prefix={<DollarOutlined className="text-[#34c759]" />}
              placeholder="0"
            />
          </Form.Item>

          <Form.Item
            name="onlineAmount"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Online / UPI (₹)</span>}
            className="mb-0"
          >
            <InputNumber
              min={0}
              size="large"
              onChange={handleOnlineChange}
              className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]"
              prefix={<MobileOutlined className="text-[#0071e3]" />}
              placeholder="0"
            />
          </Form.Item>
        </div>

        {/* Live Settlement Breakdown Status Pill */}
        {paymentOption === "Paid" ? (
          <div className="flex items-center justify-between bg-[#34c759]/10 border border-[#34c759]/25 text-[#248a3d] text-xs px-3.5 py-2 rounded-xl">
            <span className="font-medium flex items-center gap-1.5">
              <CheckCircleOutlined className="text-[#34c759]" />
              {quickPreset === "cash"
                ? `Full ₹${currentTotal} settled via Cash`
                : quickPreset === "online"
                ? `Full ₹${currentTotal} settled via Online / UPI`
                : `Custom: ₹${cashValue || 0} Cash + ₹${onlineValue || 0} Online = ₹${currentTotal}`}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#34c759]/20 text-[#248a3d] px-2 py-0.5 rounded-full font-mono">
              ✓ Exact Match
            </span>
          </div>
        ) : (
          balanceRemaining > 0 && (
            <div className="bg-[#ff9500]/10 border border-[#ff9500]/25 text-[#1d1d1f] text-xs px-3 py-2 rounded-xl flex items-center justify-between">
              <span>
                Remaining balance of <strong>₹{balanceRemaining}</strong> added to{" "}
                <strong>{paymentOption}</strong>'s dues.
              </span>
              <span className="font-semibold text-[#ff9500] font-mono">+₹{balanceRemaining}</span>
            </div>
          )
        )}

        {/* Settlement Mode Selection */}
        <Form.Item
          name="paymentOption"
          label={<span className="font-medium text-xs text-[#1d1d1f]">Settlement Option</span>}
          className="mb-0"
        >
          <Select
            size="large"
            value={paymentOption}
            onChange={handlePaymentOptionChange}
            className="w-full font-medium"
          >
            <Option value="Paid">Mark as Paid ✓</Option>
            {regularCustomers.map((cust) => (
              <Option key={cust.id} value={cust.name}>
                Add Remaining to Dues: {cust.name} (Current Dues: ₹{cust.dues || 0})
              </Option>
            ))}
          </Select>
        </Form.Item>

        {/* Ordered Snacks Tray (Compact Pill Strip) */}
        {orderedItems.length > 0 && (
          <div className="bg-[#f5f5f7] p-2.5 rounded-xl border border-black/[0.04]">
            <div className="text-[11px] font-medium text-[#86868b] mb-1.5 flex items-center gap-1">
              <ShoppingCartOutlined className="text-[#0071e3]" /> Snacks Tray ({orderedItems.length} items):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(groupedItems).map(([item, qty]) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 bg-white border border-black/[0.06] px-2 py-0.5 rounded-md text-[11px] text-[#1d1d1f]"
                >
                  <span className="font-medium">{item}</span>
                  <span className="font-semibold text-[#0071e3]">×{qty}</span>
                  <button
                    type="button"
                    onClick={() => handleItemRemove(item)}
                    className="text-[#ff3b30] hover:text-[#d70015] ml-0.5 cursor-pointer"
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    onClick={() => handleItemAdd(item)}
                    className="text-[#34c759] hover:text-[#248a3d] ml-0.5 cursor-pointer"
                  >
                    +
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex justify-end gap-2.5 pt-3 border-t border-black/[0.06]">
          <Button
            onClick={onClose}
            size="large"
            className="rounded-full text-xs font-medium text-[#86868b] hover:text-[#1d1d1f] px-5"
          >
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            icon={<CheckCircleOutlined />}
            className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium px-6 rounded-full border-none shadow-sm text-xs flex items-center gap-1.5"
          >
            Confirm & Settle (₹{calculatedSummary.totalAmount})
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
