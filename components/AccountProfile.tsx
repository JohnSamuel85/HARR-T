"use client";

import { useState, useEffect, useMemo, RefObject, useSyncExternalStore, memo } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { ProfileThemeRow } from "./CustomerThemeToggle";
import {
  StoreSettings,
  Order,
  SupportTicket,
  SupportMessage,
  ReferralSummary,
} from "@/lib/types";
import {
  IOS_SPRING,
  IOS_SHEET_SPRING,
  IOS_PAGE_TRANSITION,
} from "@/lib/motion";
import VeggieLoader from "./VeggieLoader";
import {
  IconMandiBasket,
  IconSupportHeadset,
  IconDoorstepPin,
  IconGiftPack,
  IconFreshShield,
  IconChevronLeft,
  IconChevronRight,
  IconCouponTag,
  IconSoundWave,
  IconSignIn,
  IconSignOut,
  IconSendPaper,
  IconCopyDoc,
  IconCheck,
  IconShareNode,
  IconAlertCircle,
  IconGpsTarget,
  IconClose,
  IconSpinner,
  IconGuideDoc,
} from "./PrepitIcons";

type ActiveSheet = "none" | "support" | "address" | "rewards";

const subscribeNoop = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

function AccountProfile({
  user,
  settings,
  customerName,
  onChangeCustomerName,
  customerPhone,
  onChangeCustomerPhone,
  flatAddress,
  onChangeFlatAddress,
  landmark,
  onChangeLandmark,
  gpsStatus,
  gpsMessage,
  gpsCoords,
  onDetectLocation,
  muted,
  onToggleMuted,
  onSignOut,
  onNavigateHome,
  onNavigateOrders,
  freeMin,
  referralPercent,
  referralSummary,
  copiedCode,
  onCopyReferralCode,
  onShareReferralWhatsApp,
  referralInput,
  onChangeReferralInput,
  onApplyReferralCode,
  applyingReferral,
  referralFeedback,
  tickets,
  loadingTickets,
  activeTicket,
  onSelectTicket,
  onClearActiveTicket,
  onEndChat,
  ticketMessages,
  loadingMessages,
  chatBottomRef,
  chatReplyText,
  onChangeChatReplyText,
  onSendCustomerReply,
  sendingReply,
  issueCategories,
  newIssueType,
  onChangeNewIssueType,
  userOrders,
  newTicketOrderId,
  onChangeNewTicketOrderId,
  newTicketMessage,
  onChangeNewTicketMessage,
  onCreateComplaint,
  creatingTicket,
  supportOpenSignal,
  onResetSupportSignal,
}: {
  user: User | null;
  settings: StoreSettings;
  customerName: string;
  onChangeCustomerName: (v: string) => void;
  customerPhone: string;
  onChangeCustomerPhone: (v: string) => void;
  flatAddress: string;
  onChangeFlatAddress: (v: string) => void;
  landmark: string;
  onChangeLandmark: (v: string) => void;
  gpsStatus: "idle" | "loading" | "ok" | "out_of_range" | "error";
  gpsMessage: string;
  gpsCoords: { lat: number; lng: number } | null;
  onDetectLocation: () => void;
  muted: boolean;
  onToggleMuted: () => void;
  onSignOut: () => void;
  onNavigateHome: () => void;
  onNavigateOrders: () => void;
  freeMin: number;
  referralPercent: number;
  referralSummary: ReferralSummary | null;
  copiedCode: boolean;
  onCopyReferralCode: () => void;
  onShareReferralWhatsApp: () => void;
  referralInput: string;
  onChangeReferralInput: (v: string) => void;
  onApplyReferralCode: () => void;
  applyingReferral: boolean;
  referralFeedback: { type: "ok" | "err"; text: string } | null;
  tickets: SupportTicket[];
  loadingTickets: boolean;
  activeTicket: SupportTicket | null;
  onSelectTicket: (ticket: SupportTicket) => void;
  onClearActiveTicket: () => void;
  onEndChat: (ticket: SupportTicket) => void;
  ticketMessages: SupportMessage[];
  loadingMessages: boolean;
  chatBottomRef: RefObject<HTMLDivElement | null>;
  chatReplyText: string;
  onChangeChatReplyText: (v: string) => void;
  onSendCustomerReply: (e: React.FormEvent) => void;
  sendingReply: boolean;
  issueCategories: string[];
  newIssueType: string;
  onChangeNewIssueType: (v: string) => void;
  userOrders: Order[];
  newTicketOrderId: string;
  onChangeNewTicketOrderId: (v: string) => void;
  newTicketMessage: string;
  onChangeNewTicketMessage: (v: string) => void;
  onCreateComplaint: (e: React.FormEvent) => void;
  creatingTicket: boolean;
  supportOpenSignal: number;
  onResetSupportSignal: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const isClient = useSyncExternalStore(subscribeNoop, getIsClient, getIsServer);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>("none");
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressSavedToast, setAddressSavedToast] = useState(false);

  useEffect(() => {
    if (activeSheet === "none") return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [activeSheet]);

  useEffect(() => {
    if (supportOpenSignal > 0 && user) {
      setActiveSheet("support");
      onResetSupportSignal();
    }
  }, [supportOpenSignal, user, onResetSupportSignal]);

  const openTicketsCount = useMemo(
    () => tickets.filter((t) => t.status !== "Resolved").length,
    [tickets]
  );

  const availableCoupons = referralSummary?.available_referral_discounts ?? 0;

  const displayName =
    customerName.trim() ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Customer";

  const handleSaveAddressProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingAddress(true);
    try {
      const { error } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          full_name: customerName.trim() || displayName,
          phone: customerPhone.trim() || null,
          flat_address: flatAddress.trim() || null,
          landmark: landmark.trim() || null,
          gps_lat: gpsCoords?.lat ?? null,
          gps_lng: gpsCoords?.lng ?? null,
        },
        { onConflict: "id" }
      );
      if (error) throw error;
      setAddressSavedToast(true);
      setTimeout(() => {
        setAddressSavedToast(false);
        setActiveSheet("none");
      }, 900);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not save address.");
    } finally {
      setSavingAddress(false);
    }
  };

  if (!user) {
    return (
      <main className="max-w-2xl mx-auto px-4 pt-5">
        <div className="bg-white rounded-[28px] border border-[#E6E2D8] p-8 text-center shadow-[0_12px_30px_-14px_rgba(20,28,24,0.12)]">
          <div className="w-14 h-14 rounded-full bg-[#F1F7F4] text-[#0D4F3C] font-extrabold text-xl flex items-center justify-center mx-auto mb-3 border border-[#D4E7DD]">
            P
          </div>
          <h2 className="font-extrabold text-lg text-[#141C18]">Your Account</h2>
          <p className="text-xs text-[#5C6B63] mt-1 max-w-xs mx-auto leading-relaxed">
            Sign in to view your saved doorstep address, referral rewards, and live support chat.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center gap-1.5 bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xs px-6 py-3 rounded-full shadow-sm"
          >
            <IconSignIn className="w-4 h-4" />
            <span>Login / Sign Up</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-2xl mx-auto px-4 pt-3 pb-10 space-y-5">
      {/* iOS Top Navigation Bar (< Profile) */}
      <div className="flex items-center justify-between">
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={onNavigateHome}
          aria-label="Back to Home"
          className="w-9 h-9 rounded-full bg-white border border-[#E6E2D8] flex items-center justify-center text-[#141C18] shadow-2xs"
        >
          <IconChevronLeft className="w-5 h-5" />
        </motion.button>
        <span className="font-extrabold text-sm text-[#141C18] tracking-tight">
          Profile
        </span>
        <div className="w-9" />
      </div>

      {/* Clean User Identity Block */}
      <div className="flex items-center justify-between gap-4 px-1">
        <div className="min-w-0">
          <h1 className="font-extrabold text-2xl text-[#141C18] tracking-tight truncate">
            {displayName}
          </h1>
          <p className="text-xs font-semibold text-[#5C6B63] mt-0.5 tabular-nums">
            {customerPhone ? `+91 ${customerPhone.replace(/^\+?91/, "")}` : user.email}
          </p>
          {customerPhone && user.email && (
            <p className="text-[11px] text-[#7D8C84] truncate mt-0.5">
              {user.email}
            </p>
          )}
        </div>

        <div className="w-14 h-14 rounded-full bg-[#0D4F3C] text-[#D9F99D] font-extrabold text-xl flex items-center justify-center shrink-0 shadow-[0_8px_20px_-6px_rgba(13,79,60,0.45)] border-2 border-white">
          {displayName.slice(0, 1).toUpperCase()}
        </div>
      </div>

      {/* 2 Primary Quick-Action Cards */}
      <div className="grid grid-cols-2 gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={onNavigateOrders}
          className="bg-white rounded-2xl border border-[#E6E2D8] p-3.5 flex items-center gap-3 text-left shadow-[0_6px_18px_-10px_rgba(20,28,24,0.12)] hover:border-[#0D4F3C]/40 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
            <IconMandiBasket className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-xs text-[#141C18] block">
              Your Orders
            </span>
            <span className="text-[10px] font-semibold text-[#5C6B63]">
              Live prep status
            </span>
          </div>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={IOS_SPRING}
          onClick={() => setActiveSheet("support")}
          className="relative bg-white rounded-2xl border border-[#E6E2D8] p-3.5 flex items-center gap-3 text-left shadow-[0_6px_18px_-10px_rgba(20,28,24,0.12)] hover:border-[#0D4F3C]/40 transition-colors"
        >
          {openTicketsCount > 0 && (
            <span className="absolute top-2.5 right-2.5 bg-[#DC2626] text-white text-[10px] font-extrabold px-1.5 py-0.2 rounded-full tabular-nums">
              {openTicketsCount}
            </span>
          )}
          <div className="w-10 h-10 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
            <IconSupportHeadset className="w-5 h-5" />
          </div>
          <div>
            <span className="font-extrabold text-xs text-[#141C18] block">
              Help &amp; Support
            </span>
            <span className="text-[10px] font-semibold text-[#5C6B63]">
              Chat with kitchen
            </span>
          </div>
        </motion.button>
      </div>

      {/* Slim Rewards & Referral Banner Card */}
      <motion.div
        whileTap={{ scale: 0.985 }}
        onClick={() => setActiveSheet("rewards")}
        className="cursor-pointer prepit-glass-card rounded-[24px] overflow-hidden"
      >
        <div className="bg-gradient-to-r from-[#F1F7F4] via-[#ECFCCB] to-[#F1F7F4] px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0D4F3C]">
              Prepit Rewards
            </span>
            <h2 className="font-extrabold text-base text-[#141C18] mt-0.5">
              {availableCoupons > 0
                ? `${availableCoupons} × ${referralPercent}% Off Coupons Ready`
                : `Invite Friends, Get ${referralPercent}% Off`}
            </h2>
            <p className="text-[11px] font-semibold text-[#5C6B63] mt-0.5">
              Code:{" "}
              <span className="font-mono font-extrabold text-[#0D4F3C]">
                {referralSummary?.referral_code || "..."}
              </span>
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#0D4F3C] text-[#D9F99D] flex items-center justify-center shrink-0 shadow-xs">
            <IconGiftPack className="w-5 h-5" />
          </div>
        </div>

        <div className="px-4 py-2.5 bg-white border-t border-[#F0ECE3] flex items-center justify-between text-xs font-extrabold text-[#141C18]">
          <span>Explore Rewards &amp; Share Code</span>
          <IconChevronRight className="w-4 h-4 text-[#5C6B63]" />
        </div>
      </motion.div>

      {/* Section 1: iOS Inset Grouped List — YOUR INFORMATION */}
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63] px-2 mb-2">
          Your Information
        </p>
        <div className="prepit-glass-card rounded-[24px] divide-y divide-[#F0ECE3] overflow-hidden">
          <button
            type="button"
            onClick={() => setActiveSheet("address")}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
                <IconDoorstepPin className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <span className="font-bold text-sm text-[#141C18] block">
                  Saved address &amp; location
                </span>
                {(flatAddress || gpsMessage) && (
                  <span className="text-[11px] text-[#5C6B63] truncate block">
                    {flatAddress || gpsMessage}
                  </span>
                )}
              </div>
            </div>
            <IconChevronRight className="w-4 h-4 text-[#8A9990] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("support")}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
                <IconSupportHeadset className="w-4 h-4" />
              </span>
              <span className="font-bold text-sm text-[#141C18]">
                Customer support &amp; complaints
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {openTicketsCount > 0 && (
                <span className="text-[10px] font-extrabold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] px-2 py-0.5 rounded-full">
                  {openTicketsCount} Active
                </span>
              )}
              <IconChevronRight className="w-4 h-4 text-[#8A9990]" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet("rewards")}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
                <IconCouponTag className="w-4 h-4" />
              </span>
              <span className="font-bold text-sm text-[#141C18]">
                Refer &amp; earn ({referralPercent}% off)
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {availableCoupons > 0 && (
                <span className="text-[10px] font-extrabold bg-[#ECFCCB] text-[#0D4F3C] px-2 py-0.5 rounded-full">
                  {availableCoupons} Ready
                </span>
              )}
              <IconChevronRight className="w-4 h-4 text-[#8A9990]" />
            </div>
          </button>

          <Link
            href="/about"
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
                <IconFreshShield className="w-4 h-4" />
              </span>
              <span className="font-bold text-sm text-[#141C18]">
                Our kitchen &amp; RO hygiene
              </span>
            </div>
            <IconChevronRight className="w-4 h-4 text-[#8A9990] shrink-0" />
          </Link>
          <ProfileThemeRow />

          <Link
            href="/pricing"
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FBF9F5] transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#0D4F3C] shrink-0">
                <IconGuideDoc className="w-4 h-4" />
              </span>
              <span className="font-bold text-sm text-[#141C18]">
                Rates &amp; net-weight guide
              </span>
            </div>
            <IconChevronRight className="w-4 h-4 text-[#8A9990] shrink-0" />
          </Link>
        </div>
      </div>

      {/* Section 2: iOS Inset Grouped List — PREFERENCES */}
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63] px-2 mb-2">
          Preferences
        </p>
        <div className="prepit-glass-card rounded-[24px] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[#F7F5EF] flex items-center justify-center text-[#141C18] shrink-0">
                <IconSoundWave className="w-4 h-4" />
              </span>
              <div>
                <span className="font-bold text-sm text-[#141C18] block">
                  Kitchen tap &amp; chime sounds
                </span>
                <span className="text-[11px] text-[#5C6B63]">
                  Tactile audio feedback when adding items
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={!muted}
              onClick={onToggleMuted}
              className={`relative w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                !muted ? "bg-[#0D4F3C]" : "bg-[#DCD8CE]"
              }`}
            >
              <motion.span
                layout
                transition={IOS_SPRING}
                className={`block w-6 h-6 rounded-full bg-white shadow-sm ${
                  !muted ? "ml-5" : "ml-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Clean Centered iOS Log Out Action */}
      <div className="pt-2">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={onSignOut}
          className="w-full bg-white hover:bg-red-50/60 border border-[#E6E2D8] rounded-2xl py-3.5 text-sm font-extrabold text-red-600 flex items-center justify-center gap-2 shadow-2xs transition-colors"
        >
          <IconSignOut className="w-4 h-4" />
          <span>Log out</span>
        </motion.button>
      </div>

      {/* iOS Bottom Sheets for Address, Rewards, and Support rendered via Portal to guarantee viewport anchoring */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {activeSheet !== "none" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 flex items-end justify-center bg-[#141C18]/60 backdrop-blur-xs"
              >
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={IOS_SHEET_SPRING}
                  className="bg-[#FBF9F5] w-full max-w-lg rounded-t-[28px] max-h-[90vh] overflow-y-auto overscroll-contain px-5 pt-2.5 pb-7 shadow-2xl border-t border-[#E6E2D8]"
                >
              <div className="w-10 h-1 rounded-full bg-[#DCE3DD] mx-auto mb-3" />

              {/* SHEET 1: SAVED ADDRESS & GPS */}
              {activeSheet === "address" && (
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
                    <div>
                      <h3 className="font-extrabold text-lg text-[#141C18]">
                        Saved Address &amp; GPS
                      </h3>
                      <p className="text-[11px] text-[#5C6B63]">
                        Used automatically for 1-tap doorstep checkout
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSheet("none")}
                      className="p-2 rounded-full bg-white border border-[#DCE3DD] text-[#2D3B34]"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveAddressProfile} className="mt-4 space-y-3">
                    <div className="bg-white rounded-2xl p-3.5 border border-[#E6E2D8] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] font-extrabold text-[#141C18] block">
                          Detected Location
                        </span>
                        <span className="text-xs text-[#5C6B63] truncate block">
                          {gpsStatus === "loading"
                            ? "Detecting exact location..."
                            : gpsMessage || "Not detected yet"}
                        </span>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={onDetectLocation}
                        className="shrink-0 inline-flex items-center gap-1 bg-[#F1F7F4] hover:bg-[#E2EDE7] text-[#0D4F3C] border border-[#CFE3D8] font-extrabold text-xs px-3 py-2 rounded-full"
                      >
                        <IconGpsTarget className="w-3.5 h-3.5" />
                        <span>Update GPS</span>
                      </motion.button>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-extrabold text-[#141C18]">
                          Full Name
                        </label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => onChangeCustomerName(e.target.value)}
                          placeholder="Your Name"
                          className="w-full mt-1 bg-white border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0D4F3C]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-extrabold text-[#141C18]">
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => onChangeCustomerPhone(e.target.value)}
                          placeholder="10-digit mobile"
                          className="w-full mt-1 bg-white border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0D4F3C]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-[#141C18]">
                        Flat / House No., Building Name
                      </label>
                      <input
                        type="text"
                        required
                        value={flatAddress}
                        onChange={(e) => onChangeFlatAddress(e.target.value)}
                        placeholder="e.g., Flat 302, Green View Residency"
                        className="w-full mt-1 bg-white border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-extrabold text-[#141C18]">
                        Nearby Landmark
                      </label>
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => onChangeLandmark(e.target.value)}
                        placeholder="e.g., Near Apollo Pharmacy"
                        className="w-full mt-1 bg-white border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0D4F3C]"
                      />
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={savingAddress}
                      className="w-full mt-2 bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-sm py-3 rounded-2xl flex items-center justify-center gap-2"
                    >
                      {savingAddress ? (
                        <IconSpinner className="w-4 h-4" />
                      ) : addressSavedToast ? (
                        <>
                          <IconCheck className="w-4 h-4" />
                          <span>Address Saved</span>
                        </>
                      ) : (
                        <span>Save Address</span>
                      )}
                    </motion.button>
                  </form>
                </div>
              )}

              {/* SHEET 2: REFERRAL REWARDS */}
              {activeSheet === "rewards" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
                    <div>
                      <h3 className="font-extrabold text-lg text-[#141C18]">
                        Referral Rewards
                      </h3>
                      <p className="text-[11px] text-[#5C6B63]">
                        Share your code to unlock {referralPercent}% off your next order
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSheet("none")}
                      className="p-2 rounded-full bg-white border border-[#DCE3DD] text-[#2D3B34]"
                    >
                      <IconClose className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="bg-[#0D4F3C] text-white rounded-3xl p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#D9F99D] text-[#0D4F3C] px-2.5 py-0.5 rounded-full">
                          Your Invite Code
                        </span>
                        <p className="font-mono text-xl font-extrabold tracking-widest text-white mt-2">
                          {referralSummary?.referral_code || "LOADING..."}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-2xl font-extrabold text-[#D9F99D]">
                          {availableCoupons}
                        </span>
                        <span className="block text-[10px] font-bold text-[#D1FAE5]">
                          Coupons Ready
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={onCopyReferralCode}
                        className="inline-flex items-center justify-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs py-2.5 rounded-xl"
                      >
                        {copiedCode ? (
                          <IconCheck className="w-3.5 h-3.5 text-[#D9F99D]" />
                        ) : (
                          <IconCopyDoc className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode ? "Copied" : "Copy Code"}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={onShareReferralWhatsApp}
                        className="inline-flex items-center justify-center gap-1.5 bg-[#D9F99D] text-[#0D4F3C] font-extrabold text-xs py-2.5 rounded-xl"
                      >
                        <IconShareNode className="w-3.5 h-3.5" />
                        <span>Share WhatsApp</span>
                      </motion.button>
                    </div>

                    <p className="text-[11px] text-[#D1FAE5] mt-3 leading-relaxed">
                      Friends referred:{" "}
                      <strong>{referralSummary?.total_referrals_count ?? 0}</strong> • When a
                      friend completes a ₹{freeMin}+ first order with your code,{" "}
                      {referralPercent}% off applies automatically on your next cart.
                    </p>
                  </div>

                  {!referralSummary?.already_referred && (
                    <div className="bg-white rounded-2xl p-4 border border-[#E6E2D8]">
                      <label className="text-xs font-extrabold text-[#141C18] flex items-center gap-1.5 mb-2">
                        <IconCouponTag className="w-3.5 h-3.5 text-[#0D4F3C]" />
                        <span>Have a friend&apos;s invite code? Apply it before your first order.</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Enter code (e.g., ABCD1234)"
                          value={referralInput}
                          onChange={(e) => onChangeReferralInput(e.target.value.toUpperCase())}
                          className="flex-1 bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider focus:outline-none focus:border-[#0D4F3C]"
                        />
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={onApplyReferralCode}
                          disabled={applyingReferral || !referralInput.trim()}
                          className="bg-[#0D4F3C] disabled:opacity-50 text-[#D9F99D] font-extrabold text-xs px-4 py-2.5 rounded-xl"
                        >
                          {applyingReferral ? "Linking..." : "Apply"}
                        </motion.button>
                      </div>
                      {referralFeedback && (
                        <p
                          className={`mt-2 text-xs font-bold ${
                            referralFeedback.type === "ok"
                              ? "text-[#0D4F3C]"
                              : "text-red-600"
                          }`}
                        >
                          {referralFeedback.text}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SHEET 3: CUSTOMER SUPPORT & LIVE CHAT (CMP-XXXX) */}
              {activeSheet === "support" && (
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[#E6E2D8]">
                    <div>
                      <h3 className="font-extrabold text-lg text-[#141C18]">
                        {activeTicket
                          ? `Chat • ${activeTicket.complaint_code}`
                          : "Help & Support"}
                      </h3>
                      <p className="text-[11px] text-[#5C6B63]">
                        {activeTicket
                          ? `${activeTicket.issue_type} (${
                              activeTicket.status === "Resolved"
                                ? "Closed"
                                : activeTicket.status
                            })`
                          : "Report an issue or chat with our kitchen team"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {activeTicket && (
                        <button
                          type="button"
                          onClick={onClearActiveTicket}
                          className="text-xs font-extrabold bg-[#ECFCCB] text-[#0D4F3C] border border-[#BEF264] px-3 py-1.5 rounded-full"
                        >
                          All Tickets
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveSheet("none")}
                        className="p-2 rounded-full bg-white border border-[#DCE3DD] text-[#2D3B34]"
                      >
                        <IconClose className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    {activeTicket ? (
                      <motion.div
                        key={`sheet-chat-${activeTicket.id}`}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="mt-3"
                      >
                        <div className="h-64 overflow-y-auto bg-white rounded-2xl p-3 border border-[#E6E2D8] space-y-2.5">
                          {loadingMessages ? (
                            <VeggieLoader label="Loading messages..." />
                          ) : ticketMessages.length === 0 ? (
                            <p className="text-xs text-center text-[#5C6B63] py-8">
                              Write a message below to connect with our team.
                            </p>
                          ) : (
                            ticketMessages.map((msg) => {
                              const isMe = msg.sender_role === "customer";
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex flex-col ${
                                    isMe ? "items-end" : "items-start"
                                  }`}
                                >
                                  <span className="text-[10px] font-bold text-[#7D8C84] mb-0.5 px-1">
                                    {isMe ? "You" : `${msg.sender_name} (Prepit)`} •{" "}
                                    {new Date(msg.created_at).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                  <div
                                    className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs font-medium ${
                                      isMe
                                        ? "bg-[#0D4F3C] text-white rounded-br-sm"
                                        : "bg-[#F7F5EF] border border-[#E6E2D8] text-[#141C18] rounded-bl-sm"
                                    }`}
                                  >
                                    {msg.message}
                                  </div>
                                </div>
                              );
                            })
                          )}
                          <div ref={chatBottomRef} />
                        </div>

                        {activeTicket.status === "Resolved" ? (
                          <div className="mt-3 bg-white border border-[#E6E2D8] rounded-2xl p-3.5 text-center space-y-2.5">
                            <p className="text-xs font-extrabold text-[#0D4F3C]">
                              Complaint {activeTicket.complaint_code} is closed.
                            </p>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => {
                                onEndChat(activeTicket);
                                setActiveSheet("none");
                              }}
                              className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs py-2.5 rounded-xl transition-colors"
                            >
                              End Chat
                            </motion.button>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2">
                            <form
                              onSubmit={onSendCustomerReply}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                value={chatReplyText}
                                onChange={(e) => onChangeChatReplyText(e.target.value)}
                                placeholder="Type your reply..."
                                className="flex-1 bg-white border border-[#DCE3DD] rounded-full px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-[#0D4F3C]"
                              />
                              <motion.button
                                type="submit"
                                whileTap={{ scale: 0.92 }}
                                disabled={sendingReply || !chatReplyText.trim()}
                                className="bg-[#0D4F3C] hover:bg-[#093B2C] disabled:bg-zinc-300 text-[#D9F99D] p-2.5 rounded-full"
                              >
                                <IconSendPaper className="w-4 h-4" />
                              </motion.button>
                            </form>

                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  onEndChat(activeTicket);
                                  setActiveSheet("none");
                                }}
                                className="text-[11px] font-extrabold text-[#5C6B63] hover:text-red-600 px-2 py-1 transition-colors"
                              >
                                Issue Solved? Close &amp; End Chat
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="sheet-tickets"
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        transition={IOS_PAGE_TRANSITION}
                        className="mt-3 space-y-4"
                      >
                        <form
                          onSubmit={onCreateComplaint}
                          className="bg-white rounded-2xl p-3.5 border border-[#E6E2D8] space-y-2.5"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#141C18]">
                            <IconAlertCircle className="w-4 h-4 text-[#0D4F3C]" />
                            <span>Raise New Complaint</span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={newIssueType}
                              onChange={(e) => onChangeNewIssueType(e.target.value)}
                              className="bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3 py-2 text-xs font-bold text-[#141C18]"
                            >
                              {issueCategories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>

                            {userOrders.length > 0 && (
                              <select
                                value={newTicketOrderId}
                                onChange={(e) => onChangeNewTicketOrderId(e.target.value)}
                                className="bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3 py-2 text-xs font-bold text-[#141C18]"
                              >
                                <option value="">Select Order (Optional)</option>
                                {userOrders.map((o) => (
                                  <option key={o.id} value={o.id}>
                                    #{o.id.slice(0, 8).toUpperCase()} • ₹{o.total_amount}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          <textarea
                            rows={2}
                            required
                            value={newTicketMessage}
                            onChange={(e) => onChangeNewTicketMessage(e.target.value)}
                            placeholder="Describe the issue so we can resolve it fast..."
                            className="w-full bg-[#FBF9F5] border border-[#DCE3DD] rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-[#0D4F3C]"
                          />

                          <motion.button
                            type="submit"
                            whileTap={{ scale: 0.97 }}
                            disabled={creatingTicket}
                            className="w-full bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] font-extrabold text-xs py-2.5 rounded-xl transition-colors"
                          >
                            {creatingTicket
                              ? "Generating Complaint ID..."
                              : "Start Live Support Chat"}
                          </motion.button>
                        </form>

                        {loadingTickets ? (
                          <VeggieLoader label="Loading your tickets..." />
                        ) : (
                          tickets.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63]">
                                Your Tickets ({tickets.length})
                              </p>
                              {tickets.map((t) => (
                                <motion.button
                                  key={t.id}
                                  type="button"
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => onSelectTicket(t)}
                                  className="w-full bg-white hover:bg-[#F1F7F4] border border-[#E6E2D8] rounded-2xl p-3 text-left flex items-center justify-between gap-2 transition-colors"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-xs font-extrabold text-[#0D4F3C] bg-[#F1F7F4] border border-[#CFE3D8] px-2 py-0.5 rounded-full">
                                        {t.complaint_code}
                                      </span>
                                      <span
                                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                          t.status === "Resolved"
                                            ? "bg-[#ECFCCB] text-[#0D4F3C]"
                                            : "bg-[#FEF2F2] text-[#DC2626]"
                                        }`}
                                      >
                                        {t.status === "Resolved" ? "Closed" : t.status}
                                      </span>
                                    </div>
                                    <p className="font-extrabold text-xs text-[#141C18] mt-1 truncate">
                                      {t.issue_type}
                                    </p>
                                  </div>
                                  <IconChevronRight className="w-4 h-4 text-[#5C6B63] shrink-0" />
                                </motion.button>
                              ))}
                            </div>
                          )
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </main>
  );
}

export default memo(AccountProfile);