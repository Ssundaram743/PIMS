require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const oracledb = require("oracledb");
const pool = require("./db");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("."));

// Root route - redirect to login
app.get("/", (req, res) => {
  res.redirect("/login");
});

app.get("/login", (req, res) => {
  res.sendFile(__dirname + "/login.html");
});

app.get("/index.html", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

const PORT = 3000;
const SECRET = process.env.JWT_SECRET || "secret123";


// JWT Middleware
function auth(req,res,next){
  const header = req.headers.authorization;
  if(!header) return res.status(401).json({message:"No token"});
  try{
    const token = header.split(" ")[1];
    req.user = jwt.verify(token, SECRET);
    next();
  }catch{
    res.status(401).json({message:"Invalid token"});
  }
}

//////////////////////////////////////////////////////////////////
//////////////////// AUTH ////////////////////////////////////////
//////////////////////////////////////////////////////////////////

// Helper function to manage alerts based on inventory levels
async function checkAndCreateAlert(conn, warehouse_id, product_id) {
  try {
    // Get current inventory and reorder threshold
    const invResult = await conn.execute(
      `SELECT i.quantity_on_hand, p.reorder_threshold
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       WHERE i.warehouse_id = :w AND i.product_id = :p`,
      {w: warehouse_id, p: product_id}
    );

    if(invResult.rows.length === 0) return;

    const row = invResult.rows[0];
    const qty_on_hand = Array.isArray(row) ? row[0] : row.QUANTITY_ON_HAND;
    const reorder_threshold = Array.isArray(row) ? row[1] : row.REORDER_THRESHOLD;
    
    // Check if alert already exists
    const alertCheckResult = await conn.execute(
      `SELECT id FROM alerts WHERE warehouse_id = :w AND product_id = :p`,
      {w: warehouse_id, p: product_id}
    );

    const alertExists = alertCheckResult.rows.length > 0;

    // If inventory is below threshold and no alert exists - CREATE alert
    if(qty_on_hand < reorder_threshold && !alertExists) {
      await conn.execute(
        `INSERT INTO alerts(id, warehouse_id, product_id)
         VALUES(alert_seq.NEXTVAL, :w, :p)`,
        {w: warehouse_id, p: product_id}
      );
      console.log(`Alert created: Product#${product_id} in Warehouse#${warehouse_id} - Stock: ${qty_on_hand}, Threshold: ${reorder_threshold}`);
    }
    
    // If inventory is above threshold and alert exists - REMOVE alert
    if(qty_on_hand >= reorder_threshold && alertExists) {
      await conn.execute(
        `DELETE FROM alerts WHERE warehouse_id = :w AND product_id = :p`,
        {w: warehouse_id, p: product_id}
      );
      console.log(`Alert cleared: Product#${product_id} in Warehouse#${warehouse_id} - Stock: ${qty_on_hand}, Threshold: ${reorder_threshold}`);
    }
  } catch(err) {
    console.error("Error in checkAndCreateAlert:", err.message);
  }

}


async function checkAndCreateAutoPO(conn, warehouse_id, product_id) {
  try {
    // Get current inventory and reorder threshold
    const invResult = await conn.execute(
      `SELECT i.quantity_on_hand, p.reorder_threshold, p.id
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       WHERE i.warehouse_id = :w AND i.product_id = :p`,
      {w:warehouse_id, p:product_id}
    );

    if(invResult.rows.length === 0) return;

    const row = invResult.rows[0];
    const qty_on_hand = Array.isArray(row) ? row[0] : row.QUANTITY_ON_HAND;
    const reorder_threshold = Array.isArray(row) ? row[1] : row.REORDER_THRESHOLD;
    
    // Only create PO if inventory is below threshold
    if(qty_on_hand >= reorder_threshold) return;

    // Check if PO already exists for this product/warehouse (to avoid duplicates)
    const poCheckResult = await conn.execute(
      `SELECT COUNT(*) as po_count FROM purchase_orders po
       JOIN po_line_items pli ON pli.po_id = po.id
       WHERE po.warehouse_id = :w AND pli.product_id = :p`,
      {w:warehouse_id, p:product_id}
    );

    const poCountRow = poCheckResult.rows[0];
    const poCount = Array.isArray(poCountRow) ? poCountRow[0] : poCountRow.PO_COUNT;
    if(poCount > 0) return; // PO already exists

    // Get a default supplier (first active supplier or from product config)
    const supplierResult = await conn.execute(
      `SELECT id FROM suppliers WHERE is_active = 1 FETCH FIRST 1 ROWS ONLY`
    );

    if(supplierResult.rows.length === 0) return; // No supplier available

    const suppRow = supplierResult.rows[0];
    const supplier_id = Array.isArray(suppRow) ? suppRow[0] : suppRow.ID;

    // Create PO
    const poResult = await conn.execute(
      `INSERT INTO purchase_orders(id,po_number,supplier_id,warehouse_id)
       VALUES(po_seq.NEXTVAL,'PO-'||po_seq.CURRVAL,:s,:w)
       RETURNING id INTO :id`,
      {s:supplier_id, w:warehouse_id,
       id:{dir:oracledb.BIND_OUT,type:oracledb.NUMBER}}
    );

    const poId = poResult.outBinds.id[0];

    // Add line item with reorder quantity (e.g., reorder_threshold * 2)
    const reorderQty = reorder_threshold * 2 || 50; // Default to 50 if no threshold
    
    await conn.execute(
      `INSERT INTO po_line_items(id,po_id,product_id,qty_ordered)
       VALUES(po_line_seq.NEXTVAL,:po,:p,:q)`,
      {po:poId, p:product_id, q:reorderQty}
    );

    console.log(`Auto-PO created: PO#${poId} for Product#${product_id}, Qty: ${reorderQty}`);
  } catch(err) {
    console.error("Error in auto-PO creation:", err.message);
  }
}

app.post("/api/auth/register", async(req,res)=>{
  try{
    const {username,email,password,role} = req.body;
    if(!username || !email || !password)
      return res.status(400).json({message:"Missing fields"});

    const hash = await bcrypt.hash(password,10);
    const conn = await (await pool).getConnection();

    await conn.execute(
      `INSERT INTO app_users(id,username,email,password_hash,role)
       VALUES(user_seq.NEXTVAL,:u,:e,:p,:r)`,
       {u:username,e:email,p:hash,r:role || "ADMIN"}
    );

    await conn.commit();
    await conn.close();
    res.json({message:"User created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/auth/login", async(req,res)=>{
  try{
    const {username,password} = req.body;
    const conn = await (await pool).getConnection();

    const result = await conn.execute(
      `SELECT * FROM app_users WHERE username=:u`,
      {u:username}
    );

    await conn.close();
    if(result.rows.length===0)
      return res.status(401).json({message:"User not found"});

    const user = result.rows[0];
    console.log("User found:", user);
    const match = await bcrypt.compare(password,user.PASSWORD_HASH);
    if(!match) return res.status(401).json({message:"Wrong password"});

    const token = jwt.sign(
      {id:user.ID,username:user.USERNAME,role:user.ROLE},
      SECRET,{expiresIn:"1d"}
    );

    res.json({token,user:{id:user.ID,username:user.USERNAME,role:user.ROLE}});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/auth/reset-password", async(req,res)=>{
  try{
    const {email,password} = req.body;
    if(!email || !password)
      return res.status(400).json({message:"Missing fields"});

    const hash = await bcrypt.hash(password,10);
    const conn = await (await pool).getConnection();

    const result = await conn.execute(
      `UPDATE app_users SET password_hash=:p WHERE email=:e`,
      {p:hash,e:email}
    );

    if(result.rowsAffected === 0){
      await conn.close();
      return res.status(404).json({message:"Email not found"});
    }

    await conn.commit();
    await conn.close();
    res.json({message:"Password reset successful"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// WAREHOUSES //////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/warehouses", auth, async(req,res)=>{
  const conn = await (await pool).getConnection();
  const r = await conn.execute(`SELECT * FROM warehouses ORDER BY name`);
  await conn.close();
  res.json({data:r.rows});
});

app.post("/api/warehouses", auth, async(req,res)=>{
  try{
    // Only ADMIN can add warehouses
    if(req.user.role !== "ADMIN")
      return res.status(403).json({message:"Only ADMIN can add warehouses"});
    
    const {name,code,address,city,state,country,capacity} = req.body;
    if(!name || !code || !address || !city)
      return res.status(400).json({message:"Missing required fields"});
    
    const conn = await (await pool).getConnection();

    await conn.execute(
      `INSERT INTO warehouses(id,name,code,address,city,state,country,capacity)
       VALUES(warehouse_seq.NEXTVAL,:n,:c,:a,:city,:s,:cnt,:cap)`,
      {n:name,c:code,a:address,city,s:state,cnt:country||"US",cap:capacity||null}
    );

    await conn.commit(); await conn.close();
    res.json({message:"Warehouse created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.put("/api/warehouses/:id", auth, async(req,res)=>{
  try{
    // Only ADMIN can update warehouses
    if(req.user.role !== "ADMIN")
      return res.status(403).json({message:"Only ADMIN can update warehouses"});
    
    const {id} = req.params;
    const {name,code,address,city,state,country,capacity} = req.body;
    if(!name || !code || !address || !city)
      return res.status(400).json({message:"Missing required fields"});
    
    const conn = await (await pool).getConnection();

    await conn.execute(
      `UPDATE warehouses SET name=:n,code=:c,address=:a,city=:city,state=:s,country=:cnt,capacity=:cap WHERE id=:id`,
      {id,n:name,c:code,a:address,city,s:state,cnt:country||"US",cap:capacity||null}
    );

    await conn.commit(); await conn.close();
    res.json({message:"Warehouse updated"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.delete("/api/warehouses/:id", auth, async(req,res)=>{
  try{
    // Only ADMIN can delete warehouses
    if(req.user.role !== "ADMIN")
      return res.status(403).json({message:"Only ADMIN can delete warehouses"});
    
    const {id} = req.params;
    const conn = await (await pool).getConnection();

    await conn.execute(`DELETE FROM warehouses WHERE id=:id`, {id});
    await conn.commit(); await conn.close();
    res.json({message:"Warehouse deleted"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// PRODUCTS ////////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/products", auth, async(req,res)=>{
  const conn = await (await pool).getConnection();
  const r = await conn.execute(`SELECT * FROM products ORDER BY name`);
  await conn.close();
  res.json({data:r.rows});
});

app.post("/api/products", auth, async(req,res)=>{
  try{
    // Only ADMIN and OPERATOR can add products
    if(req.user.role === "VIEWER")
      return res.status(403).json({message:"VIEWER cannot add products"});
    
    const {sku,name,category_id,unit_cost,selling_price,reorder_threshold} = req.body;
    if(!sku || !name || !unit_cost || !selling_price)
      return res.status(400).json({message:"Missing required fields"});
    
    const conn = await (await pool).getConnection();

    await conn.execute(
     `INSERT INTO products(id,sku,name,category_id,unit_cost,selling_price,reorder_threshold)
      VALUES(product_seq.NEXTVAL,:s,:n,:c,:u,:sp,:rt)`,
     {s:sku,n:name,c:category_id||null,u:unit_cost,sp:selling_price,rt:reorder_threshold||0}
    );

    await conn.commit(); await conn.close();
    res.json({message:"Product created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.put("/api/products/:id", auth, async(req,res)=>{
  try{
    // Only ADMIN and OPERATOR can update products
    if(req.user.role === "VIEWER")
      return res.status(403).json({message:"VIEWER cannot update products"});
    
    const {id} = req.params;
    const {sku,name,category_id,unit_cost,selling_price,reorder_threshold} = req.body;
    if(!sku || !name || !unit_cost || !selling_price)
      return res.status(400).json({message:"Missing required fields"});
    
    const conn = await (await pool).getConnection();

    await conn.execute(
      `UPDATE products SET sku=:s,name=:n,category_id=:c,unit_cost=:u,selling_price=:sp,reorder_threshold=:rt WHERE id=:id`,
      {id,s:sku,n:name,c:category_id||null,u:unit_cost,sp:selling_price,rt:reorder_threshold||0}
    );

    await conn.commit(); await conn.close();
    res.json({message:"Product updated"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.delete("/api/products/:id", auth, async(req,res)=>{
  try{
    // Only ADMIN can delete products
    if(req.user.role !== "ADMIN")
      return res.status(403).json({message:"Only ADMIN can delete products"});
    
    const {id} = req.params;
    const conn = await (await pool).getConnection();

    await conn.execute(`DELETE FROM products WHERE id=:id`, {id});
    await conn.commit(); await conn.close();
    res.json({message:"Product deleted"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// INVENTORY ///////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/inventory", auth, async(req,res)=>{
  const conn = await (await pool).getConnection();
  const r = await conn.execute(`
    SELECT w.name warehouse, p.name product, i.quantity_on_hand
    FROM inventory i
    JOIN warehouses w ON w.id=i.warehouse_id
    JOIN products p ON p.id=i.product_id
    ORDER BY w.name,p.name`);
  await conn.close();
  res.json({data:r.rows});
});

app.post("/api/inventory/adjust", auth, async(req,res)=>{
  try{
    const {warehouse_id,product_id,qty} = req.body;
    console.log("DEBUG: inventory adjust called with:", {
      warehouse_id, product_id, qty,
      warehouse_id_type: typeof warehouse_id,
      product_id_type: typeof product_id
    });
    if(!warehouse_id || !product_id || !qty) {
      return res.status(400).json({message:"Missing required fields"});
    }

    const w = parseInt(warehouse_id);
    const p = parseInt(product_id);
    const q = parseInt(qty);
    console.log("DEBUG: Parsed IDs:", {w, p, q});

    const conn = await (await pool).getConnection();

    // Use MERGE to INSERT or UPDATE inventory (upsert)
    await conn.execute(
      `MERGE INTO inventory i
       USING (SELECT :w warehouse_id, :p product_id FROM dual) src
       ON (i.warehouse_id = src.warehouse_id AND i.product_id = src.product_id)
       WHEN MATCHED THEN
         UPDATE SET quantity_on_hand = quantity_on_hand + :q
       WHEN NOT MATCHED THEN
         INSERT (id, warehouse_id, product_id, quantity_on_hand, quantity_reserved)
         VALUES (inventory_seq.NEXTVAL, :w, :p, :q, 0)`,
      {w, p, q}
    );

    // If quantity_on_hand is now 0, delete the row
    const [invRow] = (await conn.execute(
      `SELECT id, quantity_on_hand FROM inventory WHERE warehouse_id = :w AND product_id = :p`,
      {w, p}
    )).rows;
    if (invRow && invRow[1] === 0) {
      await conn.execute(
        `DELETE FROM inventory WHERE id = :id`,
        {id: invRow[0]}
      );
    }

    // Log transaction
    await conn.execute(
      `INSERT INTO inventory_transactions(id,warehouse_id,product_id,performed_by,quantity_delta,created_at)
       VALUES(transaction_seq.NEXTVAL,:w,:p,:u,:q,SYSTIMESTAMP)`,
      {w, p, u: req.user.id, q}
    );

    // Check and create alerts & auto-PO if inventory is low
    await checkAndCreateAlert(conn, w, p);
    await checkAndCreateAutoPO(conn, w, p);

    await conn.commit(); 
    await conn.close();
    res.json({message:"Stock updated"});
  }catch(err){ 
    console.error("Inventory adjust error:", err);
    res.status(500).json({message:err.message}); 
  }
});

//////////////////////////////////////////////////////////////////
//////////////////// PURCHASE ////////////////////////////////////
//////////////////////////////////////////////////////////////////

app.post("/api/purchase", auth, async(req,res)=>{
  const {supplier_id,warehouse_id,items} = req.body;
  const conn = await (await pool).getConnection();

  const result = await conn.execute(
    `INSERT INTO purchase_orders(id,po_number,supplier_id,warehouse_id)
     VALUES(po_seq.NEXTVAL,'PO-'||po_seq.CURRVAL,:s,:w)
     RETURNING id INTO :id`,
     {s:supplier_id,w:warehouse_id,
      id:{dir:oracledb.BIND_OUT,type:oracledb.NUMBER}}
  );

  const poId = result.outBinds.id[0];

  for(let item of items){
    await conn.execute(
      `UPDATE inventory SET quantity_on_hand=quantity_on_hand+:q
       WHERE warehouse_id=:w AND product_id=:p`,
       {q:item.qty,w:warehouse_id,p:item.product_id}
    );

    // Log transaction
    await conn.execute(
      `INSERT INTO inventory_transactions(id,warehouse_id,product_id,performed_by,quantity_delta,created_at)
       VALUES(transaction_seq.NEXTVAL,:w,:p,:u,:q,SYSTIMESTAMP)`,
      {w:warehouse_id, p:item.product_id, u:req.user.id, q:item.qty}
    );
    
    // Check and clear alerts if inventory is now above threshold
    await checkAndCreateAlert(conn, warehouse_id, item.product_id);
  }

  await conn.commit(); await conn.close();
  res.json({message:"PO created",poId});
});

//////////////////////////////////////////////////////////////////
//////////////////// SALES ///////////////////////////////////////
//////////////////////////////////////////////////////////////////

app.post("/api/sell", auth, async(req,res)=>{
  const {warehouse_id,product_id,qty} = req.body;
  const conn = await (await pool).getConnection();

  await conn.execute(
   `UPDATE inventory SET quantity_on_hand=quantity_on_hand-:q
    WHERE warehouse_id=:w AND product_id=:p`,
    {q:qty,w:warehouse_id,p:product_id}
  );

  // Log transaction
  await conn.execute(
    `INSERT INTO inventory_transactions(id,warehouse_id,product_id,performed_by,quantity_delta,created_at)
     VALUES(transaction_seq.NEXTVAL,:w,:p,:u,:q,SYSTIMESTAMP)`,
    {w:warehouse_id, p:product_id, u:req.user.id, q:-qty}
  );

  // Check and create alerts & auto-PO if inventory is low
  await checkAndCreateAlert(conn, warehouse_id, product_id);
  await checkAndCreateAutoPO(conn, warehouse_id, product_id);

  await conn.commit(); await conn.close();
  res.json({message:"Sale recorded"});
});

//////////////////////////////////////////////////////////////////
//////////////////// ALERTS //////////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/alerts", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`
      SELECT 
        w.id warehouse_id,
        w.name warehouse,
        p.id product_id,
        p.name product,
        p.sku,
        NVL(i.quantity_on_hand, 0) quantity_on_hand,
        p.reorder_threshold
      FROM warehouses w
      CROSS JOIN products p
      LEFT JOIN inventory i ON i.warehouse_id = w.id AND i.product_id = p.id
      WHERE p.reorder_threshold > 0
        AND NVL(i.quantity_on_hand, 0) < p.reorder_threshold
      ORDER BY w.name, p.name`);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// CATEGORIES //////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/categories", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`SELECT * FROM product_categories ORDER BY name`);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/categories", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot add categories"});
    const {name,description} = req.body;
    if(!name) return res.status(400).json({message:"Name is required"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO product_categories(id,name,description) VALUES(category_seq.NEXTVAL,:n,:d)`,{n:name,d:description});
    await conn.commit(); await conn.close();
    res.json({message:"Category created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// SUPPLIERS ///////////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/suppliers", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`SELECT * FROM suppliers ORDER BY name`);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/suppliers", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot add suppliers"});
    const {name,email,phone} = req.body;
    if(!name) return res.status(400).json({message:"Name is required"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO suppliers(id,name,email,phone) VALUES(supplier_seq.NEXTVAL,:n,:e,:p)`,{n:name,e:email,p:phone});
    await conn.commit(); await conn.close();
    res.json({message:"Supplier created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

// Get suppliers for a specific category
app.get("/api/category/:categoryId/suppliers", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`
      SELECT s.id, s.name, s.email, s.phone
      FROM suppliers s
      JOIN category_suppliers cs ON cs.supplier_id = s.id
      WHERE cs.category_id = :c AND s.is_active = 1
      ORDER BY s.name`,
      {c: req.params.categoryId}
    );
    await conn.close();
    res.json({data: r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

// Link supplier to category
app.post("/api/category/:categoryId/suppliers/:supplierId", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot link suppliers"});
    const conn = await (await pool).getConnection();
    
    // Get next sequence value
    const seqResult = await conn.execute(`SELECT category_suppliers_seq.NEXTVAL FROM DUAL`);
    const nextId = Array.isArray(seqResult.rows[0]) ? seqResult.rows[0][0] : seqResult.rows[0].NEXTVAL;
    
    await conn.execute(
      `INSERT INTO category_suppliers(id, category_id, supplier_id)
       VALUES(:id, :c, :s)`,
      {id: nextId, c: req.params.categoryId, s: req.params.supplierId}
    );
    await conn.commit(); await conn.close();
    res.json({message:"Supplier linked to category"});
  }catch(err){ 
    if(err.message.includes("UNIQUE")) return res.status(400).json({error:"Already linked"});
    res.status(500).json({error:err.message}); 
  }
});

// Unlink supplier from category
app.delete("/api/category/:categoryId/suppliers/:supplierId", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot unlink suppliers"});
    const conn = await (await pool).getConnection();
    await conn.execute(
      `DELETE FROM category_suppliers WHERE category_id = :c AND supplier_id = :s`,
      {c: req.params.categoryId, s: req.params.supplierId}
    );
    await conn.commit(); await conn.close();
    res.json({message:"Supplier unlinked"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// INVENTORY TRANSACTIONS //////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/inventory/transactions", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`
      SELECT 
        it.id,
        w.name warehouse_name,
        p.name product_name,
        it.quantity_delta,
        it.created_at,
        u.username performed_by
      FROM inventory_transactions it
      JOIN warehouses w ON w.id = it.warehouse_id
      JOIN products p ON p.id = it.product_id
      LEFT JOIN app_users u ON u.id = it.performed_by
      ORDER BY it.created_at DESC
    `);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// PURCHASE ORDERS /////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/purchase-orders", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`
      SELECT 
        p.id,
        p.po_number,
        p.supplier_id,
        s.name supplier_name,
        p.warehouse_id,
        w.name warehouse_name
      FROM purchase_orders p
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN warehouses w ON w.id = p.warehouse_id
      ORDER BY p.id DESC
    `);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({message:err.message}); }
});

app.post("/api/purchase-orders", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot create PO"});
    const {supplier_id,warehouse_id} = req.body;
    if(!supplier_id || !warehouse_id) return res.status(400).json({message:"Missing required fields"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO purchase_orders(id,po_number,supplier_id,warehouse_id) VALUES(po_seq.NEXTVAL,'PO-'||po_seq.CURRVAL,:s,:w)`,{s:supplier_id,w:warehouse_id});
    await conn.commit(); await conn.close();
    res.json({message:"PO created"});
  }catch(err){ res.status(500).json({message:err.message}); }
});

// Delete purchase order
app.delete("/api/purchase-orders/:id", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot delete PO"});
    
    const poId = parseInt(req.params.id);
    const conn = await (await pool).getConnection();
    
    // Delete PO line items first (cascade delete)
    await conn.execute(
      `DELETE FROM po_line_items WHERE po_id = :id`,
      {id: poId}
    );
    
    // Delete PO
    await conn.execute(
      `DELETE FROM purchase_orders WHERE id = :id`,
      {id: poId}
    );
    
    await conn.commit();
    await conn.close();
    res.json({message:"PO deleted successfully"});
  }catch(err){ 
    console.error("Delete PO error:", err);
    res.status(500).json({message:err.message}); 
  }
});

//////////////////////////////////////////////////////////////////
//////////////////// PO LINE ITEMS ///////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/po-line-items", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`SELECT * FROM po_line_items`);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/po-line-items", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot create PO items"});
    const {po_id,product_id,qty_ordered} = req.body;
    if(!po_id || !product_id || !qty_ordered) return res.status(400).json({message:"Missing required fields"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO po_line_items(id,po_id,product_id,qty_ordered) VALUES(po_line_seq.NEXTVAL,:p,:pr,:q)`,{p:po_id,pr:product_id,q:qty_ordered});
    await conn.commit(); await conn.close();
    res.json({message:"PO item created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////
//////////////////// TRANSFER ORDERS /////////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/transfer-orders", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`
      SELECT 
        t.id,
        t.source_warehouse_id,
        ws.name source_warehouse,
        t.destination_warehouse_id,
        wd.name destination_warehouse
      FROM transfer_orders t
      JOIN warehouses ws ON ws.id = t.source_warehouse_id
      JOIN warehouses wd ON wd.id = t.destination_warehouse_id
      ORDER BY t.id DESC
    `);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({message:err.message}); }
});

app.post("/api/transfer-orders", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot create transfers"});
    const {source_warehouse_id,destination_warehouse_id} = req.body;
    if(!source_warehouse_id || !destination_warehouse_id) return res.status(400).json({message:"Missing required fields"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO transfer_orders(id,source_warehouse_id,destination_warehouse_id) VALUES(transfer_seq.NEXTVAL,:s,:d)`,{s:source_warehouse_id,d:destination_warehouse_id});
    await conn.commit(); await conn.close();
    res.json({message:"Transfer order created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/transfer-orders/:id/complete", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot complete transfers"});
    
    const transferId = parseInt(req.params.id);
    if(isNaN(transferId)) {
      return res.status(400).json({message:"Invalid transfer ID"});
    }

    const conn = await (await pool).getConnection();

    // Get transfer details
    const transferResult = await conn.execute(
      `SELECT source_warehouse_id, destination_warehouse_id FROM transfer_orders WHERE id=:id`,
      {id: transferId}
    );

    if(transferResult.rows.length === 0) {
      await conn.close();
      return res.status(404).json({message:"Transfer order not found"});
    }

    const transferRow = transferResult.rows[0];
    const source_warehouse_id = Array.isArray(transferRow) ? transferRow[0] : transferRow.SOURCE_WAREHOUSE_ID;
    const destination_warehouse_id = Array.isArray(transferRow) ? transferRow[1] : transferRow.DESTINATION_WAREHOUSE_ID;

    // Get all line items for this transfer
    const lineItemsResult = await conn.execute(
      `SELECT product_id, qty_requested FROM transfer_line_items WHERE transfer_id=:id`,
      {id: transferId}
    );

    // Process each transfer line item
    for(let row of lineItemsResult.rows) {
      const product_id = Array.isArray(row) ? row[0] : row.PRODUCT_ID;
      const qty_requested = Array.isArray(row) ? row[1] : row.QTY_REQUESTED;

      // Reduce inventory at source warehouse
      await conn.execute(
        `UPDATE inventory SET quantity_on_hand=quantity_on_hand-:q
         WHERE warehouse_id=:w AND product_id=:p`,
        {q: qty_requested, w: source_warehouse_id, p: product_id}
      );

      // Log transaction for source warehouse (negative quantity)
      await conn.execute(
        `INSERT INTO inventory_transactions(id,warehouse_id,product_id,performed_by,quantity_delta,created_at)
         VALUES(transaction_seq.NEXTVAL,:w,:p,:u,:q,SYSTIMESTAMP)`,
        {w: source_warehouse_id, p: product_id, u: req.user.id, q: -qty_requested}
      );
      
      // Check alerts for source warehouse
      await checkAndCreateAlert(conn, source_warehouse_id, product_id);

      // Increase inventory at destination warehouse
      await conn.execute(
        `UPDATE inventory SET quantity_on_hand=quantity_on_hand+:q
         WHERE warehouse_id=:w AND product_id=:p`,
        {q: qty_requested, w: destination_warehouse_id, p: product_id}
      );

      // Log transaction for destination warehouse (positive quantity)
      await conn.execute(
        `INSERT INTO inventory_transactions(id,warehouse_id,product_id,performed_by,quantity_delta,created_at)
         VALUES(transaction_seq.NEXTVAL,:w,:p,:u,:q,SYSTIMESTAMP)`,
        {w: destination_warehouse_id, p: product_id, u: req.user.id, q: qty_requested}
      );
      
      // Check alerts for destination warehouse
      await checkAndCreateAlert(conn, destination_warehouse_id, product_id);
    }

    await conn.commit(); 
    await conn.close();
    res.json({message:"Transfer completed and transactions recorded"});
  }catch(err){ 
    console.error("Complete transfer error:", err);
    res.status(500).json({message:err.message}); 
  }
});

// Delete transfer order
app.delete("/api/transfer-orders/:id", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot delete transfers"});
    
    const transferId = parseInt(req.params.id);
    const conn = await (await pool).getConnection();
    
    // Delete transfer line items first (cascade delete)
    await conn.execute(
      `DELETE FROM transfer_line_items WHERE transfer_id = :id`,
      {id: transferId}
    );
    
    // Delete transfer order
    await conn.execute(
      `DELETE FROM transfer_orders WHERE id = :id`,
      {id: transferId}
    );
    
    await conn.commit();
    await conn.close();
    res.json({message:"Transfer deleted successfully"});
  }catch(err){ 
    console.error("Delete transfer error:", err);
    res.status(500).json({message:err.message}); 
  }
});

//////////////////////////////////////////////////////////////////
//////////////////// TRANSFER LINE ITEMS /////////////////////////
//////////////////////////////////////////////////////////////////

app.get("/api/transfer-line-items", auth, async(req,res)=>{
  try{
    const conn = await (await pool).getConnection();
    const r = await conn.execute(`SELECT * FROM transfer_line_items`);
    await conn.close();
    res.json({data:r.rows});
  }catch(err){ res.status(500).json({error:err.message}); }
});

app.post("/api/transfer-line-items", auth, async(req,res)=>{
  try{
    if(req.user.role === "VIEWER") return res.status(403).json({message:"VIEWER cannot create transfer items"});
    const {transfer_id,product_id,qty_requested} = req.body;
    if(!transfer_id || !product_id || !qty_requested) return res.status(400).json({message:"Missing required fields"});
    const conn = await (await pool).getConnection();
    await conn.execute(`INSERT INTO transfer_line_items(id,transfer_id,product_id,qty_requested) VALUES(transfer_line_seq.NEXTVAL,:t,:p,:q)`,{t:transfer_id,p:product_id,q:qty_requested});
    await conn.commit(); await conn.close();
    res.json({message:"Transfer item created"});
  }catch(err){ res.status(500).json({error:err.message}); }
});

//////////////////////////////////////////////////////////////////

app.listen(PORT,()=>console.log("🚀 Server running http://localhost:3000"));
