export type CurrencyCode = "BDT" | "USD";

export type TableStatus =
  | "available"
  | "reserved_locked"
  | "seated"
  | "ordered"
  | "preparing"
  | "ready"
  | "served"
  | "payment_requested"
  | "paid"
  | "dirty"
  | "bussing"
  | "cleaning";

export type OrderStatus = "ordered" | "preparing" | "ready" | "served";

export type CourseStatus =
  | "held"
  | "scheduled"
  | "fired"
  | "ready_at_pass"
  | "bumped"
  | "recalled";

export type PaymentMethod = "cash" | "pos" | "digital";

export type PaymentStatus = "requested" | "confirmed";

export type SplitMode = "full" | "equal" | "by_item";

export type KitchenStation =
  | "grill"
  | "fry"
  | "cold"
  | "dessert"
  | "bar_well"
  | "mains";

export type CourseTag = "beverage" | "starter" | "main" | "dessert";

export type AllergySeverity = "none" | "preference" | "severe_allergy";

export type OrderItemStatus =
  | "active"
  | "station_bumped"
  | "expo_bumped"
  | "voided"
  | "cancelled";

export type StaffRole =
  | "host"
  | "waiter"
  | "runner"
  | "busser"
  | "cashier"
  | "cook"
  | "bartender"
  | "expo"
  | "manager"
  | "owner"
  | "auditor";

export type NotificationType =
  | "arrival"
  | "order"
  | "waiter_call"
  | "payment_request"
  | "payment_confirmed"
  | "kitchen_86"
  | "void_request"
  | "table_dirty";

export interface ModifierOption {
  id: string;
  label: string;
  upchargeBdt: number;
}

export interface MenuModifierGroup {
  id: string;
  name: string;
  required: boolean;
  multiSelect?: boolean;
  options: ModifierOption[];
}

export interface DiningTable {
  tableNumber: number;
  label: string;
  capacity: number;
  section: string;
  status: TableStatus;
  guestCount: number;
  assignedWaiter: string;
  seatedAt: string | null;
  activeSessionId?: string | null;
  mergedIntoTable?: number | null;
  upcomingReservationAt?: string | null;
  departedDirtyAt?: string | null;
  readyAt?: string | null;
}

export interface TableSession {
  id: string;
  tableNumber: number;
  sessionToken: string;
  guestCount: number;
  sourceType: "walk_in" | "waitlist" | "reservation";
  assignedWaiter: string;
  vipFlags: string[];
  allergenFlags: string[];
  status: "active" | "payment_pending" | "paid_still_seated" | "closed";
  seatedAt: string;
  closedAt?: string | null;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: "Starters" | "Mains" | "Grills" | "Beverages" | "Desserts";
  priceBdt: number;
  prepMinutes: number;
  available: boolean;
  station: KitchenStation;
  course: CourseTag;
  allergenTags: string[];
  modifierGroups: MenuModifierGroup[];
  costBdt: number;
}

export interface IngredientItem {
  id: string;
  name: string;
  unit: string;
  stockQty: number;
  lowStockThreshold: number;
  is86d: boolean;
}

export interface RecipeBomEntry {
  menuItemId: string;
  ingredientId: string;
  qtyPerServing: number;
}

export interface SelectedModifier {
  groupName: string;
  optionLabel: string;
  upchargeBdt: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceBdt: number;
  seatNumber: number;
  guestName?: string;
  station: KitchenStation;
  course: CourseTag;
  modifiers: SelectedModifier[];
  modifierUpchargeBdt: number;
  allergySeverity: AllergySeverity;
  allergenTags: string[];
  allergyNote?: string;
  itemStatus: OrderItemStatus;
  ticketType: "standard" | "refire" | "remake";
  reasonCode?: string;
  stationBumpedAt?: string | null;
  expoVerifiedBy?: string | null;
  runnerAllergyAckAt?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  tableNumber: number;
  sessionId?: string | null;
  status: OrderStatus;
  courseNumber: number;
  courseStatus: CourseStatus;
  items: OrderItem[];
  totalBdt: number;
  firedAt: string;
  bumpedAt?: string | null;
  createdAt: string;
}

export interface WaiterCall {
  id: string;
  tableNumber: number;
  reason: string;
  status: "pending" | "acknowledged" | "resolved";
  createdAt: string;
}

export interface PaymentRequest {
  id: string;
  tableNumber: number;
  sessionId?: string | null;
  method: PaymentMethod;
  splitMode: SplitMode;
  amountBdt: number;
  subtotalBdt: number;
  vatBdt: number;
  serviceChargeBdt: number;
  discountBdt: number;
  tipBdt: number;
  itemIds: string[];
  status: PaymentStatus;
  receiptRequested: boolean;
  reference: string | null;
  confirmedBy?: string | null;
  confirmedAt?: string | null;
  createdAt: string;
}

export interface StaffNotification {
  id: string;
  type: NotificationType;
  tableNumber: number;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface StaffUser {
  id: string;
  name: string;
  role: StaffRole;
  pinCode: string;
  station?: KitchenStation | "expo" | null;
  active: boolean;
}

export interface CashMovement {
  id: string;
  drawerSessionId: string;
  type: "paid_in" | "paid_out" | "safe_drop";
  amountBdt: number;
  reasonCode: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface CashDrawerSession {
  id: string;
  cashierName: string;
  status: "open" | "blind_counted" | "closed_reconciled";
  businessDate: string;
  openingFloatBdt: number;
  expectedCashBdt: number;
  countedCashBdt: number | null;
  varianceBdt: number | null;
  openedAt: string;
  closedAt: string | null;
  approvedBy?: string | null;
}

export interface ZReport {
  id: string;
  sequentialZNumber: number;
  businessDate: string;
  grossSalesBdt: number;
  discountsBdt: number;
  voidsBdt: number;
  netSalesBdt: number;
  vatBdt: number;
  serviceChargeBdt: number;
  tipsBdt: number;
  cashTotalBdt: number;
  posTotalBdt: number;
  digitalTotalBdt: number;
  generatedBy: string;
  lockedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  actorRole: string;
  authorizerName?: string | null;
  actionType: string;
  entityType: string;
  entityId: string;
  deltaAmountBdt: number;
  reasonCode?: string | null;
  note?: string | null;
  occurredAt: string;
}

export interface RestaurantSettings {
  name: string;
  currency: CurrencyCode;
  vatPct: number;
  serviceChargePct: number;
  autoGratMinParty: number;
  businessDayCutoffHour: number;
}

export interface PlateBeamState {
  settings: RestaurantSettings;
  tables: DiningTable[];
  sessions: TableSession[];
  menuItems: MenuItem[];
  ingredients: IngredientItem[];
  recipeBom: RecipeBomEntry[];
  orders: Order[];
  waiterCalls: WaiterCall[];
  payments: PaymentRequest[];
  notifications: StaffNotification[];
  staffUsers: StaffUser[];
  cashDrawers: CashDrawerSession[];
  cashMovements: CashMovement[];
  zReports: ZReport[];
  auditLogs: AuditLogEntry[];
}
