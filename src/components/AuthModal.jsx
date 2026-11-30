import React, { useState } from "react";
import { Modal, Form, Input, Button, Spin, Avatar } from "antd";
import {
  UserOutlined,
  LockOutlined,
  MailOutlined,
  LogoutOutlined,
  CrownOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  EnvironmentOutlined,
} from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

export default function AuthModal() {
  const {
    user,
    userDetails,
    userRole,
    loading,
    isAuthModalOpen,
    setIsAuthModalOpen,
    login,
    register,
    resetPassword,
    logout,
  } = useAuth();

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const handleFinish = async (values) => {
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(values.email, values.password);
        form.resetFields();
      } else {
        await register({
          email: values.email,
          password: values.password,
          firstName: values.firstName,
          lastName: values.lastName,
        });
        form.resetFields();
      }
    } catch {
      // Caught in context toast
    } finally {
      setSubmitting(false);
    }
  };

  // Quick email filler for quick branch selection
  const fillCredentials = (email) => {
    setMode("login");
    form.setFieldsValue({
      email,
    });
  };

  const handleForgotPassword = async () => {
    const emailVal = form.getFieldValue("email");
    if (!emailVal || !emailVal.trim()) {
      alert("Please enter your email address in the field above to receive a password reset link.");
      return;
    }
    await resetPassword(emailVal.trim());
  };

  const handleCancel = () => {
    form.resetFields();
    setIsAuthModalOpen(false);
  };

  return (
    <Modal
      open={isAuthModalOpen}
      onCancel={handleCancel}
      footer={null}
      width={480}
      centered
      destroyOnClose
      className="apple-auth-modal"
    >
      <div className="py-2">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <Spin size="large" />
            <p className="mt-4 text-[#86868b] font-medium text-xs">Authenticating...</p>
          </div>
        ) : user ? (
          /* Apple Minimalist Signed In Profile View */
          <div className="flex flex-col items-center text-center py-4">
            <div className="relative mb-3">
              <Avatar
                size={80}
                src={userDetails?.photo}
                className="bg-[#0071e3] text-2xl font-semibold text-white shadow-md ring-4 ring-black/[0.04]"
              >
                {(userDetails?.firstName?.[0] || user.email?.[0] || "U").toUpperCase()}
              </Avatar>
              <span className="absolute bottom-1 right-1 bg-[#34c759] w-3.5 h-3.5 rounded-full ring-2 ring-white"></span>
            </div>

            <h3 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
              {userDetails?.firstName || user.displayName || user.email.split("@")[0]}
            </h3>
            <p className="text-xs text-[#86868b] font-mono mt-0.5">{user.email}</p>

            <div className="mt-2.5 flex items-center gap-1.5">
              <span
                className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                  userRole === "admin"
                    ? "bg-[#ff9500]/10 text-[#ff9500] border border-[#ff9500]/20"
                    : "bg-[#0071e3]/10 text-[#0071e3] border border-[#0071e3]/20"
                }`}
              >
                {userRole === "admin" ? <CrownOutlined /> : <SafetyCertificateOutlined />}
                {userRole === "admin" ? "Master Admin" : "Staff Operator"}
              </span>

              {userDetails?.location && (
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#f5f5f7] text-[#1d1d1f] border border-black/[0.06] flex items-center gap-1">
                  <EnvironmentOutlined className="text-[#0071e3]" /> {userDetails.location}
                </span>
              )}
            </div>

            {/* Apple Session Status Card */}
            <div className="w-full bg-[#f5f5f7] p-4 rounded-2xl border border-black/[0.04] text-left text-xs my-6 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">Security Access:</span>
                <span className="font-medium text-[#1d1d1f]">
                  {userRole === "admin" ? "Full Venue Clearance" : "Assigned Branch Access"}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#86868b]">Database Sync:</span>
                <span className="font-medium text-[#34c759] flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34c759] animate-pulse"></span>
                  Active & Connected
                </span>
              </div>
            </div>

            {/* Apple Red Pill Sign Out Button */}
            <Button
              type="primary"
              danger
              icon={<LogoutOutlined />}
              size="large"
              onClick={logout}
              className="w-full max-w-xs font-medium rounded-full h-10 bg-[#ff3b30] hover:bg-[#e03126] border-none shadow-sm text-xs"
            >
              Sign Out from Terminal
            </Button>
          </div>
        ) : (
          /* Apple Minimalist Sign In / Register View */
          <div>
            <div className="text-center mb-5">
              <img
                src={logo}
                alt="House Of Pool"
                className="w-12 h-12 rounded-2xl mx-auto object-cover ring-1 ring-black/[0.08] mb-2.5 shadow-sm"
              />
              <h3 className="text-lg font-semibold text-[#1d1d1f] tracking-tight">
                {mode === "login" ? "Station Login" : "Staff Registration"}
              </h3>
              <p className="text-xs text-[#86868b] mt-0.5">
                {mode === "login"
                  ? "Enter staff credentials to access venue billing & tables"
                  : "Register a new operator profile for this terminal"}
              </p>
            </div>

            {/* Quick Demo Access Pills */}
            {mode === "login" && (
              <div className="mb-4 p-3 rounded-2xl bg-[#f5f5f7] border border-black/[0.04]">
                <div className="text-[10px] uppercase font-semibold text-[#86868b] tracking-wider mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <ThunderboltOutlined className="text-[#ff9500]" /> Fast Account Selector
                  </span>
                  <span className="text-[10px] text-[#86868b] font-normal">Select email</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => fillCredentials("hop@gmail.com")}
                    className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
                  >
                    <CrownOutlined className="text-[#ff9500]" /> Admin (hop@gmail.com)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillCredentials("oldhop@gmail.com")}
                    className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
                  >
                    <EnvironmentOutlined className="text-[#0071e3]" /> Old House (oldhop@gmail.com)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillCredentials("newhop@gmail.com")}
                    className="text-[11px] font-medium bg-white hover:bg-[#e8e8ed] text-[#1d1d1f] px-2.5 py-1 rounded-full border border-black/[0.06] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1"
                  >
                    <EnvironmentOutlined className="text-[#34c759]" /> New House (newhop@gmail.com)
                  </button>
                </div>
              </div>
            )}

            <Form
              form={form}
              layout="vertical"
              onFinish={handleFinish}
              className="space-y-3"
            >
              {mode === "register" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <Form.Item
                    name="firstName"
                    label={<span className="font-medium text-xs text-[#1d1d1f]">First Name</span>}
                    rules={[{ required: true, message: "Required" }]}
                    className="mb-0"
                  >
                    <Input
                      prefix={<UserOutlined className="text-[#86868b]" />}
                      placeholder="John"
                      size="large"
                      className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
                    />
                  </Form.Item>
                  <Form.Item
                    name="lastName"
                    label={<span className="font-medium text-xs text-[#1d1d1f]">Last Name</span>}
                    className="mb-0"
                  >
                    <Input
                      prefix={<UserOutlined className="text-[#86868b]" />}
                      placeholder="Doe"
                      size="large"
                      className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
                    />
                  </Form.Item>
                </div>
              )}

              <Form.Item
                name="email"
                label={<span className="font-medium text-xs text-[#1d1d1f]">Email Address</span>}
                rules={[
                  { required: true, message: "Please enter email" },
                  { type: "email", message: "Invalid email" },
                ]}
                className="mb-0"
              >
                <Input
                  prefix={<MailOutlined className="text-[#86868b]" />}
                  placeholder="e.g. staff@houseofpool.com"
                  size="large"
                  className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
                />
              </Form.Item>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="font-medium text-xs text-[#1d1d1f]">Password</span>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[11px] text-[#0071e3] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Form.Item
                  name="password"
                  rules={[{ required: true, message: "Please enter password" }]}
                  className="mb-1"
                >
                  <Input.Password
                    prefix={<LockOutlined className="text-[#86868b]" />}
                    placeholder="Enter account password"
                    size="large"
                    className="rounded-xl bg-[#f5f5f7] border-black/[0.06] hover:border-black/[0.15] focus:bg-white"
                  />
                </Form.Item>
              </div>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                loading={submitting}
                className="w-full bg-[#0071e3] hover:bg-[#0077ed] font-medium mt-3 h-10 rounded-full border-none shadow-sm text-xs"
              >
                {mode === "login" ? "Sign In to Terminal" : "Register Account"}
              </Button>
            </Form>

            <div className="mt-4 text-center">
              {mode === "login" ? (
                <p className="text-xs text-[#86868b]">
                  Need new staff access?{" "}
                  <button
                    type="button"
                    className="text-[#0071e3] font-medium hover:underline cursor-pointer"
                    onClick={() => setMode("register")}
                  >
                    Register here
                  </button>
                </p>
              ) : (
                <p className="text-xs text-[#86868b]">
                  Already have access?{" "}
                  <button
                    type="button"
                    className="text-[#0071e3] font-medium hover:underline cursor-pointer"
                    onClick={() => setMode("login")}
                  >
                    Sign In
                  </button>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
