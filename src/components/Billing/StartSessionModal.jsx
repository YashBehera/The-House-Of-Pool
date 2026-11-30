import React, { useEffect, useState } from "react";
import { Modal, Form, Input, Button, TimePicker, AutoComplete } from "antd";
import {
  UserOutlined,
  PhoneOutlined,
  ClockCircleOutlined,
  PlayCircleOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

export default function StartSessionModal({
  isOpen,
  onClose,
  tableName,
  rate,
  size,
  regularCustomers = [],
  onStartSession,
}) {
  const [form] = Form.useForm();
  const [quickTimePreset, setQuickTimePreset] = useState("now");

  useEffect(() => {
    if (isOpen) {
      setQuickTimePreset("now");
      form.setFieldsValue({
        name: "",
        phone: "",
        startTime: dayjs(),
      });
    }
  }, [isOpen, form]);

  // Quick time preset picker
  const handlePresetClick = (preset) => {
    setQuickTimePreset(preset);
    if (preset === "now") {
      form.setFieldsValue({ startTime: dayjs() });
    } else if (preset === "5min") {
      form.setFieldsValue({ startTime: dayjs().subtract(5, "minute") });
    } else if (preset === "10min") {
      form.setFieldsValue({ startTime: dayjs().subtract(10, "minute") });
    } else if (preset === "15min") {
      form.setFieldsValue({ startTime: dayjs().subtract(15, "minute") });
    }
  };

  // Regular customer autocomplete options
  const customerOptions = regularCustomers.map((cust) => ({
    value: cust.name,
    label: (
      <div className="flex justify-between items-center py-1">
        <span className="font-medium text-[#1d1d1f] text-xs">{cust.name}</span>
        <span className="font-mono text-[#86868b] text-[11px]">{cust.phone || ""}</span>
      </div>
    ),
    phone: cust.phone,
  }));

  const handleSelectCustomer = (val, option) => {
    form.setFieldsValue({
      name: val,
      phone: option.phone || "",
    });
  };

  const handleFinish = (values) => {
    const timeObj = values.startTime || dayjs();
    const formattedTime = timeObj.format("HH:mm");

    onStartSession({
      table: tableName,
      name: values.name.trim(),
      phone: values.phone ? values.phone.trim() : "",
      startTimeString: formattedTime,
      startTimeObj: timeObj.toDate(),
    });

    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={
        <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-full bg-[#0071e3]/10 flex items-center justify-center text-xs">
              <TrophyOutlined className="text-[#0071e3]" />
            </span>
            <span className="font-semibold text-base text-[#1d1d1f] tracking-tight">
              Start Session — {tableName}
            </span>
          </div>
          {size ? (
            <span className="text-xs text-[#86868b] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full font-medium">
              {size} Table {rate ? `• ₹${rate}/h` : ""}
            </span>
          ) : rate ? (
            <span className="text-xs font-mono text-[#0071e3] bg-[#f5f5f7] px-2.5 py-0.5 rounded-full font-medium">
              ₹{rate}/m
            </span>
          ) : null}
        </div>
      }
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      centered
      width={460}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        className="pt-4 space-y-3"
      >
        {/* Customer Name with Autocomplete */}
        <Form.Item
          name="name"
          label={<span className="font-medium text-xs text-[#1d1d1f]">Customer Name</span>}
          rules={[{ required: true, message: "Please enter or select customer name" }]}
          className="mb-3"
        >
          <AutoComplete
            options={customerOptions}
            onSelect={handleSelectCustomer}
            filterOption={(inputValue, option) =>
              option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
            }
          >
            <Input
              prefix={<UserOutlined className="text-[#86868b]" />}
              placeholder="Enter name or search regular customers..."
              size="large"
              autoFocus
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
            />
          </AutoComplete>
        </Form.Item>

        {/* Mobile Number */}
        <Form.Item
          name="phone"
          label={<span className="font-medium text-xs text-[#1d1d1f]">Mobile Phone (Optional)</span>}
          className="mb-3"
        >
          <Input
            prefix={<PhoneOutlined className="text-[#86868b]" />}
            placeholder="e.g. 9876543210"
            size="large"
            className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
          />
        </Form.Item>

        {/* Start Time Presets — Apple Segment Pill */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-medium text-xs text-[#1d1d1f]">Start Time Preset</span>
            <span className="text-[11px] text-[#86868b] flex items-center gap-1">
              <ThunderboltOutlined className="text-[#ff9500]" /> Fast Preset
            </span>
          </div>
          <div className="bg-[#f5f5f7] p-1 rounded-full flex gap-1 border border-black/[0.04]">
            {[
              { id: "now", label: "Right Now" },
              { id: "5min", label: "-5 min" },
              { id: "10min", label: "-10 min" },
              { id: "15min", label: "-15 min" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetClick(p.id)}
                className={`flex-1 py-1 text-xs rounded-full transition-all cursor-pointer ${
                  quickTimePreset === p.id
                    ? "bg-[#1d1d1f] text-white font-medium shadow-sm"
                    : "text-[#86868b] hover:text-[#1d1d1f]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Start Time Picker */}
        <Form.Item
          name="startTime"
          label={<span className="font-medium text-xs text-[#1d1d1f]">Confirmed Start Time</span>}
          rules={[{ required: true, message: "Start time is required" }]}
          className="mb-4"
        >
          <TimePicker
            use12Hours
            format="h:mm a"
            size="large"
            className="w-full rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
            prefix={<ClockCircleOutlined className="text-[#86868b]" />}
          />
        </Form.Item>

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
            icon={<PlayCircleOutlined />}
            className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium px-6 rounded-full border-none shadow-sm text-xs flex items-center gap-1.5"
          >
            Start Session
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
