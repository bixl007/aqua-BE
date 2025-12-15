-- ============================================
-- NAHIARA E-COMMERCE PLATFORM
-- PostgreSQL Database Schema
-- ============================================
-- Run this file to create all tables and indexes
-- Command: psql -U aquabackend -d nahiara_db -f schema.sql
-- ============================================

-- Enable UUID extension (required for sessions table)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  sku VARCHAR(100) UNIQUE NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('book', 'card_game')),
  price_eur DECIMAL(10, 2) NOT NULL,
  price_usd DECIMAL(10, 2) NOT NULL,
  digital_price_eur DECIMAL(10, 2),
  digital_price_usd DECIMAL(10, 2),
  image_url VARCHAR(500),
  digital_file_url VARCHAR(500),
  stock_quantity INTEGER DEFAULT 0,
  is_digital BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE products IS 'Product catalog for books and card games';
COMMENT ON COLUMN products.type IS 'Product type: book or card_game';
COMMENT ON COLUMN products.is_digital IS 'If true, product is delivered digitally';

-- ============================================
-- CUSTOMERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  address JSONB,
  gdpr_consent BOOLEAN DEFAULT false,
  marketing_consent BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);
CREATE INDEX IF NOT EXISTS idx_customers_deleted_at ON customers(deleted_at);

COMMENT ON TABLE customers IS 'Customer information with GDPR compliance';
COMMENT ON COLUMN customers.address IS 'JSON object containing shipping/billing address';
COMMENT ON COLUMN customers.deleted_at IS 'Soft delete timestamp for GDPR right to be forgotten';

-- ============================================
-- ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number VARCHAR(100) UNIQUE NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(50),
  shipping_address JSONB,
  billing_address JSONB,
  currency VARCHAR(3) NOT NULL CHECK (currency IN ('eur', 'usd', 'gbp', 'jpy')),
  total_amount DECIMAL(10, 2) NOT NULL,
  payment_intent_id VARCHAR(255),
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled', 'failed', 'refunded')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_intent ON orders(payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

COMMENT ON TABLE orders IS 'Customer orders with payment and shipping information';
COMMENT ON COLUMN orders.order_number IS 'Unique order identifier (e.g., ORD-20251118-1234)';
COMMENT ON COLUMN orders.status IS 'Order status: pending, processing, completed, cancelled, failed, refunded';
COMMENT ON COLUMN orders.payment_intent_id IS 'Stripe payment intent ID';

-- ============================================
-- ORDER ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  product_name VARCHAR(255) NOT NULL,
  product_sku VARCHAR(100),
  quantity INTEGER NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  is_digital BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);

COMMENT ON TABLE order_items IS 'Individual items within an order';
COMMENT ON COLUMN order_items.order_id IS 'Reference to orders table';
COMMENT ON COLUMN order_items.product_id IS 'Reference to products table (can be NULL if product deleted)';

-- ============================================
-- SESSIONS TABLE (No-Login Session Tracking)
-- ============================================
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id VARCHAR(255) UNIQUE NOT NULL,
  device_fingerprint VARCHAR(255),
  ip_address VARCHAR(45),
  user_agent TEXT,
  country VARCHAR(2),
  city VARCHAR(100),
  first_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  gdpr_consent BOOLEAN DEFAULT false,
  tracking_enabled BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_session_id ON sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_device_fingerprint ON sessions(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON sessions(last_seen);
CREATE INDEX IF NOT EXISTS idx_sessions_ip_address ON sessions(ip_address);

COMMENT ON TABLE sessions IS 'Anonymous user sessions for no-login e-commerce';
COMMENT ON COLUMN sessions.session_id IS 'Client-side session identifier (UUID)';
COMMENT ON COLUMN sessions.device_fingerprint IS 'Browser/device fingerprint hash';
COMMENT ON COLUMN sessions.ip_address IS 'User IP address for geolocation';

-- ============================================
-- SESSION ACTIVITIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS session_activities (
  id SERIAL PRIMARY KEY,
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  activity_type VARCHAR(50) NOT NULL,
  activity_data JSONB DEFAULT '{}',
  page_url VARCHAR(500),
  referrer VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activities_session_id ON session_activities(session_id);
CREATE INDEX IF NOT EXISTS idx_activities_created_at ON session_activities(created_at);
CREATE INDEX IF NOT EXISTS idx_activities_type ON session_activities(activity_type);

COMMENT ON TABLE session_activities IS 'User activity tracking for analytics';
COMMENT ON COLUMN session_activities.activity_type IS 'Type: page_view, product_view, cart_action, checkout_start, etc.';

-- ============================================
-- SESSION PREFERENCES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS session_preferences (
  session_id UUID PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
  currency VARCHAR(3) DEFAULT 'eur',
  language VARCHAR(10) DEFAULT 'en',
  theme VARCHAR(20) DEFAULT 'light',
  preferences JSONB DEFAULT '{}',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

COMMENT ON TABLE session_preferences IS 'User preferences per session (currency, language, theme)';

-- ============================================
-- INVOICES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS invoices (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  invoice_number VARCHAR(100) UNIQUE NOT NULL,
  pdf_url VARCHAR(500),
  pdf_path VARCHAR(500),
  total_amount DECIMAL(10, 2) NOT NULL,
  currency VARCHAR(3) NOT NULL,
  status VARCHAR(50) DEFAULT 'generated' CHECK (status IN ('generated', 'sent', 'viewed')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);

COMMENT ON TABLE invoices IS 'PDF invoices generated after order completion';
COMMENT ON COLUMN invoices.invoice_number IS 'Unique invoice identifier (e.g., INV-20251118-1234)';

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_customers_updated_at ON customers;
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sessions_updated_at ON sessions;
CREATE TRIGGER update_sessions_updated_at BEFORE UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_invoices_updated_at ON invoices;
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- VIEWS (Optional - Helpful for Queries)
-- ============================================

-- View: Orders with customer details
CREATE OR REPLACE VIEW orders_with_customer AS
SELECT 
  o.*,
  c.phone as customer_phone_from_profile,
  c.gdpr_consent as customer_gdpr_consent,
  c.marketing_consent as customer_marketing_consent
FROM orders o
LEFT JOIN customers c ON o.customer_email = c.email;

-- View: Order summary
CREATE OR REPLACE VIEW order_summary AS
SELECT 
  o.id,
  o.order_number,
  o.customer_email,
  o.customer_name,
  o.total_amount,
  o.currency,
  o.status,
  o.created_at,
  COUNT(oi.id) as items_count,
  SUM(oi.quantity) as total_quantity
FROM orders o
LEFT JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id, o.order_number, o.customer_email, o.customer_name, 
         o.total_amount, o.currency, o.status, o.created_at;

-- ============================================
-- INITIAL DATA (Optional)
-- ============================================

-- You can add seed data here or run seed.js separately
-- Example:
-- INSERT INTO products (name, description, sku, type, price_eur, price_usd, stock_quantity)
-- VALUES ('Nahiara Volume I', 'Book description', 'BOOK-001', 'book', 25.00, 28.00, 100);

-- ============================================
-- PERMISSIONS (Grant access to application user)
-- ============================================

-- Grant all privileges to aquabackend
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO aquabackend;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO aquabackend;

-- Grant future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA public 
  GRANT ALL ON TABLES TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public 
  GRANT ALL ON SEQUENCES TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public 
  GRANT EXECUTE ON FUNCTIONS TO aquabackend;

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Check all tables
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

-- Check all indexes
SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename, indexname;

-- Show table sizes
SELECT 
  relname as table_name,
  pg_size_pretty(pg_total_relation_size(relid)) as size
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC;

-- ============================================
-- SUCCESS MESSAGE
-- ============================================
DO $$ 
BEGIN
  RAISE NOTICE '✅ Database schema created successfully!';
  RAISE NOTICE '📊 Tables: products, customers, orders, order_items, sessions, session_activities, session_preferences, invoices';
  RAISE NOTICE '🔍 Run: SELECT tablename FROM pg_tables WHERE schemaname = ''public'';';
END $$;

