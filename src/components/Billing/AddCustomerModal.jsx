import React from "react";
import { Modal, Form, Input, InputNumber, Button } from "antd";
import {
  UserOutlined,
  PhoneOutlined,
  DollarOutlined,
  UsergroupAddOutlined,
} from "@ant-design/icons";

export default function AddCustomerModal({
  isOpen,
  onClose,
  onAddCustomer,
}) {
  const [form] = Form.useForm();

  const handleFinish = (values) => {
    onAddCustomer({
      name: values.name.trim(),
      phone: values.phone ? values.phone.trim() : "",
      dues: Math.round(parseFloat(values.dues) || 0),
    });

    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-2 font-extrabold text-lg text-slate-900 border-b pb-3">
          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">
            <UsergroupAddOutlined />
          </span>
          <span>Add Regular Customer</span>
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
        className="pt-3"
      >
        <p className="text-xs text-slate-500 mb-4">
          Regular customers have personalized accounts to maintain running dues and tab history.
        </p>

        <Form.Item
          name="name"
          label={<span className="font-bold text-xs text-slate-700">Customer Full Name</span>}
          rules={[{ required: true, message: "Please enter customer name" }]}
        >
          <Input
            prefix={<UserOutlined className="text-gray-400" />}
            placeholder="e.g. Aman Sharma"
            size="large"
            autoFocus
          />
        </Form.Item>

        <Form.Item
          name="phone"
          label={<span className="font-bold text-xs text-slate-700">Mobile Number (WhatsApp)</span>}
          rules={[{ required: true, message: "Please enter mobile number" }]}
        >
          <Input
            prefix={<PhoneOutlined className="text-gray-400" />}
            placeholder="e.g. 9876543210"
            size="large"
          />
        </Form.Item>

        <Form.Item
          name="dues"
          label={<span className="font-bold text-xs text-slate-700">Opening Balance / Dues (₹)</span>}
          initialValue={0}
        >
          <InputNumber
            min={0}
            className="w-full"
            size="large"
            prefix={<DollarOutlined className="text-amber-500" />}
            placeholder="0"
          />
        </Form.Item>

        <div className="flex justify-end gap-2 pt-3 border-t mt-4">
          <Button onClick={onClose} size="large">
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            className="bg-blue-600 font-bold px-6 border-none shadow-glow-blue"
          >
            Create Customer Profile
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
