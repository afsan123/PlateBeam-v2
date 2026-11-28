import type {
  AuditLogEntry,
  CashDrawerSession,
  CashMovement,
  DaypartSchedule,
  DiningTable,
  GroupCartItem,
  GuestReview,
  IngredientItem,
  MenuItem,
  Order,
  OrderItem,
  PaymentRequest,
  PosTerminal,
  RecipeBomEntry,
  RestaurantSettings,
  StaffNotification,
  StaffUser,
  TableSession,
  WaiterCall,
  ZReport,
} from "@/lib/types";

export function mapSettingsRow(row: Record<string, unknown>): RestaurantSettings {
  return {
    name: String(row.name ?? "Saffron & Ember"),
    currency: (row.currency as "BDT" | "USD") ?? "BDT",
    vatPct: Number(row.vat_pct ?? 5),
    serviceChargePct: Number(row.service_charge_pct ?? 10),
    autoGratMinParty: Number(row.auto_grat_min_party ?? 6),
    businessDayCutoffHour: Number(row.business_day_cutoff_hour ?? 4),
    snfEnabled: row.snf_enabled !== undefined ? Boolean(row.snf_enabled) : true,
    snfMaxTxnBdt: row.snf_max_txn_bdt !== undefined ? Number(row.snf_max_txn_bdt) : 15000,
    allowManualKeyIn: Boolean(row.allow_manual_key_in ?? false),
    staffingMode: (row.staffing_mode as RestaurantSettings["staffingMode"]) ?? "lean_crew",
    supplierBin: (row.supplier_bin as string | undefined) ?? "001234567-0101",
    wifiSsid: (row.wifi_ssid as string | undefined) ?? "Saffron_Guest",
    wifiPassword: (row.wifi_password as string | undefined) ?? "platebeam2026",
    googleReviewUrl: (row.google_review_url as string | undefined) ?? undefined,
  };
}

export function mapTableRow(row: Record<string, unknown>, prev?: DiningTable): DiningTable {
  return {
    tableNumber: Number(row.table_number),
    label: String(row.label ?? prev?.label ?? `Table ${row.table_number}`),
    capacity: Number(row.capacity ?? prev?.capacity ?? 4),
    section: String(row.section ?? prev?.section ?? "Main Hall"),
    status: (row.status as DiningTable["status"]) ?? "available",
    guestCount: Number(row.guest_count ?? 0),
    assignedWaiter: String(row.assigned_waiter ?? prev?.assignedWaiter ?? "Karim"),
    seatedAt: (row.seated_at as string | null) ?? null,
    activeSessionId: (row.active_session_id as string | null) ?? null,
    mergedIntoTable:
      row.merged_into_table !== undefined ? (row.merged_into_table as number | null) : null,
    upcomingReservationAt: (row.upcoming_reservation_at as string | null) ?? null,
    departedDirtyAt: (row.departed_dirty_at as string | null) ?? null,
    readyAt: (row.ready_at as string | null) ?? null,
  };
}

export function mapSessionRow(row: Record<string, unknown>): TableSession {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    sessionToken: String(row.session_token),
    guestCount: Number(row.guest_count ?? 1),
    sourceType: (row.source_type as TableSession["sourceType"]) ?? "walk_in",
    assignedWaiter: String(row.assigned_waiter ?? "Karim"),
    vipFlags: Array.isArray(row.vip_flags) ? (row.vip_flags as string[]) : [],
    allergenFlags: Array.isArray(row.allergen_flags) ? (row.allergen_flags as string[]) : [],
    status: (row.status as TableSession["status"]) ?? "active",
    seatedAt: String(row.seated_at ?? new Date().toISOString()),
    closedAt: (row.closed_at as string | null) ?? null,
  };
}

export function mapGroupCartRow(row: Record<string, unknown>): GroupCartItem {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    sessionId: (row.session_id as string | null) ?? null,
    menuItemId: String(row.menu_item_id),
    seatNumber: Number(row.seat_number ?? 1),
    guestName: String(row.guest_name ?? "Guest"),
    quantity: Number(row.quantity ?? 1),
    selectedModifiers: Array.isArray(row.selected_modifiers)
      ? (row.selected_modifiers as GroupCartItem["selectedModifiers"])
      : [],
    notes: (row.notes as string | undefined) ?? undefined,
    allergenTags: Array.isArray(row.allergens) ? (row.allergens as string[]) : [],
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

export function mapDaypartRow(row: Record<string, unknown>): DaypartSchedule {
  return {
    id: String(row.id),
    name: String(row.name),
    startTime: String(row.start_time).slice(0, 5),
    endTime: String(row.end_time).slice(0, 5),
    daysOfWeek: Array.isArray(row.days_of_week) ? (row.days_of_week as number[]) : [0, 1, 2, 3, 4, 5, 6],
    graceWindowMinutes: Number(row.grace_window_minutes ?? 15),
    active: Boolean(row.active ?? true),
  };
}

export function mapMenuItemRow(row: Record<string, unknown>, prev?: MenuItem): MenuItem {
  return {
    id: String(row.id),
    name: String(row.name ?? prev?.name ?? "Dish"),
    description: String(row.description ?? prev?.description ?? ""),
    category: (row.category as MenuItem["category"]) ?? prev?.category ?? "Mains",
    priceBdt: Number(row.price_bdt ?? prev?.priceBdt ?? 0),
    promoPriceBdt:
      row.promo_price_bdt != null ? Number(row.promo_price_bdt) : prev?.promoPriceBdt ?? null,
    imageUrl:
      row.image_url !== undefined ? (row.image_url as string | null) : prev?.imageUrl ?? null,
    prepMinutes: Number(row.prep_minutes ?? prev?.prepMinutes ?? 12),
    available: Boolean(row.available ?? true),
    isVeg: row.is_veg !== undefined ? Boolean(row.is_veg) : prev?.isVeg ?? false,
    spiceLevel: (row.spice_level as MenuItem["spiceLevel"]) ?? prev?.spiceLevel ?? "mild",
    station: (row.station as MenuItem["station"]) ?? prev?.station ?? "mains",
    course: (row.course as MenuItem["course"]) ?? prev?.course ?? "main",
    allergenTags: Array.isArray(row.allergen_tags)
      ? (row.allergen_tags as string[])
      : prev?.allergenTags ?? [],
    modifierGroups: Array.isArray(row.modifier_groups) && (row.modifier_groups as unknown[]).length > 0
      ? (row.modifier_groups as MenuItem["modifierGroups"])
      : prev?.modifierGroups ?? [],
    costBdt: Number(row.cost_bdt ?? prev?.costBdt ?? 0),
    dayparts: Array.isArray(row.dayparts) ? (row.dayparts as string[]) : prev?.dayparts ?? [],
  };
}

export function mapIngredientRow(row: Record<string, unknown>): IngredientItem {
  return {
    id: String(row.id),
    name: String(row.name),
    unit: String(row.unit ?? "portions"),
    stockQty: Number(row.stock_qty ?? 0),
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    is86d: Boolean(row.is_86d ?? false),
  };
}

export function mapRecipeBomRow(row: Record<string, unknown>): RecipeBomEntry {
  return {
    menuItemId: String(row.menu_item_id),
    ingredientId: String(row.ingredient_id),
    qtyPerServing: Number(row.qty_per_serving ?? 1),
  };
}

export function mapOrderItemRow(row: Record<string, unknown>): OrderItem & { orderId: string } {
  return {
    orderId: String(row.order_id),
    id: String(row.id),
    menuItemId: String(row.menu_item_id),
    name: String(row.name),
    quantity: Number(row.quantity ?? 1),
    unitPriceBdt: Number(row.unit_price_bdt ?? 0),
    seatNumber: Number(row.seat_number ?? 1),
    guestName: (row.guest_name as string | undefined) ?? undefined,
    station: (row.station as OrderItem["station"]) ?? "mains",
    course: (row.course as OrderItem["course"]) ?? "main",
    modifiers: Array.isArray(row.modifiers) ? (row.modifiers as OrderItem["modifiers"]) : [],
    modifierUpchargeBdt: Number(row.modifier_upcharge_bdt ?? 0),
    allergySeverity: (row.allergy_severity as OrderItem["allergySeverity"]) ?? "none",
    allergenTags: Array.isArray(row.allergen_tags) ? (row.allergen_tags as string[]) : [],
    allergyNote: (row.allergy_note as string | undefined) ?? undefined,
    itemStatus: (row.item_status as OrderItem["itemStatus"]) ?? "active",
    ticketType: (row.ticket_type as OrderItem["ticketType"]) ?? "standard",
    reasonCode: (row.reason_code as string | undefined) ?? undefined,
    stationBumpedAt: (row.station_bumped_at as string | null) ?? null,
    expoVerifiedBy: (row.expo_verified_by as string | null) ?? null,
    runnerAllergyAckAt: (row.runner_allergy_ack_at as string | null) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapOrderRow(row: Record<string, unknown>, existingItems: OrderItem[] = []): Order {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    sessionId: (row.session_id as string | null) ?? null,
    status: (row.status as Order["status"]) ?? "ordered",
    courseNumber: Number(row.course_number ?? 1),
    courseStatus: (row.course_status as Order["courseStatus"]) ?? "fired",
    items: existingItems,
    totalBdt: Number(row.total_bdt ?? 0),
    firedAt: String(row.fired_at ?? row.created_at ?? new Date().toISOString()),
    targetReadyAt: (row.target_ready_at as string | null) ?? null,
    bumpedAt: (row.bumped_at as string | null) ?? null,
    claimedByWaiter: (row.claimed_by_waiter as string | null) ?? null,
    idempotencyKey: (row.idempotency_key as string | undefined) ?? undefined,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapWaiterCallRow(row: Record<string, unknown>): WaiterCall {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    reason: String(row.reason),
    status: (row.status as WaiterCall["status"]) ?? "pending",
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapPaymentRow(row: Record<string, unknown>): PaymentRequest {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    sessionId: (row.session_id as string | null) ?? null,
    method: (row.method as PaymentRequest["method"]) ?? "cash",
    splitMode: (row.split_mode as PaymentRequest["splitMode"]) ?? "full",
    amountBdt: Number(row.amount_bdt ?? 0),
    subtotalBdt: Number(row.subtotal_bdt ?? 0),
    vatBdt: Number(row.vat_bdt ?? 0),
    serviceChargeBdt: Number(row.service_charge_bdt ?? 0),
    discountBdt: Number(row.discount_bdt ?? 0),
    tipBdt: Number(row.tip_bdt ?? 0),
    itemIds: Array.isArray(row.item_ids) ? (row.item_ids as string[]) : [],
    itemAllocations: Array.isArray(row.item_allocations)
      ? (row.item_allocations as PaymentRequest["itemAllocations"])
      : [],
    idempotencyKey: (row.idempotency_key as string | undefined) ?? undefined,
    status: (row.status as PaymentRequest["status"]) ?? "requested",
    receiptRequested: Boolean(row.receipt_requested ?? false),
    reference: (row.reference as string | null) ?? null,
    mfsTrxId: (row.mfs_trx_id as string | null) ?? null,
    confirmedBy: (row.confirmed_by as string | null) ?? null,
    confirmedAt: (row.confirmed_at as string | null) ?? null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapPosTerminalRow(row: Record<string, unknown>): PosTerminal {
  return {
    id: String(row.id),
    label: String(row.label ?? "POS-1"),
    provider: String(row.provider ?? "Bank EDC"),
    status: (row.status as PosTerminal["status"]) ?? "at_desk",
    assignedWaiter: (row.assigned_waiter as string | null) ?? null,
    tableNumber: row.table_number != null ? Number(row.table_number) : null,
    checkedOutAt: (row.checked_out_at as string | null) ?? null,
  };
}

export function mapNotificationRow(row: Record<string, unknown>): StaffNotification {
  return {
    id: String(row.id),
    type: (row.type as StaffNotification["type"]) ?? "order",
    tableNumber: Number(row.table_number),
    message: String(row.message),
    read: Boolean(row.read ?? false),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapStaffUserRow(row: Record<string, unknown>): StaffUser {
  return {
    id: String(row.id),
    name: String(row.name),
    role: row.role as StaffUser["role"],
    pinCode: String(row.pin_code ?? "****"),
    station: (row.station as StaffUser["station"]) ?? null,
    active: Boolean(row.active ?? true),
  };
}

export function mapCashDrawerRow(row: Record<string, unknown>): CashDrawerSession {
  return {
    id: String(row.id),
    cashierName: String(row.cashier_name),
    status: (row.status as CashDrawerSession["status"]) ?? "open",
    businessDate: String(row.business_date),
    openingFloatBdt: Number(row.opening_float_bdt ?? 0),
    expectedCashBdt: Number(row.expected_cash_bdt ?? 0),
    countedCashBdt: row.counted_cash_bdt !== null && row.counted_cash_bdt !== undefined ? Number(row.counted_cash_bdt) : null,
    varianceBdt: row.variance_bdt !== null && row.variance_bdt !== undefined ? Number(row.variance_bdt) : null,
    openedAt: String(row.opened_at ?? new Date().toISOString()),
    closedAt: (row.closed_at as string | null) ?? null,
    approvedBy: (row.approved_by as string | null) ?? null,
  };
}

export function mapCashMovementRow(row: Record<string, unknown>): CashMovement {
  return {
    id: String(row.id),
    drawerSessionId: String(row.drawer_session_id),
    type: (row.type as CashMovement["type"]) ?? "paid_out",
    amountBdt: Number(row.amount_bdt ?? 0),
    reasonCode: String(row.reason_code ?? "GENERAL"),
    note: (row.note as string | undefined) ?? undefined,
    createdBy: String(row.created_by),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

export function mapZReportRow(row: Record<string, unknown>): ZReport {
  return {
    id: String(row.id),
    sequentialZNumber: Number(row.sequential_z_number),
    businessDate: String(row.business_date),
    grossSalesBdt: Number(row.gross_sales_bdt ?? 0),
    discountsBdt: Number(row.discounts_bdt ?? 0),
    voidsBdt: Number(row.voids_bdt ?? 0),
    netSalesBdt: Number(row.net_sales_bdt ?? 0),
    vatBdt: Number(row.vat_bdt ?? 0),
    serviceChargeBdt: Number(row.service_charge_bdt ?? 0),
    tipsBdt: Number(row.tips_bdt ?? 0),
    cashTotalBdt: Number(row.cash_total_bdt ?? 0),
    posTotalBdt: Number(row.pos_total_bdt ?? 0),
    digitalTotalBdt: Number(row.digital_total_bdt ?? 0),
    generatedBy: String(row.generated_by),
    lockedAt: String(row.locked_at ?? new Date().toISOString()),
  };
}

export function mapAuditRow(row: Record<string, unknown>): AuditLogEntry {
  return {
    id: String(row.id),
    actorName: String(row.actor_name),
    actorRole: String(row.actor_role),
    authorizerName: (row.authorizer_name as string | null) ?? null,
    actionType: String(row.action_type),
    entityType: String(row.entity_type),
    entityId: String(row.entity_id),
    deltaAmountBdt: Number(row.delta_amount_bdt ?? 0),
    reasonCode: (row.reason_code as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    occurredAt: String(row.occurred_at ?? new Date().toISOString()),
  };
}

export function mapGuestReviewRow(row: Record<string, unknown>): GuestReview {
  return {
    id: String(row.id),
    tableNumber: Number(row.table_number),
    sessionId: (row.session_id as string | null) ?? null,
    rating: Number(row.rating ?? 5),
    comment: (row.comment as string | null) ?? null,
    routedTo: (row.routed_to as GuestReview["routedTo"]) ?? "google_reviews",
    resolved: Boolean(row.resolved ?? true),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}
