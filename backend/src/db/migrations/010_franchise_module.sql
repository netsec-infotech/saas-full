-- Non-destructive Franchise Management SaaS Schema Extension (010_franchise_module.sql)
-- Reuses existing franchises, franchise_expenses, franchise_settlements, custom_domains, users, zones, vehicles.

ALTER TABLE franchises
  ADD COLUMN IF NOT EXISTS legal_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS business_type VARCHAR(100) DEFAULT 'LLP / Pvt Ltd',
  ADD COLUMN IF NOT EXISTS registration_number VARCHAR(100),
  ADD COLUMN IF NOT EXISTS gst_number VARCHAR(32),
  ADD COLUMN IF NOT EXISTS pan_number VARCHAR(32),
  ADD COLUMN IF NOT EXISTS alternate_mobile VARCHAR(30),
  ADD COLUMN IF NOT EXISTS website VARCHAR(255),
  ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(20),
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS owner_alternate_mobile VARCHAR(30),
  ADD COLUMN IF NOT EXISTS owner_address TEXT,
  ADD COLUMN IF NOT EXISTS owner_kyc_status VARCHAR(50) DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS subscription_plan_id INTEGER,
  ADD COLUMN IF NOT EXISTS subscription_plan_name VARCHAR(100) DEFAULT 'Growth',
  ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(50) DEFAULT 'Active',
  ADD COLUMN IF NOT EXISTS subscription_start DATE,
  ADD COLUMN IF NOT EXISTS subscription_expiry DATE,
  ADD COLUMN IF NOT EXISTS billing_cycle VARCHAR(30) DEFAULT 'monthly',
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(50) DEFAULT 'Approved',
  ADD COLUMN IF NOT EXISTS approved_by VARCHAR(150),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE franchise_expenses
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS vendor VARCHAR(255),
  ADD COLUMN IF NOT EXISTS attachment_url TEXT,
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(50) DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS approved_by VARCHAR(150),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS submitted_by_user_id UUID;

CREATE TABLE IF NOT EXISTS franchise_subscription_plans (
  id SERIAL PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  monthly_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  annual_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  vehicle_limit INTEGER NOT NULL DEFAULT 50,
  user_limit INTEGER NOT NULL DEFAULT 10,
  zone_limit INTEGER NOT NULL DEFAULT 3,
  trial_days INTEGER NOT NULL DEFAULT 0,
  features JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO franchise_subscription_plans (code, name, monthly_price, annual_price, vehicle_limit, user_limit, zone_limit, trial_days, features)
VALUES
  ('STARTER', 'Starter Hub', 9999.00, 99990.00, 25, 5, 1, 14, '["Rider Onboarding","Fleet Tracking","Basic Reports","WhatsApp Receipts"]'::jsonb),
  ('GROWTH', 'Growth Mobility', 24999.00, 249990.00, 100, 20, 5, 14, '["Multi-Zone Ops","Battery Swap & BMS","Expense Approvals","Split Payments","Custom Analytics"]'::jsonb),
  ('ENTERPRISE', 'Enterprise White-Label', 49999.00, 499990.00, 500, 100, 25, 30, '["Full White-Label","Custom Domain & SSL","API Access","Dedicated Support","Unlimited Exports"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS franchise_onboarding (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_no VARCHAR(60) UNIQUE NOT NULL,
  franchise_id UUID REFERENCES franchises(id) ON DELETE SET NULL,
  franchise_name VARCHAR(255) NOT NULL,
  legal_name VARCHAR(255),
  business_type VARCHAR(100),
  registration_number VARCHAR(100),
  gst_number VARCHAR(32),
  pan_number VARCHAR(32),
  business_email VARCHAR(255),
  contact_number VARCHAR(30),
  city VARCHAR(100),
  state VARCHAR(100),
  owner_name VARCHAR(255),
  owner_email VARCHAR(255),
  owner_mobile VARCHAR(30),
  selected_zones JSONB DEFAULT '[]'::jsonb,
  subscription_plan_id INTEGER,
  documents JSONB DEFAULT '[]'::jsonb,
  step_data JSONB DEFAULT '{}'::jsonb,
  status VARCHAR(50) NOT NULL DEFAULT 'Draft',
  submitted_by VARCHAR(150),
  reviewed_by VARCHAR(150),
  review_notes TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS franchise_zone_assignments (
  id SERIAL PRIMARY KEY,
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  zone_id INTEGER REFERENCES zones(id) ON DELETE CASCADE,
  zone_name VARCHAR(255) NOT NULL,
  is_primary BOOLEAN DEFAULT FALSE,
  zone_manager_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  assigned_by VARCHAR(150),
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  unassigned_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_fza_franchise ON franchise_zone_assignments(franchise_id);
CREATE INDEX IF NOT EXISTS idx_fza_zone ON franchise_zone_assignments(zone_id);

CREATE TABLE IF NOT EXISTS franchise_vehicle_assignments (
  id SERIAL PRIMARY KEY,
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE CASCADE,
  vehicle_code VARCHAR(100) NOT NULL,
  zone_name VARCHAR(255),
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  transfer_reason TEXT,
  assigned_by VARCHAR(150),
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  unassigned_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_fva_franchise ON franchise_vehicle_assignments(franchise_id);
CREATE INDEX IF NOT EXISTS idx_fva_vehicle ON franchise_vehicle_assignments(vehicle_id);

CREATE TABLE IF NOT EXISTS franchise_subscriptions (
  id SERIAL PRIMARY KEY,
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  plan_id INTEGER REFERENCES franchise_subscription_plans(id) ON DELETE SET NULL,
  plan_name VARCHAR(100) NOT NULL,
  billing_cycle VARCHAR(30) NOT NULL DEFAULT 'monthly',
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  vehicle_limit INTEGER DEFAULT 50,
  user_limit INTEGER DEFAULT 10,
  zone_limit INTEGER DEFAULT 3,
  features JSONB DEFAULT '[]'::jsonb,
  status VARCHAR(40) NOT NULL DEFAULT 'Active',
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  next_billing_date DATE,
  expiry_date DATE,
  auto_renew BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_fsub_franchise ON franchise_subscriptions(franchise_id);

CREATE TABLE IF NOT EXISTS franchise_invoices (
  id SERIAL PRIMARY KEY,
  invoice_number VARCHAR(80) UNIQUE NOT NULL,
  franchise_id UUID NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  subscription_id INTEGER REFERENCES franchise_subscriptions(id) ON DELETE SET NULL,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(40) NOT NULL DEFAULT 'Issued',
  due_date DATE,
  paid_date TIMESTAMPTZ,
  payment_reference VARCHAR(120),
  line_items JSONB DEFAULT '[]'::jsonb,
  idempotency_key VARCHAR(120) UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_finv_franchise ON franchise_invoices(franchise_id);

CREATE TABLE IF NOT EXISTS franchise_white_label_settings (
  id SERIAL PRIMARY KEY,
  franchise_id UUID UNIQUE NOT NULL REFERENCES franchises(id) ON DELETE CASCADE,
  display_name VARCHAR(255),
  custom_domain VARCHAR(255) UNIQUE,
  logo_url TEXT,
  favicon_url TEXT,
  primary_color VARCHAR(32) DEFAULT '#2A195C',
  secondary_color VARCHAR(32) DEFAULT '#111827',
  background_color VARCHAR(32) DEFAULT '#F8FAFC',
  contact_email VARCHAR(255),
  contact_phone VARCHAR(50),
  address TEXT,
  footer_text TEXT,
  theme_config JSONB DEFAULT '{}'::jsonb,
  domain_verified BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
