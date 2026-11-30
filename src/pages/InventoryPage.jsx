import React, { useState, useEffect, useMemo } from "react";
import {
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  message,
  Typography,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  ReloadOutlined,
  DeleteOutlined,
  ShoppingOutlined,
  SearchOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { LOCATIONS, DEFAULT_ITEM_PRICES } from "../config/locations";

const { Title } = Typography;

export default function InventoryPage() {
  const { userRole, runWithAdminAuth } = useAuth();
  const { selectedLocation } = useApp();

  const [inventoryData, setInventoryData] = useState({});
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isInitialModalOpen, setIsInitialModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isAddStockModalOpen, setIsAddStockModalOpen] = useState(false);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);

  const [initialForm] = Form.useForm();
  const [updateForm] = Form.useForm();
  const [addStockForm] = Form.useForm();
  const [addItemForm] = Form.useForm();

  const docId =
    selectedLocation === LOCATIONS.OLD_HOUSE ? "oldHouseStock" : "newHouseStock";

  // Listen to Firestore inventory document
  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      doc(db, "inventory", docId),
      (docSnap) => {
        if (docSnap.exists() && docSnap.data().data) {
          const inv = docSnap.data().data;
          setInventoryData(inv);
          if (Object.keys(inv).length === 0) {
            setIsInitialModalOpen(true);
          }
        } else {
          setInventoryData({});
          setIsInitialModalOpen(true);
        }
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching inventory:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [docId]);

  const saveInventoryToDb = async (inv) => {
    try {
      await setDoc(doc(db, "inventory", docId), { data: inv }, { merge: true });
      message.success("Inventory updated successfully");
    } catch (err) {
      console.error("Error saving inventory:", err);
      message.error("Failed to update inventory");
    }
  };

  // 1. Set Initial Stock
  const handleSaveInitialStock = async (values) => {
    const newStock = {};
    Object.keys(DEFAULT_ITEM_PRICES).forEach((item) => {
      const qty = parseInt(values[item]) || 0;
      newStock[item] = {
        initial: qty,
        available: qty,
        sold: 0,
        price: DEFAULT_ITEM_PRICES[item],
      };
    });
    await saveInventoryToDb(newStock);
    setIsInitialModalOpen(false);
    initialForm.resetFields();
  };

  // 2. Override / Update Inventory
  const handleOpenUpdateStock = () => {
    const fields = {};
    Object.entries(inventoryData).forEach(([item, val]) => {
      fields[`${item}_available`] = val.available;
      fields[`${item}_price`] = val.price || DEFAULT_ITEM_PRICES[item] || 0;
    });
    updateForm.setFieldsValue(fields);
    setIsUpdateModalOpen(true);
  };

  const handleSaveUpdateStock = async (values) => {
    const updated = { ...inventoryData };
    Object.keys(inventoryData).forEach((item) => {
      if (values[`${item}_available`] !== undefined) {
        updated[item] = {
          ...updated[item],
          available: parseInt(values[`${item}_available`]) || 0,
          price: parseFloat(values[`${item}_price`]) || updated[item].price || 0,
        };
      }
    });
    await saveInventoryToDb(updated);
    setIsUpdateModalOpen(false);
  };

  // 3. Add Stock
  const handleSaveAddStock = async (values) => {
    const updated = { ...inventoryData };
    Object.keys(inventoryData).forEach((item) => {
      const addQty = parseInt(values[item]) || 0;
      if (addQty > 0) {
        updated[item] = {
          ...updated[item],
          available: (updated[item].available || 0) + addQty,
          initial: (updated[item].initial || 0) + addQty,
        };
      }
    });
    await saveInventoryToDb(updated);
    setIsAddStockModalOpen(false);
    addStockForm.resetFields();
  };

  // Fast inline restock (+5, +10)
  const handleQuickRestock = async (itemName, amount) => {
    const updated = { ...inventoryData };
    if (updated[itemName]) {
      updated[itemName] = {
        ...updated[itemName],
        available: (updated[itemName].available || 0) + amount,
        initial: (updated[itemName].initial || 0) + amount,
      };
      await saveInventoryToDb(updated);
      message.success(`Added +${amount} to ${itemName}`);
    }
  };

  // 4. Add New Item
  const handleSaveNewItem = async (values) => {
    const name = values.name.trim();
    const qty = parseInt(values.initial) || 0;
    const price = parseFloat(values.price) || 0;

    const updated = {
      ...inventoryData,
      [name]: {
        initial: qty,
        available: qty,
        sold: 0,
        price,
      },
    };
    await saveInventoryToDb(updated);
    setIsAddItemModalOpen(false);
    addItemForm.resetFields();
  };

  // 5. Remove Item
  const handleRemoveItem = async (itemName) => {
    const updated = { ...inventoryData };
    delete updated[itemName];
    await saveInventoryToDb(updated);
    message.success(`Removed ${itemName} from inventory`);
  };

  // 6. Reset Inventory
  const handleResetInventory = () => {
    runWithAdminAuth(async () => {
      const reset = {};
      Object.keys(DEFAULT_ITEM_PRICES).forEach((item) => {
        reset[item] = {
          initial: 0,
          available: 0,
          sold: 0,
          price: DEFAULT_ITEM_PRICES[item],
        };
      });
      await saveInventoryToDb(reset);
      setIsInitialModalOpen(true);
      message.info("Inventory reset. Please set new opening stock.");
    }, "Reset Inventory");
  };

  const getItemEmoji = (item) => {
    const lower = item.toLowerCase();
    if (lower.includes("lays") || lower.includes("chips")) return "🍟";
    if (lower.includes("tin") || lower.includes("coke") || lower.includes("drink")) return "🥤";
    if (lower.includes("kitkat") || lower.includes("choco")) return "🍫";
    if (lower.includes("water")) return "💧";
    return "🍿";
  };

  // Inventory KPI calculations
  const stats = useMemo(() => {
    let totalStockVal = 0;
    let totalSoldPcs = 0;
    let lowStockCount = 0;

    Object.values(inventoryData).forEach((val) => {
      const avail = val.available || 0;
      const price = val.price || 0;
      totalStockVal += avail * price;
      totalSoldPcs += val.sold || 0;
      if (avail <= 3) lowStockCount += 1;
    });

    return {
      totalItems: Object.keys(inventoryData).length,
      totalStockVal,
      totalSoldPcs,
      lowStockCount,
    };
  }, [inventoryData]);

  // Filtered Table Data
  const tableData = useMemo(() => {
    return Object.entries(inventoryData)
      .filter(([item]) => {
        if (!searchQuery) return true;
        return item.toLowerCase().includes(searchQuery.toLowerCase());
      })
      .map(([item, val]) => {
        const available = val.available !== undefined ? val.available : 0;
        const sold = val.sold !== undefined ? val.sold : 0;
        const initial = val.initial !== undefined ? val.initial : available + sold;
        const price = val.price || DEFAULT_ITEM_PRICES[item] || 0;

        let statusTag = (
          <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full bg-[#ff3b30]/10 text-[#ff3b30] border border-[#ff3b30]/20">
            Out of Stock
          </span>
        );
        if (available > 5) {
          statusTag = (
            <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full bg-[#34c759]/10 text-[#34c759] border border-[#34c759]/20">
              In Stock
            </span>
          );
        } else if (available >= 4 && available <= 5) {
          statusTag = (
            <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full bg-[#ff9500]/10 text-[#ff9500] border border-[#ff9500]/20">
              Limited
            </span>
          );
        } else if (available >= 1 && available <= 3) {
          statusTag = (
            <span className="inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full bg-[#ff9500]/10 text-[#ff9500] border border-[#ff9500]/20">
              Low Stock
            </span>
          );
        }

        return {
          key: item,
          item,
          initial,
          sold,
          available,
          statusTag,
          price,
          itemValue: available * price,
        };
      });
  }, [inventoryData, searchQuery]);

  const columns = [
    {
      title: "Item Name",
      dataIndex: "item",
      key: "item",
      render: (t) => (
        <div className="flex items-center gap-2">
          <span className="text-lg">{getItemEmoji(t)}</span>
          <span className="font-semibold text-[#1d1d1f] text-xs">{t}</span>
        </div>
      ),
    },
    {
      title: "Selling Rate (₹)",
      dataIndex: "price",
      key: "price",
      align: "right",
      render: (p) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{p}</span>,
    },
    {
      title: "Opening Stock",
      dataIndex: "initial",
      key: "initial",
      align: "center",
      render: (v) => <span className="bg-[#f5f5f7] text-[#86868b] font-medium px-2.5 py-0.5 rounded-full font-mono text-xs border border-black/[0.04]">{v}</span>,
    },
    {
      title: "Sold Today",
      dataIndex: "sold",
      key: "sold",
      align: "center",
      render: (v) => <span className="bg-[#0071e3]/10 text-[#0071e3] font-medium px-2.5 py-0.5 rounded-full font-mono text-xs border border-[#0071e3]/20">{v} pcs</span>,
    },
    {
      title: "Current Available Stock",
      dataIndex: "available",
      key: "available",
      align: "center",
      render: (v, r) => (
        <div className="flex items-center justify-center gap-2">
          <span className="font-semibold text-[#1d1d1f] font-mono text-sm">{v}</span>
          {r.statusTag}
        </div>
      ),
    },
    {
      title: "Stock Valuation",
      dataIndex: "itemValue",
      key: "itemValue",
      align: "right",
      render: (v) => <span className="font-semibold text-[#1d1d1f] font-mono text-xs">₹{v}</span>,
    },
    {
      title: "Fast Restock",
      key: "restock",
      align: "center",
      render: (_, record) => (
        <div className="flex items-center justify-center gap-1">
          <Button
            size="small"
            onClick={() => handleQuickRestock(record.item, 5)}
            className="text-[10px] font-medium px-2 h-6 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06]"
          >
            +5
          </Button>
          <Button
            size="small"
            onClick={() => handleQuickRestock(record.item, 10)}
            className="text-[10px] font-medium px-2 h-6 rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06]"
          >
            +10
          </Button>
        </div>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      align: "center",
      width: 70,
      render: (_, record) => (
        <Popconfirm
          title={`Delete ${record.item} from inventory?`}
          onConfirm={() => handleRemoveItem(record.item)}
          okText="Yes"
          cancelText="No"
        >
          <Button size="small" type="text" danger icon={<DeleteOutlined />} className="rounded-full hover:bg-[#ff3b30]/10" />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto select-none space-y-6">
      {/* 1. Top Header Banner & Actions — Apple Minimalist */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-6">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
                Inventory & Snack Control
              </h1>
              <span className="text-[10px] font-medium tracking-tight px-2.5 py-0.5 rounded-full bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20">
                {selectedLocation}
              </span>
            </div>
            <p className="text-xs text-[#86868b] mt-0.5">
              Live food & beverage stock tracking, table order auto-deductions, unit pricing, and restock logs.
            </p>
          </div>

          {/* Toolbar Buttons */}
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            <Button
              icon={<EditOutlined />}
              onClick={handleOpenUpdateStock}
              className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium h-9 px-4"
            >
              Update Levels
            </Button>
            <Button
              icon={<PlusOutlined />}
              onClick={() => setIsAddStockModalOpen(true)}
              className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium h-9 px-4"
            >
              Add Stock
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsAddItemModalOpen(true)}
              className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium h-9 px-5 border-none shadow-sm"
            >
              Add New Item
            </Button>
            <Button
              danger
              icon={<ReloadOutlined />}
              onClick={handleResetInventory}
              className="rounded-full bg-[#ff3b30]/10 hover:bg-[#ff3b30]/20 text-[#ff3b30] border-[#ff3b30]/20 text-xs font-medium h-9 px-4"
            >
              Reset
            </Button>
          </div>
        </div>

        {/* 2. Inventory KPI Strip — 4 Apple Minimalist Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <DollarOutlined className="text-[#34c759]" /> Total Valuation
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{stats.totalStockVal.toLocaleString("en-IN")}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Retail value of all current stock</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <InboxOutlined className="text-[#0071e3]" /> Catalog Items
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              {stats.totalItems} Items
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Active snacks & beverage products</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <ShoppingOutlined className="text-[#af52de]" /> Snacks Sold Today
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              {stats.totalSoldPcs} pcs
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Dispatched to tables and walk-ins</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <WarningOutlined className={stats.lowStockCount > 0 ? "text-[#ff9500]" : "text-[#34c759]"} /> Stock Warnings
            </div>
            <div className={`text-2xl font-semibold font-mono tracking-tight mt-1 ${stats.lowStockCount > 0 ? "text-[#ff9500]" : "text-[#34c759]"}`}>
              {stats.lowStockCount} {stats.lowStockCount === 1 ? "Item" : "Items"}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Items at or below 3 units</div>
          </div>
        </div>
      </div>

      {/* 3. Main Stock Table — Apple Minimalist Card */}
      <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-black/[0.05] pb-4 mb-2 gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
              Warehouse & Stock Ledger
            </h2>
            <p className="text-xs text-[#86868b]">Real-time status of all bar snacks and beverages</p>
          </div>

          <Input
            placeholder="Search snack or drink..."
            prefix={<SearchOutlined className="text-[#86868b]" />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-60 rounded-full bg-[#f5f5f7] border-black/[0.06] text-xs h-9"
            allowClear
          />
        </div>

        <Table
          columns={columns}
          dataSource={tableData}
          rowKey="key"
          pagination={false}
          loading={loading}
          size="middle"
          className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
        />
      </div>

      {/* Modal 1: Set Initial Stock */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Set Opening Stock Quantities
          </div>
        }
        open={isInitialModalOpen}
        onCancel={() => setIsInitialModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={500}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={initialForm} layout="vertical" onFinish={handleSaveInitialStock} className="pt-3">
          <p className="text-xs text-[#86868b] mb-4">
            Enter opening stock quantities for default inventory items:
          </p>
          <div className="grid grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
            {Object.keys(DEFAULT_ITEM_PRICES).map((item) => (
              <Form.Item
                key={item}
                name={item}
                label={<span className="text-xs font-medium text-[#1d1d1f]">{item} (₹{DEFAULT_ITEM_PRICES[item]})</span>}
                initialValue={0}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="middle" />
              </Form.Item>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsInitialModalOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">Cancel</Button>
            <Button type="primary" htmlType="submit" className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm">
              Save Initial Stock
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 2: Override / Update Stock & Prices */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Update Inventory & Prices
          </div>
        }
        open={isUpdateModalOpen}
        onCancel={() => setIsUpdateModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={620}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={updateForm} layout="vertical" onFinish={handleSaveUpdateStock} className="pt-3">
          <div className="max-h-96 overflow-y-auto pr-1 space-y-2.5">
            {Object.keys(inventoryData).map((item) => (
              <div key={item} className="flex items-center gap-3 p-3 rounded-2xl bg-[#f5f5f7] border border-black/[0.04]">
                <span className="w-36 font-medium text-xs text-[#1d1d1f] truncate">{item}</span>
                <Form.Item
                  name={`${item}_available`}
                  label={<span className="text-[11px] text-[#86868b] font-medium">Available Stock</span>}
                  className="mb-0 flex-1"
                >
                  <InputNumber min={0} className="w-full rounded-xl" size="small" />
                </Form.Item>
                <Form.Item
                  name={`${item}_price`}
                  label={<span className="text-[11px] text-[#86868b] font-medium">Price (₹)</span>}
                  className="mb-0 w-28"
                >
                  <InputNumber min={0} className="w-full rounded-xl" size="small" />
                </Form.Item>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsUpdateModalOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">Cancel</Button>
            <Button type="primary" htmlType="submit" className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm">
              Apply Changes
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 3: Add Stock Quantities */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Add Stock Quantities
          </div>
        }
        open={isAddStockModalOpen}
        onCancel={() => setIsAddStockModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={500}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={addStockForm} layout="vertical" onFinish={handleSaveAddStock} className="pt-3">
          <p className="text-xs text-[#86868b] mb-3">
            Enter the quantity to add to each item's current stock:
          </p>
          <div className="grid grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
            {Object.keys(inventoryData).map((item) => (
              <Form.Item
                key={item}
                name={item}
                label={<span className="text-xs font-medium text-[#1d1d1f]">{item}</span>}
                initialValue={0}
              >
                <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="middle" placeholder="+0" />
              </Form.Item>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsAddStockModalOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">Cancel</Button>
            <Button type="primary" htmlType="submit" className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm">
              Add to Stock
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Modal 4: Add New Item */}
      <Modal
        title={
          <div className="font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            Add New Inventory Item
          </div>
        }
        open={isAddItemModalOpen}
        onCancel={() => setIsAddItemModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={460}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={addItemForm} layout="vertical" onFinish={handleSaveNewItem} className="pt-3">
          <Form.Item
            name="name"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Item Name</span>}
            rules={[{ required: true, message: "Please enter item name" }]}
          >
            <Input placeholder="e.g. Red Bull, Chips, Monster Energy" size="large" autoFocus className="rounded-xl bg-[#f5f5f7] border-black/[0.06]" />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="initial"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Initial Quantity</span>}
              rules={[{ required: true, message: "Required" }]}
              initialValue={10}
            >
              <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
            </Form.Item>

            <Form.Item
              name="price"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Selling Price (₹)</span>}
              rules={[{ required: true, message: "Required" }]}
              initialValue={20}
            >
              <InputNumber min={0} className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" />
            </Form.Item>
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsAddItemModalOpen(false)} className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium px-5">Cancel</Button>
            <Button type="primary" htmlType="submit" className="rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-medium px-6 border-none shadow-sm">
              Create Item
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
