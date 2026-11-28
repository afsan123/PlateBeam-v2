"use client";

import { TableStatus } from "@/lib/types";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  Lock,
  Sparkles,
  SprayCan,
  Trash2,
  UserCheck,
  Utensils,
} from "lucide-react";

const STATUS_MAP: Record<
  TableStatus,
  { en: string; bn: string; bg: string; text: string; border: string; Icon: typeof Clock }
> = {
  available: {
    en: "Available",
    bn: "খালি",
    bg: "bg-[#F1EAE0]",
    text: "text-[#5C5046]",
    border: "border-[#DED4C6]",
    Icon: Sparkles,
  },
  reserved_locked: {
    en: "Reserved",
    bn: "সংরক্ষিত",
    bg: "bg-[#EDE9FE]",
    text: "text-[#5B21B6]",
    border: "border-[#8B5CF6]/40",
    Icon: Lock,
  },
  seated: {
    en: "Seated",
    bn: "অতিথি বসেছে",
    bg: "bg-[#FEF3C7]",
    text: "text-[#92400E]",
    border: "border-[#F59E0B]/40",
    Icon: UserCheck,
  },
  ordered: {
    en: "Ordered",
    bn: "অর্ডার এসেছে",
    bg: "bg-[#FDE68A]/50",
    text: "text-[#78350F]",
    border: "border-[#B47B2B]/50",
    Icon: Clock,
  },
  preparing: {
    en: "Preparing",
    bn: "প্রস্তুত হচ্ছে",
    bg: "bg-[#B47B2B]",
    text: "text-[#FFFFFF]",
    border: "border-[#8C5C1A]",
    Icon: ChefHat,
  },
  ready: {
    en: "Ready to Serve",
    bn: "পরিবেশনের জন্য তৈরি",
    bg: "bg-[#1E1916]",
    text: "text-[#FAF7F2]",
    border: "border-[#1E1916]",
    Icon: Utensils,
  },
  served: {
    en: "Served",
    bn: "পরিবেশিত",
    bg: "bg-[#E6F4EA]",
    text: "text-[#1E4620]",
    border: "border-[#2D6A4F]/40",
    Icon: CheckCircle2,
  },
  payment_requested: {
    en: "Bill Requested",
    bn: "বিল চাওয়া হয়েছে",
    bg: "bg-[#FEE2E2]",
    text: "text-[#991B1B]",
    border: "border-[#B91C1C]/40",
    Icon: CreditCard,
  },
  paid: {
    en: "Paid & Settled",
    bn: "বিল পরিশোধিত",
    bg: "bg-[#2D6A4F]",
    text: "text-[#FFFFFF]",
    border: "border-[#2D6A4F]",
    Icon: CheckCircle2,
  },
  dirty: {
    en: "Needs Bussing",
    bn: "অপরিষ্কার",
    bg: "bg-[#F3E8D8]",
    text: "text-[#7C2D12]",
    border: "border-[#C2410C]/40",
    Icon: Trash2,
  },
  bussing: {
    en: "Bussing",
    bn: "বাসন তোলা হচ্ছে",
    bg: "bg-[#FFEDD5]",
    text: "text-[#9A3412]",
    border: "border-[#EA580C]/40",
    Icon: Trash2,
  },
  cleaning: {
    en: "Sanitizing",
    bn: "জীবাণুমুক্ত হচ্ছে",
    bg: "bg-[#E0F2FE]",
    text: "text-[#075985]",
    border: "border-[#0284C7]/40",
    Icon: SprayCan,
  },
};

export function StatusBadge({ status }: { status: TableStatus }) {
  const { locale } = useLocale();
  const cfg = STATUS_MAP[status] ?? STATUS_MAP.available;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold tracking-wide ${cfg.bg} ${cfg.text} ${cfg.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{locale === "bn" ? cfg.bn : cfg.en}</span>
    </span>
  );
}
