import React, { useEffect } from "react";
import { Modal, Form, Input, InputNumber, Button, DatePicker } from "antd";
import {
  UserOutlined,
  PhoneOutlined,
  DollarOutlined,
  CalendarOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

export default function TurfReservationModal({
  isOpen,
  onClose,
  editingReservation = null,
  onSaveReservation,
}) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (isOpen) {
      if (editingReservation) {
        form.setFieldsValue({
          name: editingReservation.name || "",
          phone: editingReservation.phone || "",
          startTime: editingReservation.startTime ? dayjs(editingReservation.startTime) : dayjs(),
          endTime: editingReservation.endTime ? dayjs(editingReservation.endTime) : dayjs().add(1, "hour"),
          cashAdvance: editingReservation.cashAdvance || 0,
          onlineAdvance: editingReservation.onlineAdvance || 0,
        });
      } else {
        form.setFieldsValue({
          name: "",
          phone: "",
          startTime: dayjs(),
          endTime: dayjs().add(1, "hour"),
          cashAdvance: 0,
          onlineAdvance: 0,
        });
      }
    }
  }, [isOpen, editingReservation, form]);

  const handleFinish = (values) => {
    const cashAdvance = parseFloat(values.cashAdvance) || 0;
    const onlineAdvance = parseFloat(values.onlineAdvance) || 0;

    onSaveReservation({
      id: editingReservation ? editingReservation.id : undefined,
      name: values.name.trim(),
      phone: values.phone ? values.phone.trim() : "",
      startTime: values.startTime.toDate(),
      endTime: values.endTime.toDate(),
      cashAdvance: Math.round(cashAdvance),
      onlineAdvance: Math.round(onlineAdvance),
      advancePayment: Math.round(cashAdvance + onlineAdvance),
    });

    onClose();
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-2 font-extrabold text-lg text-slate-900 border-b pb-3">
          <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm">
            <SafetyCertificateOutlined />
          </span>
          <span>{editingReservation ? "Edit Turf Slot Booking" : "Reserve Turf Slot (Advance Booking)"}</span>
        </div>
      }
      open={isOpen}
      onCancel={onClose}
      footer={null}
      destroyOnClose
      centered
      width={520}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        className="pt-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="name"
            label={<span className="font-bold text-xs text-slate-700">Team / Booker Name</span>}
            rules={[{ required: true, message: "Required" }]}
          >
            <Input prefix={<UserOutlined className="text-gray-400" />} placeholder="e.g. Thunder FC" />
          </Form.Item>

          <Form.Item
            name="phone"
            label={<span className="font-bold text-xs text-slate-700">Contact Number</span>}
            rules={[{ required: true, message: "Required" }]}
          >
            <Input prefix={<PhoneOutlined className="text-gray-400" />} placeholder="e.g. 9876543210" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-200 mb-3">
          <Form.Item
            name="startTime"
            label={<span className="font-bold text-xs text-emerald-900">Slot Start Time</span>}
            rules={[{ required: true }]}
            className="mb-0"
          >
            <DatePicker showTime format="YYYY-MM-DD hh:mm A" className="w-full" />
          </Form.Item>

          <Form.Item
            name="endTime"
            label={<span className="font-bold text-xs text-emerald-900">Slot End Time</span>}
            rules={[{ required: true }]}
            className="mb-0"
          >
            <DatePicker showTime format="YYYY-MM-DD hh:mm A" className="w-full" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Form.Item
            name="cashAdvance"
            label={<span className="font-bold text-xs text-slate-700">Cash Advance Paid (₹)</span>}
          >
            <InputNumber
              min={0}
              className="w-full"
              size="large"
              prefix={<DollarOutlined className="text-emerald-500" />}
              placeholder="0"
            />
          </Form.Item>

          <Form.Item
            name="onlineAdvance"
            label={<span className="font-bold text-xs text-slate-700">Online Advance Paid (₹)</span>}
          >
            <InputNumber
              min={0}
              className="w-full"
              size="large"
              prefix={<DollarOutlined className="text-blue-500" />}
              placeholder="0"
            />
          </Form.Item>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t mt-4">
          <Button onClick={onClose} size="large">
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            className="bg-emerald-600 hover:bg-emerald-500 font-bold px-6 border-none shadow-glow-emerald"
          >
            {editingReservation ? "Update Reservation" : "Confirm Turf Booking"}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
