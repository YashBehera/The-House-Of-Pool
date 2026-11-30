import React, { useState, useEffect, useMemo } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Popconfirm,
  Tag,
  Tooltip,
  message,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DollarOutlined,
  DownloadOutlined,
  SearchOutlined,
  PieChartOutlined,
  CalendarOutlined,
  WalletOutlined,
  ToolOutlined,
  ThunderboltOutlined,
  ShoppingOutlined,
  TeamOutlined,
  FileTextOutlined,
  BankOutlined,
  ClearOutlined,
  MobileOutlined,
} from "@ant-design/icons";
import {
  collection,
  addDoc,
  deleteDoc,
  updateDoc,
  doc,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import dayjs from "dayjs";
import { db } from "../services/firebase";
import { useApp } from "../context/AppContext";

const { Option } = Select;

const EXPENSE_CATEGORIES = [
  { value: "Maintenance", label: "Maintenance & Cues", icon: <ToolOutlined className="text-[#0071e3]" />, color: "blue" },
  { value: "Utilities", label: "Electricity & Utilities", icon: <ThunderboltOutlined className="text-[#ff9500]" />, color: "orange" },
  { value: "Inventory", label: "Inventory & Restock", icon: <ShoppingOutlined className="text-[#af52de]" />, color: "purple" },
  { value: "Salary", label: "Staff & Payroll", icon: <TeamOutlined className="text-[#34c759]" />, color: "green" },
  { value: "Rent", label: "Venue Rent & Lease", icon: <BankOutlined className="text-[#0071e3]" />, color: "cyan" },
  { value: "Supplies", label: "Cleaning & Supplies", icon: <ClearOutlined className="text-[#ff9500]" />, color: "gold" },
  { value: "Miscellaneous", label: "Miscellaneous Overheads", icon: <FileTextOutlined className="text-[#86868b]" />, color: "default" },
];

export default function ExpensesPage() {
  const { selectedLocation, selectedDate } = useApp();

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [form] = Form.useForm();

  // Listen to expenses collection filtered by location
  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, "expenses"),
      where("location", "==", selectedLocation)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        // Sort descending by date/timestamp
        fetched.sort((a, b) => {
          const dateA = a.date || a.timestamp || "";
          const dateB = b.date || b.timestamp || "";
          return dateB.localeCompare(dateA);
        });
        setExpenses(fetched);
        setLoading(false);
      },
      (err) => {
        console.error("Error fetching expenses:", err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [selectedLocation]);

  const handleOpenAdd = () => {
    setEditingExpense(null);
    form.resetFields();
    form.setFieldsValue({
      date: dayjs(selectedDate),
      category: "Maintenance",
      paymentMethod: "Cash",
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (record) => {
    setEditingExpense(record);
    form.setFieldsValue({
      expense: record.expense,
      amount: record.amount,
      category: record.category || "Miscellaneous",
      paymentMethod: record.paymentMethod || "Cash",
      notes: record.notes || "",
      date: record.date ? dayjs(record.date) : dayjs(selectedDate),
    });
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    const amount = parseFloat(values.amount) || 0;
    const expenseDate = values.date ? values.date.format("YYYY-MM-DD") : selectedDate;

    try {
      const payload = {
        expense: values.expense.trim(),
        amount,
        category: values.category || "Miscellaneous",
        paymentMethod: values.paymentMethod || "Cash",
        notes: values.notes ? values.notes.trim() : "",
        location: selectedLocation,
        date: expenseDate,
        timestamp: new Date().toISOString(),
      };

      if (editingExpense) {
        await updateDoc(doc(db, "expenses", editingExpense.id), payload);
        message.success("Expense updated successfully");
      } else {
        await addDoc(collection(db, "expenses"), payload);
        message.success("Expense recorded successfully");
      }

      setIsModalOpen(false);
      form.resetFields();
    } catch (err) {
      console.error("Error saving expense:", err);
      message.error("Failed to save expense");
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, "expenses", id));
      message.success("Expense deleted successfully");
    } catch (err) {
      console.error("Error deleting expense:", err);
      message.error("Failed to delete expense");
    }
  };

  // Filtered expenses based on search and category
  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      const matchSearch =
        !searchText ||
        item.expense?.toLowerCase().includes(searchText.toLowerCase()) ||
        item.notes?.toLowerCase().includes(searchText.toLowerCase()) ||
        item.category?.toLowerCase().includes(searchText.toLowerCase());

      const matchCategory =
        selectedCategory === "ALL" || item.category === selectedCategory;

      return matchSearch && matchCategory;
    });
  }, [expenses, searchText, selectedCategory]);

  // Aggregate Metrics
  const totalExpense = useMemo(() => {
    return expenses.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  }, [expenses]);

  const todayExpense = useMemo(() => {
    return expenses
      .filter((item) => item.date === selectedDate)
      .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  }, [expenses, selectedDate]);

  const cashExpenses = useMemo(() => {
    return expenses
      .filter((item) => item.paymentMethod !== "Online")
      .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  }, [expenses]);

  const onlineExpenses = useMemo(() => {
    return expenses
      .filter((item) => item.paymentMethod === "Online")
      .reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
  }, [expenses]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredExpenses.length === 0) {
      message.warning("No expense records to export");
      return;
    }

    const headers = ["Date", "Description", "Category", "Payment Method", "Amount (INR)", "Notes"];
    const rows = filteredExpenses.map((exp) => [
      `"${exp.date || ""}"`,
      `"${(exp.expense || "").replace(/"/g, '""')}"`,
      `"${exp.category || "Miscellaneous"}"`,
      `"${exp.paymentMethod || "Cash"}"`,
      exp.amount || 0,
      `"${(exp.notes || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `HouseOfPool_Expenses_${selectedLocation.replace(/\s+/g, "_")}_${selectedDate}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    message.success("Expense ledger exported to CSV!");
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 120,
      sorter: (a, b) => (a.date || "").localeCompare(b.date || ""),
      render: (d) => (
        <span className="font-mono text-xs text-[#86868b] font-medium">
          {d || "—"}
        </span>
      ),
    },
    {
      title: "Expense Description",
      dataIndex: "expense",
      key: "expense",
      sorter: (a, b) => a.expense.localeCompare(b.expense),
      render: (text, record) => (
        <div>
          <div className="font-semibold text-[#1d1d1f] text-sm">{text}</div>
          {record.notes && (
            <div className="text-xs text-[#86868b] mt-0.5">{record.notes}</div>
          )}
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      width: 170,
      render: (cat) => {
        const found = EXPENSE_CATEGORIES.find((c) => c.value === cat);
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#f5f5f7] text-[#1d1d1f] border border-black/[0.06]">
            <span>{found?.icon}</span>
            <span>{found?.label?.split("&")[0]?.trim() || cat || "General"}</span>
          </span>
        );
      },
    },
    {
      title: "Payment Mode",
      dataIndex: "paymentMethod",
      key: "paymentMethod",
      width: 140,
      render: (mode) => (
        <span
          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 border ${
            mode === "Online"
              ? "bg-[#0071e3]/10 text-[#0071e3] border-[#0071e3]/20"
              : "bg-[#34c759]/10 text-[#34c759] border-[#34c759]/20"
          }`}
        >
          {mode === "Online" ? (
            <>
              <MobileOutlined className="text-[#0071e3]" /> UPI / Online
            </>
          ) : (
            <>
              <DollarOutlined className="text-[#34c759]" /> Cash
            </>
          )}
        </span>
      ),
    },
    {
      title: "Amount (₹)",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      width: 150,
      sorter: (a, b) => a.amount - b.amount,
      render: (amount) => (
        <span className="font-semibold text-[#1d1d1f] text-sm font-mono">
          ₹{parseFloat(amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      align: "center",
      width: 110,
      render: (_, record) => (
        <div className="flex items-center justify-center gap-1.5">
          <Tooltip title="Edit Expense">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEdit(record)}
              className="text-xs rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] h-7 w-7 p-0 flex items-center justify-center"
            />
          </Tooltip>

          <Popconfirm
            title="Delete this expense record?"
            description={`Are you sure you want to remove "${record.expense}"?`}
            onConfirm={() => handleDelete(record.id)}
            okText="Delete"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Delete Expense">
              <Button
                size="small"
                danger
                type="text"
                icon={<DeleteOutlined />}
                className="text-xs rounded-full text-[#ff3b30] hover:bg-[#ff3b30]/10 h-7 w-7 p-0 flex items-center justify-center"
              />
            </Tooltip>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto select-none space-y-6">
      {/* Apple Minimalist Hero Banner & KPI HUD */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
                Operational Expenses
              </h1>
              <span className="text-[10px] font-medium tracking-tight px-2.5 py-0.5 rounded-full bg-[#ff3b30]/10 text-[#ff3b30] border border-[#ff3b30]/20">
                {selectedLocation}
              </span>
            </div>
            <p className="text-xs text-[#86868b] mt-0.5">
              Log overheads, utilities, table maintenance, and staff payroll for this branch.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportCSV}
              size="large"
              className="bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] text-xs font-medium rounded-full h-10 px-4"
            >
              Export CSV
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenAdd}
              size="large"
              className="bg-[#0071e3] hover:bg-[#0077ed] text-xs font-medium border-none rounded-full h-10 px-5 shadow-sm"
            >
              Add Expense
            </Button>
          </div>
        </div>

        {/* 4 Apple Minimalist Financial KPI Pills */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <WalletOutlined className="text-[#ff3b30]" /> Total Expenses
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{totalExpense.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">{expenses.length} records in ledger</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <CalendarOutlined className="text-[#ff9500]" /> Today ({selectedDate})
            </div>
            <div className="text-2xl font-semibold text-[#ff9500] mt-1 font-mono tracking-tight">
              ₹{todayExpense.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Operational overhead today</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <DollarOutlined className="text-[#34c759]" /> Cash Payouts
            </div>
            <div className="text-2xl font-semibold text-[#1d1d1f] mt-1 font-mono tracking-tight">
              ₹{cashExpenses.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Petty cash payouts</div>
          </div>

          <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-4">
            <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider flex items-center gap-1.5">
              <ThunderboltOutlined className="text-[#0071e3]" /> Online / UPI
            </div>
            <div className="text-2xl font-semibold text-[#0071e3] mt-1 font-mono tracking-tight">
              ₹{onlineExpenses.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-[#86868b] mt-1">Bank / QR transfers</div>
          </div>
        </div>
      </div>

      {/* Filter and Table Container — Apple Minimalist Card */}
      <div className="bg-white rounded-[24px] shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-black/[0.06] p-5 sm:p-6 space-y-6">
        {/* Search and Category Filter Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Search bar */}
          <div className="w-full md:w-80">
            <Input
              placeholder="Search expenses, notes, category..."
              prefix={<SearchOutlined className="text-[#86868b]" />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="rounded-full h-10 bg-[#f5f5f7] border-black/[0.06]"
            />
          </div>

          {/* Category Filter Pills — Apple Segmented */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`text-xs px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer ${
                selectedCategory === "ALL"
                  ? "bg-[#1d1d1f] text-white shadow-sm"
                  : "bg-[#f5f5f7] text-[#86868b] hover:text-[#1d1d1f] hover:bg-[#e8e8ed]"
              }`}
            >
              All Categories
            </button>
            {EXPENSE_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setSelectedCategory(cat.value)}
                className={`text-xs px-3.5 py-1.5 rounded-full font-medium transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === cat.value
                    ? "bg-[#0071e3] text-white shadow-sm"
                    : "bg-[#f5f5f7] text-[#86868b] hover:text-[#1d1d1f] hover:bg-[#e8e8ed]"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label.split("&")[0].trim()}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Expenses Table */}
        <Table
          columns={columns}
          dataSource={filteredExpenses}
          rowKey="id"
          pagination={{ pageSize: 12, showSizeChanger: true }}
          loading={loading}
          size="middle"
          className="[&_.ant-table]:!bg-transparent [&_.ant-table-thead_th]:!bg-[#f5f5f7]/60 [&_.ant-table-thead_th]:!text-[#86868b] [&_.ant-table-thead_th]:!font-semibold [&_.ant-table-thead_th]:!text-[11px] [&_.ant-table-tbody_td]:!border-b [&_.ant-table-tbody_td]:!border-black/[0.04] [&_.ant-table-row:hover_td]:!bg-[#f5f5f7]/80"
          summary={(pageData) => {
            const pageTotal = pageData.reduce(
              (sum, row) => sum + (parseFloat(row.amount) || 0),
              0
            );
            return (
              <Table.Summary.Row className="bg-[#f5f5f7]/40 font-semibold">
                <Table.Summary.Cell index={0} colSpan={4}>
                  <div className="flex items-center justify-between px-2">
                    <span className="uppercase text-[11px] tracking-wider text-[#86868b] font-medium">
                      Total for Filtered View ({filteredExpenses.length} records)
                    </span>
                    <span className="text-[11px] text-[#86868b]">Subtotal INR</span>
                  </div>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <span className="text-base text-[#ff3b30] font-semibold font-mono">
                    ₹{pageTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} />
              </Table.Summary.Row>
            );
          }}
        />
      </div>

      {/* Add / Edit Expense Modal */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-semibold text-base text-[#1d1d1f] border-b border-black/[0.06] pb-3">
            <span className="p-1.5 bg-[#0071e3]/10 text-[#0071e3] rounded-full text-xs flex items-center justify-center">
              <FileTextOutlined />
            </span>
            {editingExpense ? "Edit Expense Entry" : "Record New Operational Expense"}
          </div>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
        centered
        width={480}
        className="[&_.ant-modal-content]:!rounded-[24px] [&_.ant-modal-content]:!p-6"
      >
        <Form form={form} layout="vertical" onFinish={handleSave} className="pt-3">
          <Form.Item
            name="expense"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Expense Title / Description *</span>}
            rules={[{ required: true, message: "Please enter description" }]}
          >
            <Input
              placeholder="e.g. 5x New Master Chalks, AC Service, Electricity bill"
              size="large"
              autoFocus
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06]"
            />
          </Form.Item>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="amount"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Amount (₹) *</span>}
              rules={[{ required: true, message: "Please enter amount" }]}
            >
              <InputNumber
                min={0}
                className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]"
                size="large"
                placeholder="0.00"
                prefix={<span className="text-[#86868b] font-medium">₹</span>}
              />
            </Form.Item>

            <Form.Item
              name="category"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Category *</span>}
              rules={[{ required: true }]}
            >
              <Select size="large" className="w-full rounded-xl">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <Option key={cat.value} value={cat.value}>
                    {cat.icon} {cat.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              name="paymentMethod"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Payment Mode *</span>}
              rules={[{ required: true }]}
            >
              <Select size="large" className="w-full rounded-xl">
                <Option value="Cash">
                  <span className="flex items-center gap-1.5"><DollarOutlined className="text-[#34c759]" /> Cash Payout</span>
                </Option>
                <Option value="Online">
                  <span className="flex items-center gap-1.5"><MobileOutlined className="text-[#0071e3]" /> Online / UPI / Bank</span>
                </Option>
              </Select>
            </Form.Item>

            <Form.Item
              name="date"
              label={<span className="font-medium text-xs text-[#1d1d1f]">Date of Expense *</span>}
              rules={[{ required: true }]}
            >
              <DatePicker className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06]" size="large" format="YYYY-MM-DD" />
            </Form.Item>
          </div>

          <Form.Item
            name="notes"
            label={<span className="font-medium text-xs text-[#86868b]">Memo / Receipt Voucher / Vendor</span>}
          >
            <Input.TextArea
              rows={2}
              placeholder="Optional notes: Vendor name, bill voucher number, or remarks"
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06]"
            />
          </Form.Item>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-black/[0.06] mt-4">
            <Button onClick={() => setIsModalOpen(false)} size="large" className="rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06] px-5 text-xs font-medium">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              className="bg-[#0071e3] hover:bg-[#0077ed] font-medium px-6 rounded-full border-none shadow-sm text-xs"
            >
              {editingExpense ? "Save Changes" : "Record Expense"}
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
