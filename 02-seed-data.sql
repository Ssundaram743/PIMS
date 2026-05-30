BEGIN
  EXECUTE IMMEDIATE 'DROP SEQUENCE category_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE supplier_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE warehouse_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE product_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE inventory_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE po_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE po_line_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE transfer_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE transfer_line_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE alert_seq';
  EXECUTE IMMEDIATE 'DROP SEQUENCE user_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/




CREATE SEQUENCE category_seq START WITH 1;
CREATE SEQUENCE supplier_seq START WITH 1;
CREATE SEQUENCE warehouse_seq START WITH 1;
CREATE SEQUENCE product_seq START WITH 1;
CREATE SEQUENCE inventory_seq START WITH 1;
CREATE SEQUENCE po_seq START WITH 1;
CREATE SEQUENCE po_line_seq START WITH 1;
CREATE SEQUENCE transfer_seq START WITH 1;
CREATE SEQUENCE transfer_line_seq START WITH 1;
CREATE SEQUENCE alert_seq START WITH 1;
CREATE SEQUENCE user_seq START WITH 1;


TRUNCATE TABLE transfer_line_items;
TRUNCATE TABLE po_line_items;
TRUNCATE TABLE inventory_transactions;
TRUNCATE TABLE inventory;
TRUNCATE TABLE alerts;
TRUNCATE TABLE transfer_orders;
TRUNCATE TABLE purchase_orders;
TRUNCATE TABLE products;
TRUNCATE TABLE warehouses;
TRUNCATE TABLE suppliers;
TRUNCATE TABLE app_users;
TRUNCATE TABLE product_categories;


INSERT INTO product_categories (id,name,description,parent_id,is_active)
VALUES (category_seq.NEXTVAL,'Electronics','Electronic items',NULL,1);

INSERT INTO product_categories (id,name,description,parent_id,is_active)
VALUES (category_seq.NEXTVAL,'Furniture','Office furniture',NULL,1);

INSERT INTO product_categories (id,name,description,parent_id,is_active)
VALUES (category_seq.NEXTVAL,'Groceries','Daily groceries',NULL,1);

INSERT INTO product_categories (id,name,description,parent_id,is_active)
VALUES (category_seq.NEXTVAL,'Stationery','Office stationery',NULL,1);


INSERT INTO suppliers (id,name,contact_name,email,phone,address)
VALUES (supplier_seq.NEXTVAL,'ABC Electronics','Raj Kumar','abc@suppliers.com','9991112222','Chennai');

INSERT INTO suppliers (id,name,contact_name,email,phone,address)
VALUES (supplier_seq.NEXTVAL,'Global Traders','Suresh','global@suppliers.com','9991113333','Bangalore');

INSERT INTO suppliers (id,name,contact_name,email,phone,address)
VALUES (supplier_seq.NEXTVAL,'Fresh Foods Ltd','Manoj','foods@suppliers.com','9991114444','Coimbatore');

INSERT INTO warehouses (id,name,code,address,city,state,country,capacity,is_active)
VALUES (warehouse_seq.NEXTVAL,'Chennai Warehouse','WH001','Guindy','Chennai','TN','India',50000,1);

INSERT INTO warehouses (id,name,code,address,city,state,country,capacity,is_active)
VALUES (warehouse_seq.NEXTVAL,'Bangalore Warehouse','WH002','Whitefield','Bangalore','KA','India',40000,1);

INSERT INTO app_users (id,username,email,password_hash,role,is_active)
VALUES (user_seq.NEXTVAL,'admin','admin@ims.com','hash123','ADMIN',1);

INSERT INTO app_users (id,username,email,password_hash,role,is_active)
VALUES (user_seq.NEXTVAL,'operator','operator@ims.com','hash123','OPERATOR',1);

INSERT INTO products (id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
VALUES (product_seq.NEXTVAL,'LAP-001','Laptop Dell',1,45000,52000,10);

INSERT INTO products (id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
VALUES (product_seq.NEXTVAL,'MOB-001','iPhone',1,60000,75000,15);

INSERT INTO products (id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
VALUES (product_seq.NEXTVAL,'CHAIR-01','Office Chair',2,3500,5000,20);

INSERT INTO products (id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
VALUES (product_seq.NEXTVAL,'RICE-01','Rice Bag 25kg',3,1200,1500,50);

INSERT INTO products (id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
VALUES (product_seq.NEXTVAL,'PEN-01','Ball Pen',4,200,350,100);

INSERT INTO inventory VALUES (inventory_seq.NEXTVAL,1,1,50,5);
INSERT INTO inventory VALUES (inventory_seq.NEXTVAL,1,2,40,2);
INSERT INTO inventory VALUES (inventory_seq.NEXTVAL,2,4,100,10);

    INSERT INTO purchase_orders VALUES (po_seq.NEXTVAL,'PO-1001',1,1);
    INSERT INTO po_line_items VALUES (po_line_seq.NEXTVAL,1,1,20);
    
    INSERT INTO transfer_orders VALUES (transfer_seq.NEXTVAL,1,2);
    INSERT INTO transfer_line_items VALUES (transfer_line_seq.NEXTVAL,1,1,5);
    
    INSERT INTO alerts VALUES (alert_seq.NEXTVAL,1,4);

COMMIT;