import React from "react";
import { Modal, Table, Button } from "antd";
import { ShoppingCartOutlined, CloseOutlined } from "@ant-design/icons";

export default function ViewFoodModal({
  isOpen,
  onClose,
  orderedItems = [],
  inventoryPrices = {},
  tableName = "Table",
}) {
  const itemCounts = (orderedItems || []).reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});

  const getItemEmoji = (item) => {
    const lower = item.toLowerCase();
    if (lower.includes("lays") || lower.includes("chips")) return "🍟";
    if (lower.includes("tin") || lower.includes("coke") || lower.includes("drink")) return "🥤";
    if (lower.includes("kitkat") || lower.includes("choco")) return "🍫";
    if (lower.includes("water")) return "💧";
    return "🍿";
  };

  const dataSource = Object.entries(itemCounts).map(([item, qty]) => {
    const unitPrice = inventoryPrices[item] || 0;
    return {
      key: item,
      name: item,
      quantity: qty,
      unitPrice,
      total: unitPrice * qty,
    };
  });

  const grandTotal = dataSource.reduce((sum, row) => sum + row.total, 0);

  const columns = [
    {
      title: "Item Description",
      dataIndex: "name",
      key: "name",
      render: (text) => (
        <div className="flex items-center gap-2">
          <span className="text-base">{getItemEmoji(text)}</span>
          <span className="font-bold text-slate-800 text-xs">{text}</span>
        </div>
      ),
    },
    {
      title: "Quantity",
      dataIndex: "quantity",
      key: "quantity",
      align: "center",
      render: (qty) => (
        <span className="bg-blue-50 text-blue-700 font-extrabold px-2.5 py-0.5 rounded-full text-xs border border-blue-200">
          {qty}
        </span>
      ),
    },
    {
      title: "Unit Rate",
      dataIndex: "unitPrice",
      key: "unitPrice",
      align: "right",
      render: (price) => <span className="font-mono text-slate-600">₹{price}</span>,
    },
    {
      title: "Subtotal",
      dataIndex: "total",
      key: "total",
      align: "right",
      render: (tot) => <span className="font-extrabold text-slate-900 font-mono">₹{tot}</span>,
    },
  ];

  return (
    <Modal
      title={
        <div className="flex items-center gap-2 font-extrabold text-lg text-slate-900 border-b pb-3">
          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">
            <ShoppingCartOutlined />
          </span>
          <span>Ordered Snacks & Drinks — {tableName}</span>
        </div>
      }
      open={isOpen}
      onCancel={onClose}
      footer={
        <div className="flex justify-end pt-2">
          <Button onClick={onClose} size="middle" className="font-semibold">
            Close
          </Button>
        </div>
      }
      destroyOnClose
      centered
      width={520}
    >
      <div className="pt-3">
        <Table
          columns={columns}
          dataSource={dataSource}
          pagination={false}
          size="middle"
          bordered
          summary={() => (
            <Table.Summary.Row className="bg-slate-50 font-bold">
              <Table.Summary.Cell index={0} colSpan={3}>
                <span className="text-slate-800 font-bold uppercase tracking-wider text-xs">
                  Snacks Total
                </span>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">
                <span className="text-base text-blue-600 font-extrabold font-mono">
                  ₹{grandTotal}
                </span>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </div>
    </Modal>
  );
}
