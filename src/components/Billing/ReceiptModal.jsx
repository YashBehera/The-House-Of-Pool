import React, { useRef, useState } from "react";
import { Modal, Button, Tooltip, App } from "antd";
import {
  PrinterOutlined,
  WhatsAppOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import moment from "moment";
import html2canvas from "html2canvas";
import logo from "../../assets/logo.png";

export default function ReceiptModal({
  isOpen,
  onClose,
  record,
  inventoryPrices = {},
  selectedLocation = "The House Of Pool",
}) {
  const { message } = App.useApp();
  const receiptRef = useRef(null);
  const [isGenerating, setIsGenerating] = useState(false);

  if (!record) return null;

  const invoiceNumber = `HOP-${(record.id || "0000").slice(0, 8).toUpperCase()}`;
  const safeEndTime = record.endTime?.seconds ? record.endTime.seconds * 1000 : record.endTime;
  const dateFormatted = safeEndTime && moment(safeEndTime).isValid()
    ? moment(safeEndTime).format("DD-MMM-YYYY hh:mm A")
    : moment().format("DD-MMM-YYYY hh:mm A");

  // Group ordered items
  const itemCounts = (record.orderedItems || []).reduce((acc, it) => {
    acc[it] = (acc[it] || 0) + 1;
    return acc;
  }, {});

  const foodSubtotal = Object.entries(itemCounts).reduce(
    (sum, [item, qty]) => sum + (inventoryPrices[item] || 0) * qty,
    0
  );

  const totalBill = Math.round(record.totalAmount || 0);
  const discountAmount = Math.round(record.discountAmount || 0);
  const subtotal = Math.round(record.subtotal || (totalBill + discountAmount));
  const gameSubtotal = Math.max(0, subtotal - foodSubtotal);
  const cashPaid = Math.round(record.cashAmount || 0);
  const onlinePaid = Math.round(record.onlineAmount || 0);
  const dues = Math.round(record.dues || 0);

  // Helper to convert the receipt DOM node into a crisp 2x PNG Blob
  const generateReceiptBlob = async () => {
    if (!receiptRef.current) return null;
    const canvas = await html2canvas(receiptRef.current, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  // WhatsApp Image Share Handler (sends real image to customer)
  const handleShareWhatsAppImage = async () => {
    try {
      setIsGenerating(true);
      message.loading({ content: "Generating receipt image...", key: "wa-receipt-img", duration: 1.5 });

      const blob = await generateReceiptBlob();
      if (!blob) {
        message.error({ content: "Failed to generate receipt image", key: "wa-receipt-img" });
        setIsGenerating(false);
        return;
      }

      const fileName = `Receipt-${invoiceNumber}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      const phone = (record.phone || "").replace(/[^0-9]/g, "");
      const discountText = discountAmount > 0 ? ` (Discount: -₹${discountAmount})` : "";
      const captionText = `🎱 *The House Of Pool* — Official Receipt (${invoiceNumber}) for ${record.name || "Customer"}. Total: ₹${totalBill}${discountText}`;

      // 1. Mobile & Web Share API with file support: shares the image directly to WhatsApp!
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `Invoice ${invoiceNumber}`,
            text: captionText,
          });
          message.success({ content: "Receipt image shared successfully!", key: "wa-receipt-img" });
          setIsGenerating(false);
          return;
        } catch (shareErr) {
          if (shareErr.name === "AbortError") {
            setIsGenerating(false);
            return;
          }
          console.warn("navigator.share failed, using clipboard & web fallback:", shareErr);
        }
      }

      // 2. Desktop Fallback: Copy PNG image directly to clipboard
      let clipboardCopied = false;
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          await navigator.clipboard.write([
            new ClipboardItem({
              "image/png": blob,
            }),
          ]);
          clipboardCopied = true;
        }
      } catch (clipErr) {
        console.warn("Clipboard write failed:", clipErr);
      }

      // 3. Download the receipt image file for instant drag-and-drop
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);

      // 4. Open WhatsApp Web to the customer's chat
      const waUrl = phone
        ? `https://wa.me/91${phone}?text=${encodeURIComponent(captionText)}`
        : `https://wa.me/?text=${encodeURIComponent(captionText)}`;
      window.open(waUrl, "_blank");

      if (clipboardCopied) {
        message.success({
          content: "Receipt image copied to clipboard! Paste (Cmd+V / Ctrl+V) in WhatsApp to send image.",
          key: "wa-receipt-img",
          duration: 6,
        });
      } else {
        message.success({
          content: "Receipt image downloaded! Drag or attach it into WhatsApp to send image.",
          key: "wa-receipt-img",
          duration: 6,
        });
      }
    } catch (err) {
      console.error("Error creating receipt image:", err);
      message.error({ content: "Failed to generate receipt image", key: "wa-receipt-img" });
    } finally {
      setIsGenerating(false);
    }
  };

  // Direct PNG Download Handler
  const handleDownloadImage = async () => {
    try {
      setIsGenerating(true);
      message.loading({ content: "Preparing image download...", key: "dl-receipt", duration: 1 });
      const blob = await generateReceiptBlob();
      if (!blob) {
        message.error({ content: "Failed to create image", key: "dl-receipt" });
        return;
      }
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `Receipt-${invoiceNumber}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
      message.success({ content: "Receipt image downloaded!", key: "dl-receipt" });
    } catch (err) {
      console.error("Error downloading image:", err);
      message.error({ content: "Download failed", key: "dl-receipt" });
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      centered
      width={440}
      className="receipt-modal"
    >
      <div className="pt-2">
        {/* Printable & Capture Area */}
        <div
          ref={receiptRef}
          className="receipt-printable-area bg-white p-5 rounded-2xl border border-dashed border-slate-300 font-mono text-slate-800"
        >
          {/* Header Branding */}
          <div className="text-center pb-3 border-b border-slate-200">
            <div className="flex justify-center mb-1.5">
              <img src={logo} alt="HOP" className="w-12 h-12 rounded-full object-cover shadow-sm" />
            </div>
            <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase">
              The House Of Pool
            </h2>
            <p className="text-[11px] text-slate-500 font-sans">{selectedLocation}</p>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">Tax Invoice / Game Slip</p>
          </div>

          {/* Meta Info */}
          <div className="py-3 border-b border-slate-200 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Invoice No:</span>
              <span className="font-bold">{invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date & Time:</span>
              <span>{dateFormatted}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Customer:</span>
              <span className="font-bold">{record.name || "Walk-in Guest"}</span>
            </div>
            {record.phone && (
              <div className="flex justify-between">
                <span className="text-slate-500">Phone:</span>
                <span>{record.phone}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Table / Slot:</span>
              <span className="font-bold text-blue-600">{record.table}</span>
            </div>
            {record.durationString && record.durationString !== "—" && (
              <div className="flex justify-between">
                <span className="text-slate-500">Duration:</span>
                <span className="font-bold">{record.durationString}</span>
              </div>
            )}
          </div>

          {/* Charges Breakdown */}
          <div className="py-3 border-b border-slate-200 text-xs space-y-2">
            <div className="font-bold uppercase tracking-wider text-[10px] text-slate-400 pb-1">
              Itemized Charges
            </div>

            {/* Game Charge */}
            {record.name !== "FOOD" && (
              <div className="flex justify-between">
                <span>{record.gameType || "Table Session"} Time</span>
                <span className="font-bold">₹{gameSubtotal}</span>
              </div>
            )}

            {/* Food Items */}
            {Object.entries(itemCounts).map(([item, qty]) => {
              const uPrice = inventoryPrices[item] || 0;
              return (
                <div key={item} className="flex justify-between text-slate-600">
                  <span>{qty}x {item} (@ ₹{uPrice})</span>
                  <span>₹{qty * uPrice}</span>
                </div>
              );
            })}

            {/* Turf Advance Deduction if applicable */}
            {(record.cashAdvance || record.onlineAdvance) && (
              <div className="flex justify-between text-emerald-600">
                <span>Advance Paid (Turf)</span>
                <span>-₹{(record.cashAdvance || 0) + (record.onlineAdvance || 0)}</span>
              </div>
            )}

            {/* Discount Deduction if applicable */}
            {discountAmount > 0 && (
              <div className="flex justify-between text-rose-600 font-semibold pt-1 border-t border-slate-100">
                <span>
                  Discount ({record.discountType === "percentage" ? `${record.discountValue}%` : "Special"}):
                </span>
                <span>-₹{discountAmount}</span>
              </div>
            )}
          </div>

          {/* Totals & Settlement */}
          <div className="pt-3 text-xs space-y-1.5">
            <div className="flex justify-between text-base font-black text-slate-900 pt-1">
              <span>TOTAL BILL:</span>
              <span className="text-blue-600">₹{totalBill}</span>
            </div>

            <div className="flex justify-between text-slate-600 pt-1 border-t border-dotted">
              <span>Paid via Cash:</span>
              <span>₹{cashPaid}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Paid via Online/UPI:</span>
              <span>₹{onlinePaid}</span>
            </div>

            {dues > 0 ? (
              <div className="flex justify-between font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded mt-1">
                <span>Balance Dues ({record.paymentOption}):</span>
                <span>₹{dues}</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50 py-1 rounded mt-1">
                <CheckCircleOutlined /> FULLY SETTLED
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="text-center pt-4 text-[10px] text-slate-400 font-sans">
            Thank you for playing at The House Of Pool!
          </div>
        </div>

        {/* Modal Action Buttons (hidden in print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-4 border-t mt-4">
          <div className="flex items-center gap-2">
            <Button
              type="primary"
              icon={<WhatsAppOutlined />}
              onClick={handleShareWhatsAppImage}
              loading={isGenerating}
              className="text-xs font-semibold text-white bg-[#25D366] hover:bg-[#20ba59] border-none shadow-sm flex items-center gap-1.5"
            >
              WhatsApp Image
            </Button>
            <Tooltip title="Download High-Res PNG Receipt">
              <Button
                icon={<DownloadOutlined />}
                onClick={handleDownloadImage}
                loading={isGenerating}
                className="text-xs font-medium text-[#1d1d1f] bg-[#f5f5f7] hover:bg-[#e8e8ed] border border-black/[0.06]"
              >
                Save Image
              </Button>
            </Tooltip>
          </div>

          <div className="flex items-center gap-2">
            <Button onClick={onClose} size="middle" className="text-xs">
              Close
            </Button>
            <Button
              type="primary"
              icon={<PrinterOutlined />}
              onClick={handlePrint}
              className="bg-[#0071e3] font-semibold text-xs"
            >
              Print
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

