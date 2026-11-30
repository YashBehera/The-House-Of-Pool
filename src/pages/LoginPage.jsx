import React, { useState } from "react";
import { Form, Input, Button, Typography } from "antd";
import {
  MailOutlined,
  LockOutlined,
  LoginOutlined,
  CrownOutlined,
  EnvironmentOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

export default function LoginPage() {
  const { login, resetPassword } = useAuth();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleFinish = async (values) => {
    setLoading(true);
    setErrorMessage("");
    try {
      await login(values.email, values.password);
    } catch (err) {
      setErrorMessage(
        err?.message || "Invalid credentials. Please verify your email and password."
      );
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (email) => {
    form.setFieldsValue({ email });
    setErrorMessage("");
  };

  const handleForgotPassword = async () => {
    const email = form.getFieldValue("email");
    if (!email || !email.trim()) {
      setErrorMessage("Please enter your email above to receive a password reset link.");
      return;
    }
    try {
      await resetPassword(email.trim());
      setErrorMessage("");
    } catch (err) {
      setErrorMessage(err?.message || "Failed to send reset email");
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col justify-center items-center p-4 sm:p-6 select-none font-sans">
      {/* Centered Apple Minimalist Auth Card */}
      <div className="w-full max-w-[420px] bg-white rounded-[28px] p-6 sm:p-8 shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-black/[0.06] text-center">
        {/* Brand Logo & Heading */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-16 h-16 rounded-[20px] bg-[#f5f5f7] border border-black/[0.04] p-2 flex items-center justify-center shadow-xs mb-3.5">
            <img src={logo} alt="The House Of Pool" className="w-12 h-12 object-contain" />
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#1d1d1f] tracking-tight">
            The House Of Pool
          </h1>
          <p className="text-xs text-[#86868b] mt-1 font-normal">
            Venue Operations & Billing Portal
          </p>
          <span className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full bg-[#0071e3]/10 text-[#0071e3] text-[11px] font-medium border border-[#0071e3]/20">
            <SafetyCertificateOutlined /> Operator Sign-In Required
          </span>
        </div>

        {/* Quick Branch Credentials Preset Selector */}
        <div className="bg-[#f5f5f7] p-3 rounded-2xl border border-black/[0.04] mb-5 text-left">
          <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider mb-2">
            Quick Branch Selector
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => fillCredentials("hop@gmail.com")}
              className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
            >
              <CrownOutlined className="text-[#ff9500]" /> Admin
            </button>
            <button
              type="button"
              onClick={() => fillCredentials("oldhop@gmail.com")}
              className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
            >
              <EnvironmentOutlined className="text-[#0071e3]" /> Old House
            </button>
            <button
              type="button"
              onClick={() => fillCredentials("newhop@gmail.com")}
              className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
            >
              <EnvironmentOutlined className="text-[#34c759]" /> New House
            </button>
          </div>
        </div>

        {/* Error Alert if any */}
        {errorMessage && (
          <div className="bg-[#ff3b30]/10 border border-[#ff3b30]/20 text-[#ff3b30] text-xs p-3 rounded-xl mb-4 text-left font-medium">
            {errorMessage}
          </div>
        )}

        {/* Login Form */}
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          className="space-y-3.5 text-left"
          requiredMark={false}
        >
          <Form.Item
            name="email"
            label={<span className="font-medium text-xs text-[#1d1d1f]">Operator Email</span>}
            rules={[
              { required: true, message: "Please enter your email" },
              { type: "email", message: "Please enter a valid email address" },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-[#86868b] mr-1" />}
              placeholder="e.g. hop@gmail.com"
              size="large"
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-[#0071e3] focus:border-[#0071e3]"
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={
              <div className="w-full flex justify-between items-center">
                <span className="font-medium text-xs text-[#1d1d1f]">Password</span>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[11px] text-[#0071e3] hover:underline cursor-pointer font-medium"
                >
                  Forgot?
                </button>
              </div>
            }
            rules={[{ required: true, message: "Please enter your password" }]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-[#86868b] mr-1" />}
              placeholder="••••••••"
              size="large"
              className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-[#0071e3] focus:border-[#0071e3]"
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            icon={<LoginOutlined />}
            size="large"
            className="w-full h-11 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium rounded-full border-none shadow-sm text-sm mt-2"
          >
            Sign In to Venue Portal
          </Button>
        </Form>
      </div>

      {/* Footer Branding */}
      <p className="text-[11px] text-[#86868b] text-center mt-6">
        The House Of Pool • Secure Point of Sale & Table Management
      </p>
    </div>
  );
}

