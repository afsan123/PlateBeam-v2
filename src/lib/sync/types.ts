export type SyncStatus = "synced" | "syncing" | "offline_queued" | "conflict";

export interface SyncPacket {
  id: string;
  sequence: number;
  dependsOnPacketId?: string | null;
  entityType:
    | "restaurant_settings"
    | "dining_tables"
    | "table_sessions"
    | "group_cart_items"
    | "daypart_schedules"
    | "menu_items"
    | "ingredients"
    | "recipe_bom"
    | "orders"
    | "order_items"
    | "waiter_calls"
    | "payments"
    | "pos_terminals"
    | "staff_notifications"
    | "staff_users"
    | "cash_drawer_sessions"
    | "cash_movements"
    | "z_reports"
    | "audit_logs"
    | "guest_reviews";
  entityId: string;
  operation: "upsert" | "insert" | "update" | "delete";
  conflictTarget?: string;
  payload: Record<string, unknown>;
  match?: Record<string, unknown>;
  idempotencyKey?: string;
  attempts: number;
  lastError?: string | null;
  status: "pending" | "conflict";
  createdAt: string;
}
