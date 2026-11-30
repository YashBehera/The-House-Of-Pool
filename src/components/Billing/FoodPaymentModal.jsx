import React, { useEffect, useState } from "react";
import { Modal, Form, InputNumber, Button } from "antd";
import {
  DollarOutlined,
  MobileOutlined,
  CheckCircleOutlined,
  ShoppingCartOutlined,
  PercentageOutlined,
} from "@ant-design/icons";

export default function FoodPaymentModal({
  isOpen,
  onClose,
  foodRow,
  inventoryPrices = {},
  onSavePayment,
}) {
  const [form] = Form.useForm();
  const [discountType, setDiscountType] = useState("amount"); // "amount" | "percentage"
  const [discountValue, setDiscountValue] = useState(0);

  const currentBatchItems =
    foodRow?.pendingItems && foodRow.pendingItems.length > 0
      ? foodRow.pendingItems
      : foodRow?.orderedItems || [];

  const totalFoodCost = currentBatchItems.reduce((sum, item) => {
    return sum + (inventoryPrices[item] || 0);
  }, 0);

  // Compute discount amount
  const discountAmount =
    discountType === "percentage"
      ? Math.round((totalFoodCost * (discountValue || 0)) / 100)
      : Math.min(totalFoodCost, Math.round(discountValue || 0));

  const netFoodCost = Math.max(0, totalFoodCost - discountAmount);

  useEffect(() => {
    if (isOpen && foodRow) {
      setDiscountType(foodRow.discountType || "amount");
      setDiscountValue(foodRow.discountValue || 0);
      form.setFieldsValue({
        cashAmount: netFoodCost,
        onlineAmount: 0,
      });
    }
  }, [isOpen, foodRow]);

  const handleDiscountChange = (type, val) => {
    const dType = type || discountType;
    const dVal = val !== undefined ? val : discountValue;
    setDiscountType(dType);
    setDiscountValue(dVal);

    const dAmt =
      dType === "percentage"
        ? Math.round((totalFoodCost * (dVal || 0)) / 100)
        : Math.min(totalFoodCost, Math.round(dVal || 0));
    const newNet = Math.max(0, totalFoodCost - dAmt);

    form.setFieldsValue({
      cashAmount: newNet,
      onlineAmount: 0,
    });
  };

  const handleFinish = (values) => {
    const cash = parseFloat(values.cashAmount) || 0;
    const online = parseFloat(values.onlineAmount) || 0;

    onSavePayment({
      ...foodRow,
      cashAmount: Math.round(cash),
      onlineAmount: Math.round(online),
      subtotal: totalFoodCost,
      discountType,
      discountValue: Number(discountValue) || 0,
      discountAmount,
      totalAmount: netFoodCost,
      isClosed: true,
      paymentOption: "Paid",
    });

    onClose();
  };

  const cashVal = Form.useWatch("cashAmount", form) || 0;
  const onlineVal = Form.useWatch("onlineAmount", form) || 0;
  const currentPaid = Number(cashVal) + Number(onlineVal);
  const balance = netFoodCost - currentPaid;

  const setAllCash = () => form.setFieldsValue({ cashAmount: netFoodCost, onlineAmount: 0 });
  const setAllOnline = () => form.setFieldsValue({ cashAmount: 0, onlineAmount: netFoodCost });

  return (
    <Modal
      title={
        <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
          <span className="w-7 h-7 rounded-full bg-[#34c759]/10 text-[#34c759] flex items-center justify-center text-xs">
            <ShoppingCartOutlined />
          </span>
          <span>Walk-in Snacks & Drink Settlement</span>
        </div>
      }
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      centered
      width={480}
      className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
    >
      <div className="pt-3">
        {/* Apple Clean Cost Summary Banner */}
        <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4 flex items-center justify-between mb-3.5">
          <div>
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider">
              {discountAmount > 0 ? "Net Settlement Due" : "Total Food Bill"}
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-semibold text-[#1d1d1f] font-mono tracking-tight">
                ₹{netFoodCost}
              </span>
              {discountAmount > 0 && (
                <span className="text-xs text-[#86868b] line-through font-mono">
                  ₹{totalFoodCost}
                </span>
              )}
            </div>
          </div>
          <div className="text-right flex flex-col items-end gap-1">
            <span className="bg-white text-[#1d1d1f] border border-black/[0.06] px-3 py-1 rounded-full text-xs font-medium shadow-xs">
              {currentBatchItems.length} Items Ordered
            </span>
            {discountAmount > 0 && (
              <span className="text-[11px] font-semibold text-[#ff3b30] bg-[#ff3b30]/10 px-2 py-0.5 rounded-full border border-[#ff3b30]/20 font-mono">
                -₹{discountAmount} off
              </span>
            )}
          </div>
        </div>

        {/* Discount Selector Strip */}
        <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-3.5 mb-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#1d1d1f]">Discount / Concession</span>
            <div className="flex items-center bg-white p-0.5 rounded-full border border-black/[0.06]">
              <button
                type="button"
                onClick={() => handleDiscountChange("amount", discountValue)}
                className={`px-2.5 py-0.5 text-[11px] rounded-full transition-all cursor-pointer ${
                  discountType === "amount"
                    ? "bg-[#0071e3] text-white font-medium shadow-xs"
                    : "text-[#86868b] hover:text-[#1d1d1f]"
                }`}
              >
                ₹ Amount
              </button>
              <button
                type="button"
                onClick={() => handleDiscountChange("percentage", discountValue)}
                className={`px-2.5 py-0.5 text-[11px] rounded-full transition-all cursor-pointer ${
                  discountType === "percentage"
                    ? "bg-[#0071e3] text-white font-medium shadow-xs"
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
              max={discountType === "percentage" ? 100 : totalFoodCost}
              value={discountValue}
              onChange={(val) => handleDiscountChange(discountType, val || 0)}
              className="w-full rounded-xl bg-white border-black/[0.08]"
              prefix={
                discountType === "amount" ? (
                  <span className="text-xs font-semibold text-[#86868b]">₹</span>
                ) : (
                  <PercentageOutlined className="text-xs text-[#86868b]" />
                )
              }
              placeholder={discountType === "amount" ? "Enter discount in ₹" : "Enter discount %"}
            />
            {discountValue > 0 && (
              <button
                type="button"
                onClick={() => handleDiscountChange(discountType, 0)}
                className="text-xs text-[#86868b] hover:text-[#ff3b30] px-2 py-1 rounded-lg hover:bg-black/[0.04] transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Quick Presets — Apple Segmented with production grade icons */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            type="button"
            onClick={setAllCash}
            className="py-1.5 px-3 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] font-medium text-xs rounded-full border border-black/[0.06] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <DollarOutlined className="text-[#34c759]" /> All Cash (₹{netFoodCost})
          </button>
          <button
            type="button"
            onClick={setAllOnline}
            className="py-1.5 px-3 bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] font-medium text-xs rounded-full border border-black/[0.06] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MobileOutlined className="text-[#0071e3]" /> All Online (₹{netFoodCost})
          </button>
        </div>

        <Form form={form} layout="vertical" onFinish={handleFinish}>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="cashAmount"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Cash Received (₹)</span>}
            >
              <InputNumber
                min={0}
                className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]"
                size="large"
                prefix={<DollarOutlined className="text-[#34c759]" />}
              />
            </Form.Item>

            <Form.Item
              name="onlineAmount"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Online / UPI (₹)</span>}
            >
              <InputNumber
                min={0}
                className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]"
                size="large"
                prefix={<MobileOutlined className="text-[#0071e3]" />}
              />
            </Form.Item>
          </div>

          {balance !== 0 && (
            <div
              className={`text-xs p-2.5 rounded-xl mb-4 flex justify-between items-center font-medium ${
                balance > 0
                  ? "bg-[#ff9500]/10 text-[#ff9500] border border-[#ff9500]/20"
                  : "bg-[#34c759]/10 text-[#34c759] border border-[#34c759]/20"
              }`}
            >
              <span>{balance > 0 ? "Underpaid Balance:" : "Change to return:"}</span>
              <span className="font-mono font-semibold">₹{Math.abs(balance)}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={onClose} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              icon={<CheckCircleOutlined />}
              className="rounded-full bg-[#34c759] hover:bg-[#30b753] text-white text-xs font-medium px-6 border-none shadow-sm"
            >
              Complete Settlement
            </Button>
          </div>
        </Form>
      </div>
    </Modal>
  );
}
