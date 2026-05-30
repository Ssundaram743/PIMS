CREATE SEQUENCE category_seq START WITH 1;
CREATE SEQUENCE supplier_seq START WITH 1;
CREATE SEQUENCE warehouse_seq START WITH 1;
CREATE SEQUENCE product_seq START WITH 1;
CREATE SEQUENCE inventory_seq START WITH 1;
CREATE SEQUENCE transaction_seq START WITH 1;
CREATE SEQUENCE po_seq START WITH 1;
CREATE SEQUENCE po_line_seq START WITH 1;
CREATE SEQUENCE transfer_seq START WITH 1;
CREATE SEQUENCE transfer_line_seq START WITH 1;
CREATE SEQUENCE alert_seq START WITH 1;
CREATE SEQUENCE user_seq START WITH 1;
CREATE SEQUENCE category_suppliers_seq START WITH 1;



CREATE TABLE product_categories (
  id NUMBER PRIMARY KEY,
  name VARCHAR2(100) NOT NULL,
  description VARCHAR2(500),
  parent_id NUMBER REFERENCES product_categories(id),
  is_active NUMBER(1) DEFAULT 1 NOT NULL,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
  updated_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT chk_cat_active CHECK (is_active IN (0,1))
);

CREATE TABLE suppliers (
  id NUMBER PRIMARY KEY,
  name VARCHAR2(200) NOT NULL,
  contact_name VARCHAR2(100),
  email VARCHAR2(150) UNIQUE,
  phone VARCHAR2(30),
  address VARCHAR2(500),
  payment_terms NUMBER(3) DEFAULT 30 CHECK (payment_terms>0),
  lead_time_days NUMBER(3) DEFAULT 7,
  is_active NUMBER(1) DEFAULT 1 NOT NULL,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  updated_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  CONSTRAINT chk_sup_active CHECK (is_active IN (0,1))
);

CREATE TABLE warehouses (
  id NUMBER PRIMARY KEY,
  name VARCHAR2(200) NOT NULL,
  code VARCHAR2(20) UNIQUE NOT NULL,
  address VARCHAR2(500) NOT NULL,
  city VARCHAR2(100) NOT NULL,
  state VARCHAR2(100),
  country VARCHAR2(100) DEFAULT 'US',
  capacity NUMBER(12,2) CHECK (capacity>0),
  is_active NUMBER(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  updated_at TIMESTAMP DEFAULT SYSTIMESTAMP
);

CREATE TABLE app_users (
  id NUMBER PRIMARY KEY,
  username VARCHAR2(50) UNIQUE,
  email VARCHAR2(150) UNIQUE,
  password_hash VARCHAR2(255),
  role VARCHAR2(20) CHECK (role IN ('VIEWER','OPERATOR','ADMIN')),
  is_active NUMBER(1) DEFAULT 1
);


CREATE TABLE category_suppliers (
  id NUMBER PRIMARY KEY,
  category_id NUMBER NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  supplier_id NUMBER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP,
  CONSTRAINT uq_cat_sup UNIQUE(category_id, supplier_id)
);

CREATE INDEX idx_cat_sup_cat ON category_suppliers(category_id);
CREATE INDEX idx_cat_sup_sup ON category_suppliers(supplier_id);

CREATE TABLE products (
  id NUMBER PRIMARY KEY,
  sku VARCHAR2(50) UNIQUE,
  name VARCHAR2(200),
  category_id NUMBER REFERENCES product_categories(id),
  unit_cost NUMBER(12,4),
  selling_price NUMBER(12,4),
  reorder_threshold NUMBER DEFAULT 0
);

CREATE TABLE inventory (
  id NUMBER PRIMARY KEY,
  warehouse_id NUMBER REFERENCES warehouses(id),
  product_id NUMBER REFERENCES products(id),
  quantity_on_hand NUMBER DEFAULT 0,
  quantity_reserved NUMBER DEFAULT 0,
  CONSTRAINT uq_inv UNIQUE(warehouse_id,product_id)
);

CREATE TABLE inventory_transactions (
  id NUMBER PRIMARY KEY,
  warehouse_id NUMBER REFERENCES warehouses(id),
  product_id NUMBER REFERENCES products(id),
  performed_by NUMBER REFERENCES app_users(id),
  quantity_delta NUMBER,
  created_at TIMESTAMP DEFAULT SYSTIMESTAMP
);

CREATE TABLE purchase_orders (
  id NUMBER PRIMARY KEY,
  po_number VARCHAR2(50) UNIQUE,
  supplier_id NUMBER REFERENCES suppliers(id),
  warehouse_id NUMBER REFERENCES warehouses(id)
);

CREATE TABLE po_line_items (
  id NUMBER PRIMARY KEY,
  po_id NUMBER REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id NUMBER REFERENCES products(id),
  qty_ordered NUMBER
);

CREATE TABLE transfer_orders (
  id NUMBER PRIMARY KEY,
  source_warehouse_id NUMBER REFERENCES warehouses(id),
  destination_warehouse_id NUMBER REFERENCES warehouses(id)
);

CREATE TABLE transfer_line_items (
  id NUMBER PRIMARY KEY,
  transfer_id NUMBER REFERENCES transfer_orders(id) ON DELETE CASCADE,
  product_id NUMBER REFERENCES products(id),
  qty_requested NUMBER
);

CREATE TABLE alerts (
  id NUMBER PRIMARY KEY,
  warehouse_id NUMBER REFERENCES warehouses(id),
  product_id NUMBER REFERENCES products(id)
);

CREATE INDEX idx_inv_wh ON inventory(warehouse_id);
CREATE INDEX idx_inv_prod ON inventory(product_id);
CREATE INDEX idx_txn_prod ON inventory_transactions(product_id);
CREATE INDEX idx_po_supplier ON purchase_orders(supplier_id);
CREATE INDEX idx_alert_prod ON alerts(product_id);