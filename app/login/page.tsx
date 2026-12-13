"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { VeggieIllustration } from "@/components/VeggieArt";
import { IOS_SPRING, IOS_PAGE_TRANSITION } from "@/lib/motion";

type AuthStep = "email" | "otp" | "onboarding";

const SHOWCASE_ROW_ONE = [
  { name: "Tomato", tag: "Fine Chop" },
  { name: "Onion", tag: "Julienne" },
  { name: "Carrot", tag: "Cubes" },
  { name: "Lady Finger", tag: "Slices" },
];

const SHOWCASE_ROW_TWO = [
  { name: "Ridge Gourd", tag: "Peeled" },
  { name: "Peeled Garlic", tag: "Ready Pack" },
  { name: "Coriander", tag: "RO Washed" },
  { name: "Potato", tag: "Diced" },
];

function IndiaFlagBadge() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex flex-col w-5 h-3.5 rounded-[3px] overflow-hidden border border-black/15 shrink-0"
    >
      <span className="h-1/3 w-full bg-[#FF9933]" />
      <span className="h-1/3 w-full bg-white flex items-center justify-center">
        <span className="w-1 h-1 rounded-full bg-[#000080]" />
      </span>
      <span className="h-1/3 w-full bg-[#138808]" />
    </span>
  );
}

function BackArrowGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12.5 15L7.5 10L12.5 5" />
    </svg>
  );
}

function CheckGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M4.5 10.5L8.2 14.2L15.8 6.5" />
    </svg>
  );
}

function RingSpinner({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={`${className} animate-spin`}>
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [step, setStep] = useState<AuthStep>("email");
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [resendSeconds, setResendSeconds] = useState(0);

  // First-time user details (asked only once if profile has no Name & Phone)
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const verifyingCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (step === "otp") {
      const t = setTimeout(() => {
        otpRefs.current[0]?.focus();
      }, 160);
      return () => clearTimeout(t);
    }
  }, [step]);

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: true,
        },
      });

      if (error) throw error;

      setOtpDigits(["", "", "", "", "", ""]);
      verifyingCodeRef.current = null;
      setResendSeconds(45);
      setStep("otp");
      setInfoMsg(`6-digit code sent to ${cleanEmail}`);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not send verification code."
      );
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpCode = async (code: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (code.length !== 6 || verifyingCodeRef.current === code) return;

    verifyingCodeRef.current = code;
    setLoading(true);
    setErrorMsg("");

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: code,
        type: "email",
      });

      if (error) throw error;

      const signedInUser = data?.user;
      if (!signedInUser) {
        throw new Error("Verification succeeded, please try again.");
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", signedInUser.id)
        .maybeSingle();

      const existingName = (
        profile?.full_name ||
        signedInUser.user_metadata?.full_name ||
        ""
      ).trim();
      const existingPhone = (
        profile?.phone ||
        signedInUser.user_metadata?.phone ||
        ""
      ).replace(/\D/g, "");

      if (existingName && existingPhone.length >= 10) {
        router.push("/");
        router.refresh();
        return;
      }

      setVerifiedUserId(signedInUser.id);
      setFullName(existingName);
      setPhone(existingPhone.slice(-10));
      setInfoMsg("");
      setStep("onboarding");
    } catch (err: unknown) {
      verifyingCodeRef.current = null;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Invalid or expired OTP. Please check and try again."
      );
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 60);
    } finally {
      setLoading(false);
    }
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (digitsOnly.length > 1) {
      const chars = digitsOnly.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      chars.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setOtpDigits(next);
      setErrorMsg("");

      const focusIdx = Math.min(5, chars.length);
      otpRefs.current[focusIdx]?.focus();

      if (chars.length === 6) {
        verifyOtpCode(next.join(""));
      }
      return;
    }

    const singleDigit = digitsOnly.slice(-1);
    const next = [...otpDigits];
    next[index] = singleDigit;
    setOtpDigits(next);
    setErrorMsg("");

    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    const joined = next.join("");
    if (joined.length === 6 && !next.includes("")) {
      verifyOtpCode(joined);
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleSaveNewUserDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/\D/g, "");

    if (!cleanName) {
      setErrorMsg("Please enter your name.");
      return;
    }
    if (cleanPhone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const uid =
        verifiedUserId || (await supabase.auth.getUser()).data.user?.id;
      if (!uid) throw new Error("Session expired. Please verify again.");

      await Promise.all([
        supabase.auth.updateUser({
          data: {
            full_name: cleanName,
            phone: cleanPhone,
          },
        }),
        supabase.from("profiles").upsert(
          {
            id: uid,
            full_name: cleanName,
            phone: cleanPhone,
          },
          { onConflict: "id" }
        ),
      ]);

      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save your details."
      );
    } finally {
      setLoading(false);
    }
  };

  const otpJoined = otpDigits.join("");

  return (
    <div className="min-h-screen prepit-ambient-canvas text-[#141C18] flex flex-col justify-between overflow-x-hidden">
      {/* TOP FLOATING PRODUCE STAGE */}
      <div className="relative pt-4 pb-6 bg-gradient-to-b from-[#072A20] via-[#0D4F3C] to-transparent overflow-hidden">
        <div className="max-w-md mx-auto px-4 flex items-center justify-between relative z-20">
          {step !== "email" ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                setErrorMsg("");
                setInfoMsg("");
                setStep("email");
              }}
              aria-label="Change email"
              className="w-9 h-9 rounded-full bg-white/95 text-[#141C18] flex items-center justify-center shadow-sm"
            >
              <BackArrowGlyph className="w-4 h-4" />
            </motion.button>
          ) : (
            <Link
              href="/"
              aria-label="Back to Kitchen"
              className="w-9 h-9 rounded-full bg-white/95 text-[#141C18] flex items-center justify-center shadow-sm"
            >
              <BackArrowGlyph className="w-4 h-4" />
            </Link>
          )}

          <Link
            href="/"
            className="px-4 py-1.5 rounded-full bg-white/95 hover:bg-white text-xs font-extrabold text-[#141C18] shadow-sm transition-colors"
          >
            Skip
          </Link>
        </div>

        <div className="max-w-md mx-auto mt-5 px-2 space-y-2.5 select-none pointer-events-none">
          <motion.div
            initial={{ x: -12, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="grid grid-cols-4 gap-2.5"
          >
            {SHOWCASE_ROW_ONE.map((item, idx) => (
              <motion.div
                key={item.name}
                animate={{ y: idx % 2 === 0 ? [0, -4, 0] : [0, 4, 0] }}
                transition={{
                  duration: 3.8 + idx * 0.35,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="bg-white/95 backdrop-blur-xs rounded-2xl p-2 border border-white/60 shadow-[0_10px_24px_-12px_rgba(11,18,15,0.4)] flex flex-col items-center"
              >
                <VeggieIllustration name={item.name} className="w-11 h-11" />
                <span className="mt-1 text-[9px] font-extrabold text-[#0D4F3C] bg-[#ECFCCB] px-2 py-0.5 rounded-full truncate max-w-full">
                  {item.tag}
                </span>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial={{ x: 12, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.55, ease: "easeOut", delay: 0.06 }}
            className="grid grid-cols-4 gap-2.5"
          >
            {SHOWCASE_ROW_TWO.map((item, idx) => (
              <motion.div
                key={item.name}
                animate={{ y: idx % 2 === 0 ? [0, 4, 0] : [0, -4, 0] }}
                transition={{
                  duration: 4.1 + idx * 0.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="bg-white/90 backdrop-blur-xs rounded-2xl p-2 border border-white/50 shadow-[0_10px_24px_-12px_rgba(11,18,15,0.35)] flex flex-col items-center"
              >
                <VeggieIllustration name={item.name} className="w-11 h-11" />
                <span className="mt-1 text-[9px] font-extrabold text-[#141C18] bg-[#F1F7F4] px-2 py-0.5 rounded-full truncate max-w-full">
                  {item.tag}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#FBF9F5] to-transparent"
        />
      </div>

      {/* BOTTOM INTERACTIVE AUTH SHEET */}
      <div className="flex-1 flex flex-col justify-between max-w-md w-full mx-auto px-5 pt-1 pb-7">
        <div>
          <div className="flex flex-col items-center text-center">
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={IOS_SPRING}
              className="w-14 h-14 rounded-[18px] bg-[#0D4F3C] border-2 border-[#1E7E62] shadow-[0_12px_26px_-8px_rgba(13,79,60,0.5)] flex items-center justify-center"
            >
              <span className="font-extrabold text-2xl text-[#D9F99D] tracking-tighter">
                P
              </span>
            </motion.div>

            <h1 className="mt-3.5 font-extrabold text-[22px] sm:text-2xl text-[#141C18] tracking-tight leading-snug">
              Fresh cuts delivered in{" "}
              <span className="text-[#0D4F3C]">Minutes</span>
            </h1>

            <p className="mt-1 text-xs font-bold text-[#5C6B63]">
              {step === "email"
                ? "Log in or sign up"
                : step === "otp"
                ? "Enter 6-digit verification code"
                : "One last detail for doorstep delivery"}
            </p>
          </div>

          <AnimatePresence mode="wait">
            {errorMsg && (
              <motion.div
                key="auth-error"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-4 px-3.5 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 text-center"
              >
                {errorMsg}
              </motion.div>
            )}

            {!errorMsg && infoMsg && (
              <motion.div
                key="auth-info"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-4 px-3.5 py-2 rounded-2xl bg-[#ECFCCB] border border-[#BEF264] text-xs font-extrabold text-[#0D4F3C] text-center"
              >
                {infoMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* STEP 1: EMAIL ENTRY */}
          <AnimatePresence mode="wait">
            {step === "email" && (
              <motion.form
                key="step-email"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={IOS_PAGE_TRANSITION}
                onSubmit={handleSendOtp}
                className="mt-5 space-y-3.5"
              >
                <div className="bg-white border border-[#DCE3DD] focus-within:border-[#0D4F3C] focus-within:ring-2 focus-within:ring-[#0D4F3C]/10 rounded-2xl px-3.5 py-1 flex items-center gap-3 shadow-[0_6px_18px_-10px_rgba(20,28,24,0.12)] transition-all">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0D4F3C] bg-[#F1F7F4] border border-[#D4E7DD] px-2.5 py-1.5 rounded-xl shrink-0">
                    Email
                  </span>
                  <input
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    placeholder="Enter your email address"
                    className="w-full py-3 text-sm font-bold text-[#141C18] placeholder:font-medium placeholder:text-[#8A9990] bg-transparent focus:outline-none"
                  />
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={loading || !isValidEmail}
                  className={`w-full py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                    isValidEmail
                      ? "bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] shadow-[0_12px_24px_-8px_rgba(13,79,60,0.45)]"
                      : "bg-[#E6E2D8] text-[#8A9990] cursor-not-allowed"
                  }`}
                >
                  {loading ? (
                    <>
                      <RingSpinner className="w-4 h-4" />
                      <span>Sending OTP...</span>
                    </>
                  ) : (
                    <span>Continue</span>
                  )}
                </motion.button>
              </motion.form>
            )}

            {/* STEP 2: 6-DIGIT OTP VERIFICATION */}
            {step === "otp" && (
              <motion.div
                key="step-otp"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={IOS_PAGE_TRANSITION}
                className="mt-5 space-y-4"
              >
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5 tabular-nums">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="tel"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      aria-label={`OTP digit ${idx + 1}`}
                      className={`h-12 sm:h-14 rounded-2xl border-2 text-center font-mono text-xl font-extrabold transition-all focus:outline-none ${
                        digit
                          ? "bg-[#F1F7F4] border-[#0D4F3C] text-[#0D4F3C]"
                          : "bg-white border-[#DCE3DD] text-[#141C18] focus:border-[#0D4F3C]"
                      }`}
                    />
                  ))}
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  disabled={loading || otpJoined.length !== 6}
                  onClick={() => verifyOtpCode(otpJoined)}
                  className={`w-full py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                    otpJoined.length === 6
                      ? "bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] shadow-[0_12px_24px_-8px_rgba(13,79,60,0.45)]"
                      : "bg-[#E6E2D8] text-[#8A9990] cursor-not-allowed"
                  }`}
                >
                  {loading ? (
                    <>
                      <RingSpinner className="w-4 h-4" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <CheckGlyph className="w-4 h-4" />
                      <span>Verify &amp; Continue</span>
                    </>
                  )}
                </motion.button>

                <div className="flex items-center justify-between text-xs font-bold px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg("");
                      setInfoMsg("");
                      setStep("email");
                    }}
                    className="text-[#5C6B63] hover:text-[#141C18]"
                  >
                    Change email
                  </button>

                  {resendSeconds > 0 ? (
                    <span className="text-[#8A9990] tabular-nums">
                      Resend OTP in {resendSeconds}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleSendOtp()}
                      className="text-[#0D4F3C] hover:underline"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* STEP 3: FIRST-TIME SIGNUP NAME & MOBILE NUMBER */}
            {step === "onboarding" && (
              <motion.form
                key="step-onboarding"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={IOS_PAGE_TRANSITION}
                onSubmit={handleSaveNewUserDetails}
                className="mt-5 space-y-3"
              >
                <div className="bg-white border border-[#DCE3DD] focus-within:border-[#0D4F3C] rounded-2xl px-3.5 py-1 flex items-center gap-3 shadow-2xs">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6B63] shrink-0">
                    Name
                  </span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full py-3 text-sm font-bold text-[#141C18] placeholder:font-medium placeholder:text-[#8A9990] bg-transparent focus:outline-none"
                  />
                </div>

                <div className="bg-white border border-[#DCE3DD] focus-within:border-[#0D4F3C] rounded-2xl px-3.5 py-1 flex items-center gap-2.5 shadow-2xs">
                  <div className="inline-flex items-center gap-1.5 pr-2.5 border-r border-[#E6E2D8] shrink-0">
                    <IndiaFlagBadge />
                    <span className="text-xs font-extrabold text-[#141C18] tabular-nums">
                      +91
                    </span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="Enter Mobile Number"
                    className="w-full py-3 text-sm font-bold text-[#141C18] placeholder:font-medium placeholder:text-[#8A9990] bg-transparent focus:outline-none tabular-nums"
                  />
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={loading || !fullName.trim() || phone.length !== 10}
                  className={`w-full mt-1 py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                    fullName.trim() && phone.length === 10
                      ? "bg-[#0D4F3C] hover:bg-[#093B2C] text-[#D9F99D] shadow-[0_12px_24px_-8px_rgba(13,79,60,0.45)]"
                      : "bg-[#E6E2D8] text-[#8A9990] cursor-not-allowed"
                  }`}
                >
                  {loading ? (
                    <>
                      <RingSpinner className="w-4 h-4" />
                      <span>Setting up kitchen...</span>
                    </>
                  ) : (
                    <span>Start Ordering</span>
                  )}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-8 text-center text-[11px] font-medium text-[#5C6B63] leading-relaxed">
          By continuing, you agree to our{" "}
          <Link href="/about" className="font-extrabold text-[#0D4F3C] underline">
            Kitchen Terms
          </Link>{" "}
          &amp;{" "}
          <Link href="/pricing" className="font-extrabold text-[#0D4F3C] underline">
            Weight Policy
          </Link>
        </p>
      </div>
    </div>
  );
}