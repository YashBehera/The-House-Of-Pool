import React, { useState, useMemo } from "react";
import { Popover, Button, Badge, Input } from "antd";
import {
  ShoppingCartOutlined,
  PlusOutlined,
  MinusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { DEFAULT_ITEM_PRICES } from "../../config/locations";

export default function FoodOrderDropdown({
  recordId,
  orderedItems = [],
  inventoryStock = {},
  inventoryPrices = {},
  onAddItem,
  onRemoveItem,
  children,
}) {
  const [searchQuery, setSearchQuery] = useState("");

  // Count items ordered in this record
  const itemCounts = (orderedItems || []).reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});

  const totalOrderedCount = orderedItems.length;

  // Unify all available items across inventoryStock, inventoryPrices, and DEFAULT_ITEM_PRICES
  // with a stable, deterministic sort so items NEVER shuffle when quantities change!
  const availableItems = useMemo(() => {
    const allKeys = new Set([
      ...Object.keys(DEFAULT_ITEM_PRICES),
      ...Object.keys(inventoryStock || {}),
      ...Object.keys(inventoryPrices || {}),
    ]);
    
    // Fixed canonical order for standard lounge items, followed by alphabetically sorted custom inventory
    const defaultKeys = Object.keys(DEFAULT_ITEM_PRICES);
    const sortedList = Array.from(allKeys)
      .filter(Boolean)
      .sort((a, b) => {
        const idxA = defaultKeys.indexOf(a);
        const idxB = defaultKeys.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b);
      });

    if (!searchQuery.trim()) return sortedList;
    const q = searchQuery.toLowerCase();
    return sortedList.filter((item) => item.toLowerCase().includes(q));
  }, [inventoryStock, inventoryPrices, searchQuery]);

  // Compute total basket value
  const totalBasketValue = (orderedItems || []).reduce((sum, it) => {
    const stockInfo = inventoryStock[it] || {};
    const price =
      inventoryPrices[it] !== undefined
        ? inventoryPrices[it]
        : stockInfo.price !== undefined
        ? stockInfo.price
        : DEFAULT_ITEM_PRICES[it] || 0;
    return sum + price;
  }, 0);

  const getItemEmoji = (item) => {
    const lower = item.toLowerCase();
    if (lower.includes("lays") || lower.includes("chips")) return "🍟";
    if (lower.includes("tin") || lower.includes("coke") || lower.includes("drink")) return "🥤";
    if (lower.includes("kitkat") || lower.includes("choco")) return "🍫";
    if (lower.includes("water")) return "💧";
    return "🍿";
  };

  const content = (
    <div className="w-84 max-h-[420px] flex flex-col p-1 select-none font-sans">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-black/[0.06]">
        <div className="flex items-center gap-1.5">
          <span className="w-6 h-6 rounded-full bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center text-xs">
            <ShoppingCartOutlined />
          </span>
          <span className="font-semibold text-xs text-[#1d1d1f] tracking-tight">
            Add Snacks & Drinks
          </span>
        </div>
        <Badge
          count={totalOrderedCount}
          overflowCount={99}
          className="site-badge-count-4"
        />
      </div>

      {/* Instant Search Bar */}
      <div className="mb-2">
        <Input
          size="small"
          placeholder="Search inventory items..."
          prefix={<SearchOutlined className="text-[#86868b] text-xs mr-1" />}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          allowClear
          className="rounded-lg bg-[#f5f5f7] border-black/[0.06] text-xs"
        />
      </div>

      {/* Items Scrollable List */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[260px] no-scrollbar">
        {availableItems.length === 0 ? (
          <div className="text-center py-6 text-xs text-[#86868b]">
            No matching items in inventory stock
          </div>
        ) : (
          availableItems.map((item) => {
            const stockInfo = inventoryStock[item] || {};
            const price =
              inventoryPrices[item] !== undefined
                ? inventoryPrices[item]
                : stockInfo.price !== undefined
                ? stockInfo.price
                : DEFAULT_ITEM_PRICES[item] || 0;

            const availableQty =
              stockInfo.available !== undefined
                ? stockInfo.available
                : stockInfo.initial !== undefined
                ? stockInfo.initial
                : 99;

            const count = itemCounts[item] || 0;

            return (
              <div
                key={item}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                  count > 0
                    ? "bg-[#0071e3]/5 border-[#0071e3]/25"
                    : "bg-white hover:bg-[#f5f5f7] border-black/[0.06]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl flex-shrink-0">{getItemEmoji(item)}</span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-semibold text-xs text-[#1d1d1f] truncate">
                      {item}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs font-semibold text-[#0071e3] font-mono">
                        ₹{price}
                      </span>
                      <span
                        className={`text-[10px] font-medium px-1.5 py-0.2 rounded-full border ${
                          availableQty > 5
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : availableQty > 0
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-[#f5f5f7] text-[#86868b] border-black/[0.06]"
                        }`}
                      >
                        {availableQty > 0 ? `${availableQty} in stock` : "Available"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Counter Stepper with Apple Circle Buttons */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <Button
                    size="small"
                    shape="circle"
                    icon={<MinusOutlined className="text-[10px]" />}
                    disabled={count <= 0}
                    onClick={() => onRemoveItem(recordId, item)}
                    className="flex items-center justify-center h-6 w-6 text-[#1d1d1f] hover:text-[#ff3b30] hover:border-rose-400 bg-[#f5f5f7] border-black/[0.06]"
                  />
                  <span className="w-5 text-center text-xs font-semibold text-[#1d1d1f] font-mono">
                    {count}
                  </span>
                  <Button
                    size="small"
                    shape="circle"
                    type="primary"
                    icon={<PlusOutlined className="text-[10px]" />}
                    onClick={() => onAddItem(recordId, item)}
                    className="flex items-center justify-center h-6 w-6 bg-[#0071e3] hover:bg-[#0077ed] border-none shadow-sm cursor-pointer"
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Subtotal */}
      {totalOrderedCount > 0 && (
        <div className="mt-2.5 pt-2 border-t border-black/[0.06] flex items-center justify-between text-xs">
          <span className="text-[#86868b] font-medium">
            Tray Total ({totalOrderedCount} items):
          </span>
          <span className="font-semibold text-[#0071e3] font-mono text-sm">
            ₹{totalBasketValue}
          </span>
        </div>
      )}
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottom"
      overlayClassName="food-order-popover [&_.ant-popover-inner]:!rounded-2xl [&_.ant-popover-inner]:!p-3 [&_.ant-popover-inner]:!shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
    >
      {children || (
        <Button
          size="small"
          icon={<ShoppingCartOutlined />}
          className="flex items-center gap-1.5 text-xs font-medium rounded-full bg-[#f5f5f7] hover:bg-[#e8e8ed] text-[#1d1d1f] border-black/[0.06]"
        >
          <span>Snacks</span>
          {totalOrderedCount > 0 && (
            <span className="bg-[#0071e3] text-white rounded-full px-1.5 py-0.2 text-[10px] font-semibold font-mono">
              {totalOrderedCount}
            </span>
          )}
        </Button>
      )}
    </Popover>
  );
}
