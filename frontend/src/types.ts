export type Role = "ADMIN" | "AUDITOR" | "TECHNICIAN";
export interface User { id: number; username: string; role: Role; is_active: boolean }
export interface Pallet {
  id: number; pallet_number: string; barcode: string; item_name: string; quantity: number;
  location_code: string | null; status: "in_storage" | "unloaded";
  created_at: string; updated_at: string; unloaded_at: string | null;
}
export interface GridLocation {
  id: number; code: string; row_label: string; col_number: number;
  kind: "transfer" | "storage"; occupied: boolean; pallet: Pallet | null;
}
export interface ShuttleStatus {
  id: number; identifier: string; status: "IDLE" | "MOVING" | "CHARGING" | "MAINTENANCE";
  battery_percentage: number; last_updated: string;
}
export interface MapResponse {
  locations: GridLocation[]; shuttle: ShuttleStatus | null;
  summary: { total_storage: number; occupied_count: number; free_count: number };
  server_time: string;
}
export interface SnapshotPoint { date: string; occupied_count: number; free_count: number }
export interface AuditorResponse {
  current: { total_storage: number; occupied_count: number; free_count: number; utilization_pct: number };
  history_7d: SnapshotPoint[]; metric_definition: string; active_pallets: Pallet[];
}
