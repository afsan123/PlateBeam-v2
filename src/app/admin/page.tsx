"use client";

import { useEffect, useMemo, useState } from "react";
import { TopRail } from "@/components/TopRail";
import { useLocale } from "@/lib/i18n/locale-context";
import { formatMoney } from "@/lib/seed-data";
import { usePlateBeamStore } from "@/lib/store";
import { KitchenStation, MenuItem, StaffRole, StaffUser } from "@/lib/types";
import {
  BarChart3,
  Clock,
  FileText,
  KeyRound,
  Lock,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";

type AdminTab = "settings" | "menu" | "analytics" | "staff" | "zreports" | "audit";

export default function AdminDashboardPage() {
  const {
    state,
    isSupabaseConfigured,
    syncStatus,
    pendingSyncCount,
    retrySnfSync,
    setCurrency,
    updateSettings,
    toggleItem86,
    toggleIngredient86,
    upsertMenuItem,
    deleteMenuItem,
    restockIngredient,
    upsertRecipeBom,
    removeRecipeBom,
    toggleDaypart,
    upsertStaffUser,
    generateZReport,
  } = usePlateBeamStore();
  const { t } = useLocale();

  const [pinInput, setPinInput] = useState("");
  const [authUser, setAuthUser] = useState<StaffUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>("settings");

  // Local settings form state
  const [nameDraft, setNameDraft] = useState(state.settings.name);
  const [vatDraft, setVatDraft] = useState(String(state.settings.vatPct));
  const [scDraft, setScDraft] = useState(String(state.settings.serviceChargePct));
  const [cutoffDraft, setCutoffDraft] = useState(String(state.settings.businessDayCutoffHour));
  const [snfMaxDraft, setSnfMaxDraft] = useState(String(state.settings.snfMaxTxnBdt ?? 15000));
  const [savedBanner, setSavedBanner] = useState(false);

  // New Menu Item form
  const [newDishName, setNewDishName] = useState("");
  const [newDishCategory, setNewDishCategory] = useState<MenuItem["category"]>("Mains");
  const [newDishPrice, setNewDishPrice] = useState("650");
  const [newDishCost, setNewDishCost] = useState("240");
  const [newDishStation, setNewDishStation] = useState<KitchenStation>("mains");

  // New BOM link form
  const [bomMenuId, setBomMenuId] = useState(state.menuItems[0]?.id ?? "");
  const [bomIngId, setBomIngId] = useState(state.ingredients[0]?.id ?? "");
  const [bomQty, setBomQty] = useState("1");

  // New staff form
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>("waiter");
  const [newStaffPin, setNewStaffPin] = useState("");

  useEffect(() => {
    fetch("/api/auth/pin")
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; user?: { id: string; name: string; role: StaffRole; station?: KitchenStation | "expo" | null } }) => {
        if (data.authenticated && data.user) {
          setAuthUser({
            id: data.user.id,
            name: data.user.name,
            role: data.user.role,
            pinCode: "****",
            station: data.user.station ?? null,
            active: true,
          });
          setNameDraft(state.settings.name);
          setVatDraft(String(state.settings.vatPct));
          setScDraft(String(state.settings.serviceChargePct));
          setCutoffDraft(String(state.settings.businessDayCutoffHour));
          setSnfMaxDraft(String(state.settings.snfMaxTxnBdt ?? 15000));
          if (data.user.role === "auditor") setTab("zreports");
        }
      })
      .catch(() => {});
  }, [state.settings.businessDayCutoffHour, state.settings.name, state.settings.serviceChargePct, state.settings.snfMaxTxnBdt, state.settings.vatPct]);

  const isReadOnlyAuditor = authUser?.role === "auditor";

  const menuEngineering = useMemo(() => {
    const qtyByItem = new Map<string, number>();
    for (const o of state.orders) {
      for (const it of o.items) {
        if (it.itemStatus === "cancelled" || it.itemStatus === "voided") continue;
        qtyByItem.set(it.menuItemId, (qtyByItem.get(it.menuItemId) ?? 0) + it.quantity);
      }
    }
    const rows = state.menuItems.map((m) => {
      const qty = qtyByItem.get(m.id) ?? 0;
      const margin = m.priceBdt - m.costBdt;
      return { item: m, qty, margin, totalProfit: qty * margin };
    });
    const avgQty = rows.reduce((s, r) => s + r.qty, 0) / Math.max(1, rows.length);
    const avgMargin = rows.reduce((s, r) => s + r.margin, 0) / Math.max(1, rows.length);
    return rows.map((r) => {
      const highPop = r.qty >= avgQty && r.qty > 0;
      const highMargin = r.margin >= avgMargin;
      const quadrant =
        highPop && highMargin
          ? "Star"
          : highPop && !highMargin
            ? "Plow-horse"
            : !highPop && highMargin
              ? "Puzzle"
              : "Dog";
      return { ...r, quadrant };
    });
  }, [state.menuItems, state.orders]);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const activeKitchenCount = useMemo(
    () => state.orders.filter((o) => o.status === "ordered" || o.status === "preparing").length,
    [state.orders]
  );

  const liveRevenueBdt = useMemo(
    () =>
      state.payments
        .filter((p) => p.status === "confirmed")
        .reduce((s, p) => s + p.amountBdt, 0),
    [state.payments]
  );

  const handlePinLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = state.staffUsers.find(
      (u) =>
        u.active &&
        u.pinCode === pinInput.trim() &&
        (u.role === "owner" || u.role === "manager" || u.role === "auditor")
    );
    if (!matched) {
      setAuthError("Invalid Admin/Auditor PIN. Demo: 9999 (Owner) or 8888 (Auditor).");
      return;
    }
    setAuthError(null);
    setAuthUser(matched);
    setNameDraft(state.settings.name);
    setVatDraft(String(state.settings.vatPct));
    setScDraft(String(state.settings.serviceChargePct));
    setCutoffDraft(String(state.settings.businessDayCutoffHour));
    if (matched.role === "auditor") {
      setTab("zreports");
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyAuditor) return;
    updateSettings({
      name: nameDraft.trim() || state.settings.name,
      vatPct: Math.max(0, Number(vatDraft) || 0),
      serviceChargePct: Math.max(0, Number(scDraft) || 0),
      businessDayCutoffHour: Math.min(23, Math.max(0, Number(cutoffDraft) || 4)),
      snfMaxTxnBdt: Math.max(0, Number(snfMaxDraft) || 15000),
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleCreateDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyAuditor || !newDishName.trim()) return;
    const id = `dish-${Date.now().toString(36)}`;
    upsertMenuItem({
      id,
      name: newDishName.trim(),
      description: "Chef-crafted house special.",
      category: newDishCategory,
      priceBdt: Math.max(10, Number(newDishPrice) || 500),
      costBdt: Math.max(0, Number(newDishCost) || 200),
      prepMinutes: 12,
      available: true,
      station: newDishStation,
      course: newDishCategory === "Starters" ? "starter" : newDishCategory === "Beverages" ? "beverage" : newDishCategory === "Desserts" ? "dessert" : "main",
      allergenTags: [],
      modifierGroups: [],
      dayparts: [],
    });
    setNewDishName("");
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnlyAuditor || !newStaffName.trim() || !newStaffPin.trim()) return;
    upsertStaffUser({
      id: `stf_${Date.now().toString(36)}`,
      name: newStaffName.trim(),
      role: newStaffRole,
      pinCode: newStaffPin.trim(),
      station: newStaffRole === "cook" ? "grill" : null,
      active: true,
    });
    setNewStaffName("");
    setNewStaffPin("");
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1E1916]">
      <TopRail
        restaurantName={state.settings.name}
        currency={state.settings.currency}
        onCurrencyChange={setCurrency}
        unreadCount={unreadCount}
        kitchenQueueCount={activeKitchenCount}
        isSupabaseConfigured={isSupabaseConfigured}
        syncStatus={syncStatus}
        pendingSyncCount={pendingSyncCount}
        onRetrySync={retrySnfSync}
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {!authUser ? (
          <section className="mx-auto mt-10 max-w-md rounded-xl border border-[#DED4C6] bg-white p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[#1E1916] text-[#B47B2B]">
                <Lock className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-bold">Operator & Audit Portal</h1>
                <p className="text-xs text-[#5C5046]">
                  PIN-gated governance for Owner, Manager & Read-Only Auditor.
                </p>
              </div>
            </div>

            <form onSubmit={handlePinLogin} className="mt-5 space-y-3">
              <label className="block text-xs font-semibold text-[#5C5046]">
                Enter 4-Digit Admin PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                className="w-full rounded-md border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2.5 text-center font-mono-tabular text-lg tracking-widest"
              />
              {authError && <p className="text-xs font-semibold text-[#B91C1C]">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-md bg-[#1E1916] px-4 py-2.5 text-sm font-bold text-[#FAF7F2] hover:bg-[#2C2520]"
              >
                Unlock Admin Console
              </button>
              <div className="rounded bg-[#FAF7F2] p-3 text-xs text-[#5C5046]">
                <div>
                  <strong>Owner PIN:</strong>{" "}
                  <code className="font-mono-tabular font-bold">9999</code> (Full Edit + Tax/VAT)
                </div>
                <div className="mt-1">
                  <strong>Auditor PIN:</strong>{" "}
                  <code className="font-mono-tabular font-bold">8888</code> (Read-Only Z-Reports &
                  Audit Logs)
                </div>
              </div>
            </form>
          </section>
        ) : (
          <>
            {/* Admin Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED4C6] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-6 w-6 text-[#B47B2B]" />
                  <h1 className="text-2xl font-bold tracking-tight">
                    {t.admin.title}
                  </h1>
                  <span className="rounded bg-[#1E1916] px-2 py-0.5 text-xs font-bold uppercase text-[#B47B2B]">
                    {authUser.name} · {t.common.roles[authUser.role]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#5C5046]">
                  {isReadOnlyAuditor
                    ? "Segregation of Duties active: Auditor has read-only access to financials & immutable logs."
                    : "Configure VAT, Service Charge, Menu/BOMs, Staff PIN RBAC, Z-Reports & Audit Trails."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAuthUser(null);
                  setPinInput("");
                }}
                className="rounded border border-[#DED4C6] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                Lock Console
              </button>
            </div>

            {/* KPI Summary Row */}
            <div className="mt-5 grid gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <div className="text-xs font-semibold text-[#5C5046]">Confirmed Revenue</div>
                <div className="mt-1 font-mono-tabular text-xl font-bold">
                  {formatMoney(liveRevenueBdt, state.settings.currency)}
                </div>
              </div>
              <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <div className="text-xs font-semibold text-[#5C5046]">VAT / Service Charge</div>
                <div className="mt-1 font-mono-tabular text-xl font-bold">
                  {state.settings.vatPct}% / {state.settings.serviceChargePct}%
                </div>
              </div>
              <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <div className="text-xs font-semibold text-[#5C5046]">86&apos;d Menu Items</div>
                <div className="mt-1 font-mono-tabular text-xl font-bold text-[#B91C1C]">
                  {state.menuItems.filter((m) => !m.available).length}
                </div>
              </div>
              <div className="rounded-lg border border-[#DED4C6] bg-white p-4">
                <div className="text-xs font-semibold text-[#5C5046]">Audit Events</div>
                <div className="mt-1 font-mono-tabular text-xl font-bold">
                  {state.auditLogs.length}
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="mt-5 flex flex-wrap gap-2">
              {(
                [
                  { id: "settings", label: "Tax & Restaurant Policy", Icon: Settings },
                  { id: "menu", label: "Menu & Recipe BOM", Icon: TrendingUp },
                  { id: "analytics", label: "Dayparts & Analytics", Icon: BarChart3 },
                  { id: "staff", label: "Staff & PIN RBAC", Icon: Users },
                  { id: "zreports", label: "Z-Reports & Drawers", Icon: Receipt },
                  { id: "audit", label: "Immutable Audit Log", Icon: FileText },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-bold ${
                    tab === id
                      ? "border-[#1E1916] bg-[#1E1916] text-white"
                      : "border-[#DED4C6] bg-white text-[#5C5046]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="mt-5">
              {tab === "settings" && (
                <form
                  onSubmit={handleSaveSettings}
                  className="max-w-xl space-y-4 rounded-lg border border-[#DED4C6] bg-white p-5"
                >
                  <h2 className="text-base font-bold">Restaurant, VAT & Service Charge Policy</h2>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C5046]">
                      Restaurant Name
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnlyAuditor}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="mt-1 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 text-sm disabled:opacity-60"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#5C5046]">VAT %</label>
                      <input
                        type="number"
                        step="0.5"
                        disabled={isReadOnlyAuditor}
                        value={vatDraft}
                        onChange={(e) => setVatDraft(e.target.value)}
                        className="mt-1 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5C5046]">
                        Service Charge %
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        disabled={isReadOnlyAuditor}
                        value={scDraft}
                        onChange={(e) => setScDraft(e.target.value)}
                        className="mt-1 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5C5046]">
                        Day Cutoff Hour
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        disabled={isReadOnlyAuditor}
                        value={cutoffDraft}
                        onChange={(e) => setCutoffDraft(e.target.value)}
                        className="mt-1 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm disabled:opacity-60"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C5046]">
                      Offline SnF POS Floor Limit (BDT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="500"
                      disabled={isReadOnlyAuditor}
                      value={snfMaxDraft}
                      onChange={(e) => setSnfMaxDraft(e.target.value)}
                      className="mt-1 w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm disabled:opacity-60"
                    />
                  </div>
                  {!isReadOnlyAuditor && (
                    <button
                      type="submit"
                      className="rounded-md bg-[#B47B2B] px-4 py-2 text-xs font-bold text-[#1E1916]"
                    >
                      Save Policy Settings
                    </button>
                  )}
                  {savedBanner && (
                    <p className="text-xs font-semibold text-[#2D6A4F]">
                      Settings saved and synced across all portals.
                    </p>
                  )}
                </form>
              )}

              {tab === "menu" && (
                <div className="space-y-6">
                  {!isReadOnlyAuditor && (
                    <form
                      onSubmit={handleCreateDish}
                      className="grid gap-3 rounded-lg border border-[#DED4C6] bg-white p-4 sm:grid-cols-6"
                    >
                      <input
                        type="text"
                        required
                        value={newDishName}
                        onChange={(e) => setNewDishName(e.target.value)}
                        placeholder="New dish name..."
                        className="sm:col-span-2 rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-xs"
                      />
                      <select
                        value={newDishCategory}
                        onChange={(e) => setNewDishCategory(e.target.value as MenuItem["category"])}
                        className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1.5 text-xs"
                      >
                        {(["Starters", "Grills", "Mains", "Beverages", "Desserts"] as const).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={10}
                        value={newDishPrice}
                        onChange={(e) => setNewDishPrice(e.target.value)}
                        placeholder="Price BDT"
                        className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1.5 font-mono-tabular text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={newDishCost}
                        onChange={(e) => setNewDishCost(e.target.value)}
                        placeholder="Cost BDT"
                        className="rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1.5 font-mono-tabular text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1 rounded bg-[#B47B2B] px-3 py-1.5 text-xs font-bold text-[#1E1916]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Dish
                      </button>
                    </form>
                  )}

                  <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                      <h2 className="mb-3 text-sm font-bold">Menu Items & Live Availability</h2>
                      <div className="space-y-2">
                        {state.menuItems.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded border border-[#EDE5D9] bg-[#FAF7F2] px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-bold">{m.name}</div>
                              <div className="text-[#5C5046]">
                                {m.category} · {m.station} · Price:{" "}
                                {formatMoney(m.priceBdt, state.settings.currency)} · Cost:{" "}
                                {formatMoney(m.costBdt, state.settings.currency)}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isReadOnlyAuditor}
                                onClick={() => toggleItem86(m.id, authUser.name)}
                                className={`rounded px-2.5 py-1 font-bold disabled:opacity-50 ${
                                  m.available
                                    ? "bg-[#2D6A4F] text-white"
                                    : "bg-[#B91C1C] text-white"
                                }`}
                              >
                                {m.available ? "Available" : "86'd"}
                              </button>
                              {!isReadOnlyAuditor && (
                                <button
                                  type="button"
                                  aria-label={`Delete ${m.name}`}
                                  onClick={() => deleteMenuItem(m.id)}
                                  className="rounded border border-[#DED4C6] bg-white p-1 text-[#B91C1C] hover:bg-[#FEE2E2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="rounded-lg border border-[#DED4C6] bg-white p-4 space-y-5">
                      <div>
                        <h2 className="mb-3 text-sm font-bold">
                          Ingredient Stock (Auto-86 Cascade)
                        </h2>
                        <div className="space-y-2">
                          {state.ingredients.map((ing) => (
                            <div
                              key={ing.id}
                              className="flex items-center justify-between gap-2 rounded border border-[#EDE5D9] bg-[#FAF7F2] px-3 py-2 text-xs"
                            >
                              <div>
                                <div className="font-bold">{ing.name}</div>
                                <div className="font-mono-tabular text-[#5C5046]">
                                  Remaining: {ing.stockQty} {ing.unit}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {!isReadOnlyAuditor && (
                                  <button
                                    type="button"
                                    onClick={() => restockIngredient(ing.id, 10)}
                                    className="rounded border border-[#DED4C6] bg-white px-2 py-1 font-mono-tabular font-semibold hover:border-[#1E1916]"
                                  >
                                    +10
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isReadOnlyAuditor}
                                  onClick={() => toggleIngredient86(ing.id, authUser.name)}
                                  className={`rounded px-2.5 py-1 font-bold disabled:opacity-50 ${
                                    !ing.is86d ? "bg-[#1E1916] text-white" : "bg-[#B91C1C] text-white"
                                  }`}
                                >
                                  {ing.is86d ? "86 Cascade Active" : "In Stock"}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-[#EDE5D9] pt-4">
                        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#5C5046]">
                          Recipe BOM Links ({state.recipeBom.length})
                        </h3>
                        {!isReadOnlyAuditor && (
                          <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
                            <select
                              value={bomMenuId}
                              onChange={(e) => setBomMenuId(e.target.value)}
                              className="flex-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1"
                            >
                              {state.menuItems.map((m) => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                              ))}
                            </select>
                            <select
                              value={bomIngId}
                              onChange={(e) => setBomIngId(e.target.value)}
                              className="flex-1 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1"
                            >
                              {state.ingredients.map((i) => (
                                <option key={i.id} value={i.id}>{i.name}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={0.1}
                              step="0.5"
                              value={bomQty}
                              onChange={(e) => setBomQty(e.target.value)}
                              className="w-16 rounded border border-[#DED4C6] bg-[#FAF7F2] px-2 py-1 font-mono-tabular"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!bomMenuId || !bomIngId) return;
                                upsertRecipeBom({
                                  menuItemId: bomMenuId,
                                  ingredientId: bomIngId,
                                  qtyPerServing: Math.max(0.1, Number(bomQty) || 1),
                                });
                              }}
                              className="rounded bg-[#1E1916] px-2.5 py-1 font-bold text-white"
                            >
                              Link
                            </button>
                          </div>
                        )}
                        <div className="max-h-36 space-y-1 overflow-y-auto text-[11px]">
                          {state.recipeBom.map((b) => {
                            const mName = state.menuItems.find((m) => m.id === b.menuItemId)?.name ?? b.menuItemId;
                            const iName = state.ingredients.find((i) => i.id === b.ingredientId)?.name ?? b.ingredientId;
                            return (
                              <div key={`${b.menuItemId}:${b.ingredientId}`} className="flex items-center justify-between rounded bg-[#FAF7F2] px-2 py-1">
                                <span>{mName} → {b.qtyPerServing}× {iName}</span>
                                {!isReadOnlyAuditor && (
                                  <button
                                    type="button"
                                    onClick={() => removeRecipeBom(b.menuItemId, b.ingredientId)}
                                    className="text-[#B91C1C] underline"
                                  >
                                    Unlink
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {tab === "analytics" && (
                <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
                  <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <Clock className="h-4 w-4 text-[#B47B2B]" />
                      Daypart Schedules
                    </h2>
                    <div className="space-y-2">
                      {state.daypartSchedules.map((dp) => (
                        <div
                          key={dp.id}
                          className="flex items-center justify-between rounded border border-[#EDE5D9] bg-[#FAF7F2] px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-bold">{dp.name}</div>
                            <div className="font-mono-tabular text-[#5C5046]">
                              {dp.startTime} – {dp.endTime} · {dp.graceWindowMinutes}m grace
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isReadOnlyAuditor}
                            onClick={() => toggleDaypart(dp.id)}
                            className={`rounded px-2.5 py-1 font-bold disabled:opacity-50 ${
                              dp.active ? "bg-[#2D6A4F] text-white" : "bg-[#DED4C6] text-[#5C5046]"
                            }`}
                          >
                            {dp.active ? "Active" : "Paused"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
                      <BarChart3 className="h-4 w-4 text-[#B47B2B]" />
                      Menu Engineering Matrix (Popularity × Margin)
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#DED4C6] text-[#5C5046]">
                            <th scope="col" className="py-2">Dish</th>
                            <th scope="col" className="py-2">Sold</th>
                            <th scope="col" className="py-2">Unit Margin</th>
                            <th scope="col" className="py-2">Total Profit</th>
                            <th scope="col" className="py-2">Quadrant</th>
                          </tr>
                        </thead>
                        <tbody>
                          {menuEngineering.map((row) => (
                            <tr key={row.item.id} className="border-b border-[#EDE5D9]">
                              <td className="py-2 font-semibold">{row.item.name}</td>
                              <td className="py-2 font-mono-tabular">{row.qty}</td>
                              <td className="py-2 font-mono-tabular">
                                {formatMoney(row.margin, state.settings.currency)}
                              </td>
                              <td className="py-2 font-mono-tabular font-bold">
                                {formatMoney(row.totalProfit, state.settings.currency)}
                              </td>
                              <td className="py-2">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    row.quadrant === "Star"
                                      ? "bg-[#FEF3C7] text-[#78350F]"
                                      : row.quadrant === "Plow-horse"
                                        ? "bg-[#E0F2FE] text-[#075985]"
                                        : row.quadrant === "Puzzle"
                                          ? "bg-[#EDE9FE] text-[#5B21B6]"
                                          : "bg-[#F3F4F6] text-[#4B5563]"
                                  }`}
                                >
                                  {row.quadrant}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {tab === "staff" && (
                <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                  <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                    <h2 className="mb-3 text-sm font-bold">Staff Roster & Role Permissions</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#DED4C6] text-[#5C5046]">
                            <th className="py-2">Name</th>
                            <th className="py-2">Role</th>
                            <th className="py-2">Station</th>
                            <th className="py-2">PIN</th>
                          </tr>
                        </thead>
                        <tbody>
                          {state.staffUsers.map((u) => (
                            <tr key={u.id} className="border-b border-[#EDE5D9]">
                              <td className="py-2 font-semibold">{u.name}</td>
                              <td className="py-2 uppercase">{u.role}</td>
                              <td className="py-2">{u.station ?? "—"}</td>
                              <td className="py-2 font-mono-tabular">
                                {isReadOnlyAuditor ? "••••" : u.pinCode}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  {!isReadOnlyAuditor && (
                    <form
                      onSubmit={handleAddStaff}
                      className="space-y-3 rounded-lg border border-[#DED4C6] bg-white p-4"
                    >
                      <h2 className="flex items-center gap-1.5 text-sm font-bold">
                        <KeyRound className="h-4 w-4 text-[#B47B2B]" />
                        Add Staff Member
                      </h2>
                      <input
                        type="text"
                        placeholder="Full name"
                        value={newStaffName}
                        onChange={(e) => setNewStaffName(e.target.value)}
                        className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-xs"
                      />
                      <select
                        value={newStaffRole}
                        onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                        className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 text-xs"
                      >
                        <option value="waiter">Waiter</option>
                        <option value="host">Host</option>
                        <option value="runner">Food Runner</option>
                        <option value="busser">Busser</option>
                        <option value="cashier">Cashier</option>
                        <option value="cook">Line Cook</option>
                        <option value="bartender">Bartender</option>
                        <option value="expo">Expediter</option>
                        <option value="manager">Shift Manager</option>
                        <option value="auditor">Auditor (Read-Only)</option>
                      </select>
                      <input
                        type="text"
                        placeholder="4-digit PIN"
                        value={newStaffPin}
                        onChange={(e) => setNewStaffPin(e.target.value)}
                        className="w-full rounded border border-[#DED4C6] bg-[#FAF7F2] px-3 py-1.5 font-mono-tabular text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#1E1916] py-2 text-xs font-bold text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create Staff PIN
                      </button>
                    </form>
                  )}
                </div>
              )}

              {tab === "zreports" && (
                <div className="space-y-5">
                  {!isReadOnlyAuditor && (
                    <div className="flex items-center justify-between rounded-lg border border-[#DED4C6] bg-white p-4">
                      <div>
                        <h2 className="text-sm font-bold">End-of-Day Z-Report</h2>
                        <p className="text-xs text-[#5C5046]">
                          Generates an immutable sequential Z-Report from confirmed payments and
                          audit voids.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => generateZReport(authUser.name)}
                        className="rounded-md bg-[#1E1916] px-4 py-2 text-xs font-bold text-white"
                      >
                        Generate Z-Report
                      </button>
                    </div>
                  )}

                  <div className="grid gap-4 md:grid-cols-2">
                    <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                      <h3 className="mb-3 text-sm font-bold">Locked Z-Reports</h3>
                      {state.zReports.length === 0 ? (
                        <p className="text-xs text-[#5C5046]">No Z-Reports generated yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {state.zReports.map((z) => (
                            <div
                              key={z.id}
                              className="rounded border border-[#EDE5D9] bg-[#FAF7F2] p-3 text-xs"
                            >
                              <div className="flex justify-between font-bold">
                                <span className="font-mono-tabular">
                                  Z-#{z.sequentialZNumber} · {z.businessDate}
                                </span>
                                <span className="font-mono-tabular">
                                  {formatMoney(z.grossSalesBdt, state.settings.currency)}
                                </span>
                              </div>
                              <div className="mt-1 grid grid-cols-3 gap-1 text-[11px] text-[#5C5046]">
                                <span>
                                  Cash: {formatMoney(z.cashTotalBdt, state.settings.currency)}
                                </span>
                                <span>
                                  POS: {formatMoney(z.posTotalBdt, state.settings.currency)}
                                </span>
                                <span>
                                  Digital: {formatMoney(z.digitalTotalBdt, state.settings.currency)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                      <h3 className="mb-3 text-sm font-bold">Cash Drawer Reconciliation</h3>
                      {state.cashDrawers.length === 0 ? (
                        <p className="text-xs text-[#5C5046]">No cash drawers recorded yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {state.cashDrawers.map((d) => (
                            <div
                              key={d.id}
                              className="rounded border border-[#EDE5D9] bg-[#FAF7F2] p-3 text-xs"
                            >
                              <div className="flex justify-between font-bold">
                                <span>
                                  {d.cashierName} · {d.status.toUpperCase()}
                                </span>
                                <span className="font-mono-tabular">
                                  Expected:{" "}
                                  {formatMoney(d.expectedCashBdt, state.settings.currency)}
                                </span>
                              </div>
                              {d.countedCashBdt !== null && (
                                <div className="mt-1 flex justify-between text-[11px] text-[#5C5046]">
                                  <span>
                                    Counted:{" "}
                                    {formatMoney(d.countedCashBdt, state.settings.currency)}
                                  </span>
                                  <span
                                    className={`font-mono-tabular font-bold ${
                                      d.varianceBdt === 0 ? "text-[#2D6A4F]" : "text-[#B91C1C]"
                                    }`}
                                  >
                                    Variance:{" "}
                                    {formatMoney(d.varianceBdt ?? 0, state.settings.currency)}
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                </div>
              )}

              {tab === "audit" && (
                <section className="rounded-lg border border-[#DED4C6] bg-white p-4">
                  <h2 className="mb-3 text-sm font-bold">
                    Immutable Audit Trail (Voids, Walkouts, Handovers, Refires & Drawer Closes)
                  </h2>
                  {state.auditLogs.length === 0 ? (
                    <p className="text-xs text-[#5C5046]">No audit events recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#DED4C6] text-[#5C5046]">
                            <th className="py-2">Time</th>
                            <th className="py-2">Action</th>
                            <th className="py-2">Actor / Authorizer</th>
                            <th className="py-2">Delta</th>
                            <th className="py-2">Details</th>
                          </tr>
                        </thead>
                        <tbody>
                          {state.auditLogs.map((log) => (
                            <tr key={log.id} className="border-b border-[#EDE5D9]">
                              <td className="py-2 font-mono-tabular text-[11px]">
                                {new Date(log.occurredAt).toLocaleTimeString()}
                              </td>
                              <td className="py-2 font-bold">{log.actionType}</td>
                              <td className="py-2">
                                {log.actorName}
                                {log.authorizerName ? ` (Auth: ${log.authorizerName})` : ""}
                              </td>
                              <td className="py-2 font-mono-tabular">
                                {formatMoney(log.deltaAmountBdt, state.settings.currency)}
                              </td>
                              <td className="py-2 text-[#5C5046]">{log.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
