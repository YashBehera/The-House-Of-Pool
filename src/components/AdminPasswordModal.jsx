import React, { useState } from "react";
import { Modal, Form, Input, Button } from "antd";
import { LockOutlined, KeyOutlined, SafetyOutlined } from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";

export default function AdminPasswordModal() {
  const {
    isAdminPasswordModalOpen,
    setIsAdminPasswordModalOpen,
    adminActionTitle,
    verifyAdminPassword,
  } = useAuth();

  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const handleFinish = async (values) => {
    setSubmitting(true);
    try {
      const ok = await verifyAdminPassword(values.adminPassword);
      if (ok) {
        form.resetFields();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setIsAdminPasswordModalOpen(false);
  };

  return (
    <Modal
      title={
        <div className="flex items-center gap-2 text-[#1d1d1f] font-semibold text-base border-b border-black/[0.06] pb-3">
          <span className="w-7 h-7 rounded-full bg-[#f5f5f7] text-[#ff9500] flex items-center justify-center text-sm">
            <SafetyOutlined />
          </span>
          <span>Administrator Passcode</span>
        </div>
      }
      open={isAdminPasswordModalOpen}
      onCancel={handleCancel}
      footer={null}
      destroyOnClose
      centered
      width={400}
    >
      <div className="pt-2">
        <div className="bg-[#f5f5f7] border border-black/[0.04] rounded-2xl p-3.5 mb-4 text-xs text-[#1d1d1f] flex items-start gap-2.5">
          <KeyOutlined className="text-[#ff9500] text-sm mt-0.5" />
          <div>
            <div className="font-semibold">{adminActionTitle}</div>
            <div className="text-[11px] text-[#86868b] mt-0.5">
              This action requires venue administrator clearance. Please enter the master admin key.
            </div>
          </div>
        </div>

        <Form form={form} layout="vertical" onFinish={handleFinish}>
          <Form.Item
            name="adminPassword"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Master Admin Password</span>}
            rules={[{ required: true, message: "Please input the admin password!" }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-[#86868b]" />}
              placeholder="Enter passcode"
              size="large"
              autoFocus
              className="rounded-xl"
            />
          </Form.Item>

          <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-black/[0.05]">
            <Button onClick={handleCancel} size="large" className="rounded-full">
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium px-5 h-10 border-none rounded-full shadow-sm text-xs"
            >
              Verify Passcode
            </Button>
          </div>
        </Form>
      </div>
    </Modal>
  );
}
