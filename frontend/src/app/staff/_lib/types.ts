// Shapes of the backend responses the staff app reads (only the fields it uses).

export type ActiveRide = {
  id: string;
  ride_id?: string;
  rider_name: string;
  mobile: string;
  vehicle_id: string;
  battery_id?: string | null;
  package_name?: string | null;
  rental_start_date?: string | null;
  return_date?: string | null;
  expected_return_date?: string | null;
  status: string;
  rent?: string | number | null;
  deposit?: string | number | null;
  total?: string | number | null;
  registration_number?: string | null;
  vehicle_model?: string | null;
  battery_soc?: number | null;
  remaining_hours?: number | null;
  remaining_days?: number | null;
  is_overdue?: boolean;
  zone?: string | null;
};

export type ExtensionPlan = { id: string; label: string; hours: number; days: number; fare: number };

export type Vehicle = {
  id: string;
  code: string;
  registration_number?: string | null;
  vehicle_model?: string | null;
  evegah_model_name?: string | null;
  vehicle_status?: string | null;
  battery_pct?: number | null;
  battery_soc?: number | null;
  renter_name?: string | null;
  zone?: string | null;
  vehicle_category?: string | null;
  total_km_covered?: string | null;
};

export type Battery = {
  id: string;
  battery_id: string;
  status: string;
  soc: number | null;
  health?: number | null;
  cycles?: number | null;
  zone?: string | null;
  vehicle_number?: string | null;
  rider_name?: string | null;
};

export type Package = {
  id: string;
  name: string;
  price: number;
  deposit: number;
  duration_days?: number;
  duration_hours?: number;
  rate_type?: string;
  model?: string;
};

export type ZoneStats = {
  kpis: Record<string, { value: number | string; raw?: number; label: string }>;
  batteryStats?: { total: number; charged: number; medium: number; low: number; charging: number };
};

export type AttendanceSession = {
  id: string;
  clock_in_time: string;
  clock_out_time: string | null;
  elapsed_minutes: number;
  status: string;
  shift?: string;
  zone?: string;
  geofence_verified?: boolean;
};

export type Transaction = {
  id: string;
  ride_id?: string;
  rider_name: string;
  mobile: string;
  vehicle_model?: string | null;
  vehicle_number?: string | null;
  rental_type?: string;
  package_name?: string;
  start_date?: string;
  rental_status?: string;
  payment_status?: string;
  payment_mode?: string;
  total_amount?: number;
  amount_paid?: number;
  deposit?: number;
};

export type Ticket = {
  id: string;
  ticket_id: string;
  vehicle_code: string;
  issue_category: string;
  description?: string;
  priority?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  zone?: string;
  job_card_number?: string;
  assigned_technician?: string;
  parts_cost?: string | number | null;
  labor_cost?: string | number | null;
  items?: { name: string; qty: number; cost: number }[];
};
