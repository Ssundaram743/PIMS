const API = "http://localhost:3000/api";

function showLoggedInUser(username){
  const authSection = document.getElementById("auth-section");
  document.getElementById("authText").innerHTML =
    `Welcome, <strong>${username}</strong>`;
  authSection.style.display = "inline-block";
}

function logout(){
  localStorage.removeItem("token");
  localStorage.removeItem("username");
  localStorage.removeItem("role");
  document.getElementById("auth-section").style.display = "none";
  window.location.href = "login.html";
}

// Section switching function
function showSection(sectionName){
  // Hide all sections
  const sections = document.querySelectorAll(".section");
  sections.forEach(section => section.style.display = "none");
  
  // Show selected section
  document.getElementById("section-" + sectionName).style.display = "block";
  
  // Update button styling
  const navBtns = document.querySelectorAll(".nav-btn");
  navBtns.forEach(btn => {
    btn.style.background = "white";
    btn.style.color = "black";
    btn.style.border = "1px solid #ddd";
  });
  
  // Highlight active button
  event.target.style.background = "#667eea";
  event.target.style.color = "white";
  event.target.style.border = "none";
}

// On page load check login
window.addEventListener("DOMContentLoaded", ()=>{
  const username = localStorage.getItem("username");
  const role = localStorage.getItem("role");
  if(username) showLoggedInUser(username);
  updateUIBasedOnRole(role);
});

// Update UI based on user role
function updateUIBasedOnRole(role){
  const addWarehouseBtn = document.querySelector("button[onclick='showAddWarehouseForm()']");
  const addProductBtn = document.querySelector("button[onclick='showAddProductForm()']");
  const addInventoryBtn = document.querySelector("button[onclick='showAddInventoryForm()']");
  
  if(role === "VIEWER"){
    // Viewers can't add, update, or delete anything
    if(addWarehouseBtn) addWarehouseBtn.style.display = "none";
    if(addProductBtn) addProductBtn.style.display = "none";
    if(addInventoryBtn) addInventoryBtn.style.display = "none";
  }else if(role === "OPERATOR"){
    // Operators can't add warehouses
    if(addWarehouseBtn) addWarehouseBtn.style.display = "none";
  }
}

async function login() {
  try {
    const username = document.getElementById("user").value.trim();
    const password = document.getElementById("pass").value.trim();

    if (!username || !password) {
      alert("Please enter username and password");
      return;
    }

    const res = await fetch(API + "/auth/login", {
      method: "POST",
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (!res.ok) {
      alert("Login failed: " + (data.message || "Invalid credentials"));
      return;
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("username", data.user.username);
    document.getElementById("auth-section").innerHTML = 
      `<span>Welcome, <strong>${data.user.username}</strong>!</span> <button class="btn-logout" onclick="logout()">Logout</button>`;
    document.querySelector('.auth-card').style.display = 'none';
    
    // Clear input fields
    document.getElementById("user").value = "";
    document.getElementById("pass").value = "";
  } catch (error) {
    console.error("Login error:", error);
    alert("Login error: " + error.message);
  }
}



async function api(url) {
  const token = localStorage.getItem("token");
  if (!token) {
    alert("Please login first");
    return null;
  }

  try {
    const res = await fetch(API + url, {
      headers: { Authorization: "Bearer " + token }
    });
    
    if (!res.ok) {
      if (res.status === 401) {
        // Token expired, redirect to login
        logout();
        window.location.href = "login.html";
        return null;
      }
      const error = await res.json();
      alert("Error: " + (error.message || "An error occurred"));
      return null;
    }
    
    return await res.json();
  } catch (error) {
    console.error("API error:", error);
    alert("API error: " + error.message);
    return null;
  }
}

async function loadWarehouses() {
  const data = await api("/warehouses");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  const rows = data.data.map(x => {
    let actionButtons = "";
    
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="editWarehouse(${x.ID},'${x.NAME}','${x.CODE}','${x.ADDRESS}','${x.CITY}','${x.STATE}','${x.COUNTRY}',${x.CAPACITY})" class="btn-edit">Update</button> `;
    }
    
    if(role === "ADMIN"){
      actionButtons += `<button onclick="deleteWarehouse(${x.ID})" class="btn-delete">Delete</button>`;
    }
    
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.NAME}</td>
        <td>${x.CODE}</td>
        <td>${x.ADDRESS}</td>
        <td>${x.CITY}</td>
        <td>${x.STATE || '-'}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("warehouseTable").innerHTML =
    `<tr><th>ID</th><th>Name</th><th>Code</th><th>Address</th><th>City</th><th>State</th><th>Action</th></tr>${rows}`;
}

function showAddWarehouseForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add New Warehouse</h3>
      <input id="whName" placeholder="Name" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCode" placeholder="Code" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whAddress" placeholder="Address" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCity" placeholder="City" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whState" placeholder="State" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCountry" placeholder="Country" value="US" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCapacity" type="number" placeholder="Capacity" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="saveWarehouse()">Save</button>
      <button class="btn btn-secondary" onclick="cancelWarehouseForm()">Cancel</button>
    </div>
  `;
  document.getElementById("warehouseForm").innerHTML = form;
}

function editWarehouse(id,name,code,address,city,state,country,capacity){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Update Warehouse</h3>
      <input id="whId" type="hidden" value="${id}">
      <input id="whName" value="${name}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCode" value="${code}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whAddress" value="${address}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCity" value="${city}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whState" value="${state}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCountry" value="${country}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="whCapacity" type="number" value="${capacity}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="saveWarehouse()">Update</button>
      <button class="btn btn-secondary" onclick="cancelWarehouseForm()">Cancel</button>
    </div>
  `;
  document.getElementById("warehouseForm").innerHTML = form;
}

async function saveWarehouse(){
  const whId = document.getElementById("whId")?.value;
  const name = document.getElementById("whName").value.trim();
  const code = document.getElementById("whCode").value.trim();
  const address = document.getElementById("whAddress").value.trim();
  const city = document.getElementById("whCity").value.trim();
  const state = document.getElementById("whState").value.trim();
  const country = document.getElementById("whCountry").value.trim() || "US";
  const capacity = document.getElementById("whCapacity").value;

  if(!name || !code || !address || !city){
    alert("Please fill all required fields");
    return;
  }

  const method = whId ? "PUT" : "POST";
  const url = whId ? `/warehouses/${whId}` : "/warehouses";

  const res = await fetch(API + url, {
    method,
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({name,code,address,city,state,country,capacity:capacity?parseFloat(capacity):null})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelWarehouseForm();
    loadWarehouses();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelWarehouseForm(){
  document.getElementById("warehouseForm").innerHTML = "";
}

async function deleteWarehouse(id){
  if(!confirm("Delete warehouse?")) return;
  const res = await fetch(API+"/warehouses/"+id,{
    method:"DELETE",
    headers:{Authorization:"Bearer "+localStorage.getItem("token")}
  });
  const data = await res.json();
  alert(data.message);
  loadWarehouses();
}

async function loadProducts() {
  const data = await api("/products");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  const rows = data.data.map(x => {
    let actionButtons = "";
    
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="editProduct(${x.ID},'${x.NAME}','${x.SKU}',${x.CATEGORY_ID},${x.UNIT_COST},${x.SELLING_PRICE},${x.REORDER_THRESHOLD || 0})" class="btn-edit">Update</button> `;
      
      if(role === "ADMIN"){
        actionButtons += `<button onclick="deleteProduct(${x.ID})" class="btn-delete">Delete</button>`;
      }
    }
    
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.NAME}</td>
        <td>${x.SKU}</td>
        <td>${x.UNIT_COST}</td>
        <td>${x.SELLING_PRICE}</td>
        <td>${x.REORDER_THRESHOLD || 0}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("productTable").innerHTML =
    `<tr><th>ID</th><th>Name</th><th>SKU</th><th>Unit Cost</th><th>Selling Price</th><th>Reorder Threshold</th><th>Action</th></tr>${rows}`;
}

function showAddProductForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add New Product</h3>
      <label style="display:block; margin-bottom:5px; font-weight:600;">Product Name</label>
      <input id="prodName" placeholder="Product Name" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">SKU</label>
      <input id="prodSku" placeholder="SKU" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Category ID</label>
      <input id="prodCategory" placeholder="Category ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Unit Cost</label>
      <input id="prodCost" placeholder="Unit Cost" type="number" step="0.01" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Selling Price</label>
      <input id="prodPrice" placeholder="Selling Price" type="number" step="0.01" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Reorder Threshold</label>
      <input id="prodThreshold" placeholder="Reorder Threshold" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <button class="btn btn-primary" onclick="saveProduct()">Save</button>
      <button class="btn btn-secondary" onclick="cancelProductForm()">Cancel</button>
    </div>
  `;
  document.getElementById("productForm").innerHTML = form;
}

function editProduct(id,name,sku,category,cost,price,threshold){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Update Product</h3>
      <input id="prodId" type="hidden" value="${id}">
      <label style="display:block; margin-bottom:5px; font-weight:600;">Product Name</label>
      <input id="prodName" value="${name}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">SKU</label>
      <input id="prodSku" value="${sku}" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Category ID</label>
      <input id="prodCategory" value="${category}" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Unit Cost</label>
      <input id="prodCost" value="${cost}" type="number" step="0.01" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Selling Price</label>
      <input id="prodPrice" value="${price}" type="number" step="0.01" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Reorder Threshold</label>
      <input id="prodThreshold" value="${threshold || 0}" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <button class="btn btn-primary" onclick="saveProduct()">Update</button>
      <button class="btn btn-secondary" onclick="cancelProductForm()">Cancel</button>
    </div>
  `;
  document.getElementById("productForm").innerHTML = form;
}

async function saveProduct(){
  const prodId = document.getElementById("prodId")?.value;
  const name = document.getElementById("prodName").value.trim();
  const sku = document.getElementById("prodSku").value.trim();
  const category_id = document.getElementById("prodCategory").value;
  const unit_cost = document.getElementById("prodCost").value;
  const selling_price = document.getElementById("prodPrice").value;
  const reorder_threshold = document.getElementById("prodThreshold")?.value || 0;

  if(!name || !sku || !unit_cost || !selling_price){
    alert("Please fill all required fields");
    return;
  }

  const method = prodId ? "PUT" : "POST";
  const url = prodId ? `/products/${prodId}` : "/products";

  const res = await fetch(API + url, {
    method,
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({sku,name,category_id:category_id?parseInt(category_id):null,unit_cost:parseFloat(unit_cost),selling_price:parseFloat(selling_price),reorder_threshold})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelProductForm();
    loadProducts();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelProductForm(){
  document.getElementById("productForm").innerHTML = "";
}

async function deleteProduct(id){
  if(!confirm("Delete product?")) return;
  const res = await fetch(API+"/products/"+id,{
    method:"DELETE",
    headers:{Authorization:"Bearer "+localStorage.getItem("token")}
  });
  const data = await res.json();
  alert(data.message);
  loadProducts();
}


async function loadInventory() {
  const data = await api("/inventory");
  if (!data) return;
  
  const items = (data.data || []);
  if (items.length === 0) {
    document.getElementById("inventory").innerHTML = "<li>No inventory items found</li>";
    return;
  }
  document.getElementById("inventory").innerHTML =
    items.map(x => `<li>${x.warehouse || x.WAREHOUSE} - ${x.product || x.PRODUCT} : ${x.QUANTITY_ON_HAND || 0} units</li>`).join("");
}

async function showAddInventoryForm(){
  // Load warehouses and products to populate dropdowns
  const warehouseData = await api("/warehouses");
  const productData = await api("/products");
  
  if(!warehouseData || !productData) return;

  const warehouseOptions = warehouseData.data.map(w => 
    `<option value="${w.ID}">${w.NAME}</option>`
  ).join("");
  
  const productOptions = productData.data.map(p => 
    `<option value="${p.ID}">${p.NAME} (${p.SKU})</option>`
  ).join("");

  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Stock</h3>
      <label style="display:block; margin-bottom:5px; font-weight:600;">Warehouse</label>
      <select id="invWarehouse" style="display:block; margin:10px 0; padding:8px; width:100%;">
        <option value="">-- Select Warehouse --</option>
        ${warehouseOptions}
      </select>
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Product</label>
      <select id="invProduct" style="display:block; margin:10px 0; padding:8px; width:100%;">
        <option value="">-- Select Product --</option>
        ${productOptions}
      </select>
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Quantity</label>
      <input id="invQty" placeholder="Quantity" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <button class="btn btn-primary" onclick="saveInventory()">Save</button>
      <button class="btn btn-secondary" onclick="cancelInventoryForm()">Cancel</button>
    </div>
  `;
  document.getElementById("inventoryForm").innerHTML = form;
}

async function saveInventory(){
  const warehouse_id = document.getElementById("invWarehouse").value;
  const product_id = document.getElementById("invProduct").value;
  const qty = document.getElementById("invQty").value;

  if(!warehouse_id || !product_id || !qty){
    alert("Please fill all fields");
    return;
  }

  const res = await fetch(API + "/inventory/adjust", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({warehouse_id:parseInt(warehouse_id),product_id:parseInt(product_id),qty:parseInt(qty)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelInventoryForm();
    loadInventory();
  }else{
    alert("Error: " + (data.message || data.error || "Unknown error"));
  }
}

function cancelInventoryForm(){
  document.getElementById("inventoryForm").innerHTML = "";
}

async function showDeleteInventoryForm(){
  // Load warehouses and products to populate dropdowns
  const warehouseData = await api("/warehouses");
  const productData = await api("/products");
  
  if(!warehouseData || !productData) return;

  const warehouseOptions = warehouseData.data.map(w => 
    `<option value="${w.ID}">${w.NAME}</option>`
  ).join("");
  
  const productOptions = productData.data.map(p => 
    `<option value="${p.ID}">${p.NAME} (${p.SKU})</option>`
  ).join("");

  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#ffe6e6; border-radius:8px; border:1px solid #ef4444;">
      <h3>Delete Stock</h3>
      <label style="display:block; margin-bottom:5px; font-weight:600;">Warehouse</label>
      <select id="delWarehouse" style="display:block; margin:10px 0; padding:8px; width:100%;">
        <option value="">-- Select Warehouse --</option>
        ${warehouseOptions}
      </select>
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Product</label>
      <select id="delProduct" style="display:block; margin:10px 0; padding:8px; width:100%;">
        <option value="">-- Select Product --</option>
        ${productOptions}
      </select>
      
      <label style="display:block; margin-bottom:5px; font-weight:600;">Quantity to Remove</label>
      <input id="delQty" placeholder="Quantity" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      
      <button class="btn btn-delete" onclick="deleteInventory()" style="background-color: #ef4444;">Delete</button>
      <button class="btn btn-secondary" onclick="cancelInventoryForm()">Cancel</button>
    </div>
  `;
  document.getElementById("inventoryForm").innerHTML = form;
}

async function deleteInventory(){
  const warehouse_id = document.getElementById("delWarehouse").value;
  const product_id = document.getElementById("delProduct").value;
  const qty = document.getElementById("delQty").value;

  if(!warehouse_id || !product_id || !qty){
    alert("Please fill all fields");
    return;
  }

  if(!confirm("Are you sure you want to delete " + qty + " units from inventory?")){
    return;
  }

  // Send negative quantity to adjust endpoint
  const res = await fetch(API + "/inventory/adjust", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({warehouse_id:parseInt(warehouse_id),product_id:parseInt(product_id),qty:-parseInt(qty)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelInventoryForm();
    loadInventory();
  }else{
    alert("Error: " + (data.message || data.error || "Unknown error"));
  }
}

async function loadAlerts() {
  // Load warehouses for dropdown if not already loaded
  const warehouseSelect = document.getElementById("warehouseFilter");
  if(warehouseSelect.children.length === 1) { // Only "All Warehouses" option exists
    const warehouseData = await api("/warehouses");
    if(warehouseData) {
      warehouseData.data.forEach(w => {
        const option = document.createElement("option");
        option.value = w.ID;
        option.textContent = w.NAME;
        warehouseSelect.appendChild(option);
      });
    }
  }

  // Load alerts
  const data = await api("/alerts");
  if (!data) return;
  
  const items = (data.data || []);
  
  // Get selected warehouse from dropdown
  const selectedWarehouseId = warehouseSelect.value;
  
  // Filter alerts based on selected warehouse
  let filteredItems = items;
  if(selectedWarehouseId) {
    filteredItems = items.filter(item => item.WAREHOUSE_ID == selectedWarehouseId);
  }
  
  if (filteredItems.length === 0) {
    document.getElementById("alerts").innerHTML = "<li>✓ No low stock alerts</li>";
    return;
  }

  // Group alerts by warehouse
  const grouped = {};
  filteredItems.forEach(item => {
    const warehouse = item.WAREHOUSE;
    if(!grouped[warehouse]) {
      grouped[warehouse] = [];
    }
    grouped[warehouse].push(item);
  });

  let html = `<div style="margin-top:20px;">`;

  Object.keys(grouped).sort().forEach(warehouseName => {
    const warehouseAlerts = grouped[warehouseName];
    const totalAlerts = warehouseAlerts.length;
    
    html += `
      <div style="margin-bottom:30px; border:2px solid #ff9100; border-radius:8px; padding:15px;">
        <h3 style="margin:0 0 15px 0; color:#ff9100; display:flex; align-items:center;">
          🏭 ${warehouseName} <span style="margin-left:10px; background:#ff9100; color:white; padding:2px 8px; border-radius:12px; font-size:12px; font-weight:600;">${totalAlerts} items</span>
        </h3>
        
        <table style="width:100%; border-collapse:collapse;">
          <tr style="background:#fff3e0; border-bottom:2px solid #ff9100;">
            <th style="padding:10px; text-align:left;">Product</th>
            <th style="padding:10px; text-align:center;">SKU</th>
            <th style="padding:10px; text-align:center;">Current Stock</th>
            <th style="padding:10px; text-align:center;">Threshold</th>
            <th style="padding:10px; text-align:center;">Status</th>
          </tr>
    `;

    warehouseAlerts.forEach(item => {
      const shortage = item.REORDER_THRESHOLD - item.QUANTITY_ON_HAND;
      const isOutOfStock = item.QUANTITY_ON_HAND === 0;
      const isAboveThreshold = item.QUANTITY_ON_HAND > item.REORDER_THRESHOLD;
      let statusColor, statusText;
      if (isOutOfStock) {
        statusColor = '#dc2626';
        statusText = '🔴 OUT OF STOCK';
      } else if (isAboveThreshold) {
        statusColor = '#22c55e';
        statusText = '🟢 STOCK HEALTHY';
      } else {
        statusColor = '#ff9100';
        statusText = `🟠 SHORT BY ${shortage}`;
      }
      html += `
        <tr style="border-bottom:1px solid #ffe0b2;">
          <td style="padding:10px;">${item.PRODUCT}</td>
          <td style="padding:10px; text-align:center; font-size:12px;">${item.SKU}</td>
          <td style="padding:10px; text-align:center; font-weight:600; color:#d32f2f;">${item.QUANTITY_ON_HAND}</td>
          <td style="padding:10px; text-align:center;">${item.REORDER_THRESHOLD}</td>
          <td style="padding:10px; text-align:center;">
            <span style="background:${statusColor}; color:white; padding:5px 10px; border-radius:4px; font-size:11px; font-weight:600; white-space:nowrap;">
              ${statusText}
            </span>
          </td>
        </tr>
      `;
    });

    html += `</table></div>`;
  });

  html += `</div>`;
  document.getElementById("alerts").innerHTML = html;
}// Product Categories
async function loadCategories() {
  const data = await api("/categories");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  const rows = data.data.map(x => {
    let actionButtons = "";
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="editCategory(${x.ID},'${x.NAME}','${x.DESCRIPTION}',${x.PARENT_ID})" class="btn-edit">Update</button> `;
      if(role === "ADMIN"){
        actionButtons += `<button onclick="deleteCategory(${x.ID})" class="btn-delete">Delete</button>`;
      }
    }
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.NAME}</td>
        <td>${x.DESCRIPTION || '-'}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("categoryTable").innerHTML = `<tr><th>ID</th><th>Name</th><th>Description</th><th>Action</th></tr>${rows}`;
}

function showAddCategoryForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Category</h3>
      <input id="catName" placeholder="Category Name" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <textarea id="catDesc" placeholder="Description" style="display:block; margin:10px 0; padding:8px; width:100%;"></textarea>
      <button class="btn btn-primary" onclick="saveCategory()">Save</button>
      <button class="btn btn-secondary" onclick="cancelCategoryForm()">Cancel</button>
    </div>
  `;
  document.getElementById("categoryForm").innerHTML = form;
}

async function saveCategory(){
  const catId = document.getElementById("catId")?.value;
  const name = document.getElementById("catName").value.trim();
  const description = document.getElementById("catDesc").value.trim();

  if(!name) {
    alert("Please enter category name");
    return;
  }

  const url = catId ? `/categories/${catId}` : "/categories";
  const method = catId ? "PUT" : "POST";

  const res = await fetch(API + url, {
    method,
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({name, description})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelCategoryForm();
    loadCategories();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelCategoryForm(){
  document.getElementById("categoryForm").innerHTML = "";
}

// Suppliers
async function loadSuppliers() {
  const data = await api("/suppliers");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  const rows = data.data.map(x => {
    let actionButtons = "";
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="editSupplier(${x.ID},'${x.NAME}','${x.EMAIL}','${x.PHONE}')" class="btn-edit">Update</button> `;
      if(role === "ADMIN"){
        actionButtons += `<button onclick="deleteSupplier(${x.ID})" class="btn-delete">Delete</button>`;
      }
    }
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.NAME}</td>
        <td>${x.EMAIL || '-'}</td>
        <td>${x.PHONE || '-'}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("supplierTable").innerHTML = `<tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Action</th></tr>${rows}`;
}

function showAddSupplierForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Supplier</h3>
      <input id="supName" placeholder="Supplier Name" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="supEmail" placeholder="Email" type="email" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="supPhone" placeholder="Phone" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="saveSupplier()">Save</button>
      <button class="btn btn-secondary" onclick="cancelSupplierForm()">Cancel</button>
    </div>
  `;
  document.getElementById("supplierForm").innerHTML = form;
}

async function saveSupplier(){
  const supId = document.getElementById("supId")?.value;
  const name = document.getElementById("supName").value.trim();
  const email = document.getElementById("supEmail").value.trim();
  const phone = document.getElementById("supPhone").value.trim();

  if(!name) {
    alert("Please enter supplier name");
    return;
  }

  const url = supId ? `/suppliers/${supId}` : "/suppliers";
  const method = supId ? "PUT" : "POST";

  const res = await fetch(API + url, {
    method,
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({name, email, phone})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelSupplierForm();
    loadSuppliers();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelSupplierForm(){
  document.getElementById("supplierForm").innerHTML = "";
}

// ===== CATEGORY SUPPLIERS MANAGEMENT =====

let allCategories = [];
let allSuppliers = [];

// Initialize category-supplier management when page loads
window.addEventListener("DOMContentLoaded", () => {
  // Add click outside handlers to close dropdowns
  document.addEventListener("click", (e) => {
    if(!e.target.closest("#catSearchInput") && !e.target.closest("#catDropdownList")) {
      document.getElementById("catDropdownList").style.display = "none";
    }
    if(!e.target.closest("#supSearchInput") && !e.target.closest("#supDropdownList")) {
      document.getElementById("supDropdownList").style.display = "none";
    }
  });
  
  // Show category dropdown on focus
  document.getElementById("catSearchInput").addEventListener("focus", () => {
    loadCategorySuppliersUI();
  });
  
  // Show supplier dropdown on focus
  document.getElementById("supSearchInput").addEventListener("focus", () => {
    loadCategorySuppliersUI();
  });
});

async function loadCategorySuppliersUI() {
  // Load categories if not already loaded
  if(allCategories.length === 0) {
    try {
      const data = await api("/categories");
      if(data && data.data) {
        allCategories = data.data;
        displayCategoryDropdown(allCategories);
      }
    } catch(err) {
      console.error("Error loading categories:", err);
    }
  }

  // Load all suppliers if not already loaded
  if(allSuppliers.length === 0) {
    try {
      const data = await api("/suppliers");
      if(data && data.data) {
        allSuppliers = data.data;
        displaySupplierDropdown(allSuppliers);
      }
    } catch(err) {
      console.error("Error loading suppliers:", err);
    }
  }

  // Show dropdowns
  document.getElementById("catDropdownList").style.display = "block";
  document.getElementById("supDropdownList").style.display = "block";
  displayCategoryDropdown(allCategories);
  displaySupplierDropdown(allSuppliers);

  // Load suppliers for selected category if one is selected
  const categoryId = document.getElementById("catSuppCategorySelect").value;
  if(categoryId) {
    loadCategorySuppliers(categoryId);
  }
}

function displayCategoryDropdown(categories) {
  const catList = document.getElementById("catDropdownList");
  if(categories.length === 0) {
    catList.innerHTML = `<div style="padding:10px; color:#999;">No categories found</div>`;
    return;
  }
  
  catList.innerHTML = categories.map(cat => `
    <div onclick="selectCategory(${cat.ID}, '${cat.NAME.replace(/'/g, "\\'")}')" 
         style="padding:10px; cursor:pointer; border-bottom:1px solid #f0f0f0; hover:background:#f9f9f9;">
      ${cat.NAME}
    </div>
  `).join("");
}

function displaySupplierDropdown(suppliers) {
  const supList = document.getElementById("supDropdownList");
  if(suppliers.length === 0) {
    supList.innerHTML = `<div style="padding:10px; color:#999;">No suppliers found</div>`;
    return;
  }
  
  supList.innerHTML = suppliers.map(sup => `
    <div onclick="selectSupplier(${sup.ID}, '${sup.NAME.replace(/'/g, "\\'")}')" 
         style="padding:10px; cursor:pointer; border-bottom:1px solid #f0f0f0;">
      ${sup.NAME}
    </div>
  `).join("");
}

function filterCategoryDropdown() {
  const searchTerm = document.getElementById("catSearchInput").value.toLowerCase();
  const filtered = allCategories.filter(cat => cat.NAME.toLowerCase().includes(searchTerm));
  displayCategoryDropdown(filtered);
}

function filterSupplierDropdown() {
  const searchTerm = document.getElementById("supSearchInput").value.toLowerCase();
  const filtered = allSuppliers.filter(sup => sup.NAME.toLowerCase().includes(searchTerm));
  displaySupplierDropdown(filtered);
}

function selectCategory(categoryId, categoryName) {
  document.getElementById("catSearchInput").value = categoryName;
  document.getElementById("catSuppCategorySelect").value = categoryId;
  document.getElementById("catDropdownList").style.display = "none";
  loadCategorySuppliers(categoryId);
}

function selectSupplier(supplierId, supplierName) {
  document.getElementById("supSearchInput").value = supplierName;
  document.getElementById("catSuppSupplierSelect").value = supplierId;
  document.getElementById("supDropdownList").style.display = "none";
}

async function loadCategorySuppliers(categoryId) {
  const categoryName = document.getElementById("catSearchInput").value;
  document.getElementById("catSuppHeader").textContent = `Suppliers for ${categoryName}`;

  try {
    const data = await api(`/category/${categoryId}/suppliers`);

    if(!data || data.data.length === 0) {
      document.getElementById("catSuppBody").innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px; color:#999;">No suppliers linked to this category</td></tr>`;
      return;
    }

    const role = localStorage.getItem("role");
    const rows = data.data.map(sup => {
      let actionBtn = "";
      if(role !== "VIEWER") {
        actionBtn = `<button onclick="unlinkSupplierFromCategory(${categoryId}, ${sup.ID})" class="btn-delete">Unlink</button>`;
      }
      return `
        <tr>
          <td style="padding:10px;">${sup.NAME}</td>
          <td style="padding:10px;">${sup.EMAIL || '-'}</td>
          <td style="padding:10px;">${sup.PHONE || '-'}</td>
          <td style="padding:10px; text-align:center;">${actionBtn || 'No actions'}</td>
        </tr>
      `;
    }).join("");

    document.getElementById("catSuppBody").innerHTML = rows;
  } catch(err) {
    console.error("Error loading category suppliers:", err);
    document.getElementById("catSuppBody").innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px; color:red;">Error loading data</td></tr>`;
  }
}

async function linkSupplierToCategory() {
  const categoryId = document.getElementById("catSuppCategorySelect").value;
  const supplierId = document.getElementById("catSuppSupplierSelect").value;

  if(!categoryId || !supplierId) {
    alert("Please select both category and supplier");
    return;
  }

  const res = await fetch(`${API}/category/${categoryId}/suppliers/${supplierId}`, {
    method: "POST",
    headers: {Authorization: "Bearer " + localStorage.getItem("token")}
  });

  const data = await res.json();
  if(res.ok) {
    alert("Supplier linked to category!");
    // Clear supplier selection
    document.getElementById("supSearchInput").value = "";
    document.getElementById("catSuppSupplierSelect").value = "";
    // Reload category suppliers
    loadCategorySuppliers(categoryId);
  } else {
    alert("Error: " + (data.error || data.message));
  }
}

async function unlinkSupplierFromCategory(categoryId, supplierId) {
  if(!confirm("Unlink this supplier from category?")) return;

  const res = await fetch(`${API}/category/${categoryId}/suppliers/${supplierId}`, {
    method: "DELETE",
    headers: {Authorization: "Bearer " + localStorage.getItem("token")}
  });

  const data = await res.json();
  if(res.ok) {
    alert("Supplier unlinked!");
    loadCategorySuppliersUI();
  } else {
    alert("Error: " + data.error);
  }
}

// Inventory Transactions
async function loadInventoryTransactions() {
  const data = await api("/inventory/transactions");
  if (!data) return;

  if(data.data.length === 0) {
    document.getElementById("transactionTable").innerHTML = `<tr><th>ID</th><th>Warehouse</th><th>Product</th><th>Qty Delta</th><th>Date</th><th>Performed By</th></tr><tr><td colspan="6" style="text-align:center; padding:20px; color:#999;">No transactions yet</td></tr>`;
    return;
  }

  const rows = data.data.map(x => {
    const date = new Date(x.CREATED_AT).toLocaleString();
    const qty = x.QUANTITY_DELTA >= 0 ? `<span style="color:green;">+${x.QUANTITY_DELTA}</span>` : `<span style="color:red;">${x.QUANTITY_DELTA}</span>`;
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.WAREHOUSE_NAME}</td>
        <td>${x.PRODUCT_NAME}</td>
        <td>${qty}</td>
        <td>${date}</td>
        <td>${x.PERFORMED_BY || '-'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("transactionTable").innerHTML = `<tr><th>ID</th><th>Warehouse</th><th>Product</th><th>Qty Delta</th><th>Date</th><th>Performed By</th></tr>${rows}`;
}

// Transfer Orders
async function loadTransferOrders() {
  const data = await api("/transfer-orders");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  if(data.data.length === 0) {
    document.getElementById("transferTable").innerHTML = `<tr><th>ID</th><th>Source</th><th>Destination</th><th>Action</th></tr><tr><td colspan="4" style="text-align:center; padding:20px; color:#999;">No transfers</td></tr>`;
    return;
  }

  const rows = data.data.map(x => {
    let actionButtons = "";
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="completeTransfer(${x.ID})" class="btn-success" style="margin-right:5px;">Complete</button> `;
      actionButtons += `<button onclick="deleteTransfer(${x.ID})" class="btn-delete">Delete</button>`;
    }
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.SOURCE_WAREHOUSE}</td>
        <td>${x.DESTINATION_WAREHOUSE}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("transferTable").innerHTML = `<tr><th>ID</th><th>Source</th><th>Destination</th><th>Action</th></tr>${rows}`;
}

async function completeTransfer(transferId) {
  if(!confirm("Complete this transfer?")) return;

  const res = await fetch(API + `/transfer-orders/${transferId}/complete`, {
    method: "POST",
    headers: {Authorization: "Bearer " + localStorage.getItem("token")}
  });

  const data = await res.json();
  if(res.ok) {
    alert(data.message);
    loadTransferOrders();
  } else {
    alert("Error: " + (data.message || data.error));
  }
}

async function deleteTransfer(transferId) {
  if(!confirm("Delete this transfer? This will also delete all transfer items.")) return;

  const res = await fetch(API + `/transfer-orders/${transferId}`, {
    method: "DELETE",
    headers: {Authorization: "Bearer " + localStorage.getItem("token")}
  });

  const data = await res.json();
  if(res.ok) {
    alert(data.message);
    loadTransferOrders();
  } else {
    alert("Error: " + (data.message || data.error));
  }
}

// Purchase Orders
async function loadPurchaseOrders() {
  const data = await api("/purchase-orders");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  if(data.data.length === 0) {
    document.getElementById("poTable").innerHTML = `<tr><th>ID</th><th>PO Number</th><th>Supplier</th><th>Warehouse</th><th>Action</th></tr><tr><td colspan="5" style="text-align:center; padding:20px; color:#999;">No purchase orders</td></tr>`;
    return;
  }

  const rows = data.data.map(x => {
    let actionButtons = "";
    if(role !== "VIEWER"){
      actionButtons += `<button onclick="deletePO(${x.ID})" class="btn-delete">Delete</button>`;
    }
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.PO_NUMBER}</td>
        <td>${x.SUPPLIER_NAME || 'Unknown'}</td>
        <td>${x.WAREHOUSE_NAME || 'Unknown'}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("poTable").innerHTML = `<tr><th>ID</th><th>PO Number</th><th>Supplier</th><th>Warehouse</th><th>Action</th></tr>${rows}`;
}

async function deletePO(poId) {
  if(!confirm("Delete this purchase order? This will also delete all PO items.")) return;

  const res = await fetch(API + `/purchase-orders/${poId}`, {
    method: "DELETE",
    headers: {Authorization: "Bearer " + localStorage.getItem("token")}
  });

  const data = await res.json();
  if(res.ok) {
    alert(data.message);
    loadPurchaseOrders();
  } else {
    alert("Error: " + (data.message || data.error));
  }
}

function showAddPOForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Purchase Order</h3>
      <input id="poSupplier" placeholder="Supplier ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="poWarehouse" placeholder="Warehouse ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="savePO()">Save</button>
      <button class="btn btn-secondary" onclick="cancelPOForm()">Cancel</button>
    </div>
  `;
  document.getElementById("poForm").innerHTML = form;
}

async function savePO(){
  const supplier_id = document.getElementById("poSupplier").value;
  const warehouse_id = document.getElementById("poWarehouse").value;

  if(!supplier_id || !warehouse_id) {
    alert("Please fill all fields");
    return;
  }

  const res = await fetch(API + "/purchase-orders", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({supplier_id:parseInt(supplier_id), warehouse_id:parseInt(warehouse_id)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelPOForm();
    loadPurchaseOrders();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelPOForm(){
  document.getElementById("poForm").innerHTML = "";
}

// PO Line Items
async function loadPOLineItems() {
  const data = await api("/po-line-items");
  if (!data) return;

  const rows = data.data.map(x => `
    <tr>
      <td>${x.ID}</td>
      <td>${x.PO_ID}</td>
      <td>${x.PRODUCT_ID}</td>
      <td>${x.QTY_ORDERED}</td>
    </tr>
  `).join("");

  document.getElementById("poItemTable").innerHTML = `<tr><th>ID</th><th>PO ID</th><th>Product ID</th><th>Qty</th></tr>${rows}`;
}

function showAddPOItemForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add PO Line Item</h3>
      <input id="poItemPO" placeholder="PO ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="poItemProduct" placeholder="Product ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="poItemQty" placeholder="Quantity" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="savePOItem()">Save</button>
      <button class="btn btn-secondary" onclick="cancelPOItemForm()">Cancel</button>
    </div>
  `;
  document.getElementById("poItemForm").innerHTML = form;
}

async function savePOItem(){
  const po_id = document.getElementById("poItemPO").value;
  const product_id = document.getElementById("poItemProduct").value;
  const qty_ordered = document.getElementById("poItemQty").value;

  if(!po_id || !product_id || !qty_ordered) {
    alert("Please fill all fields");
    return;
  }

  const res = await fetch(API + "/po-line-items", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({po_id:parseInt(po_id), product_id:parseInt(product_id), qty_ordered:parseInt(qty_ordered)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelPOItemForm();
    loadPOLineItems();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelPOItemForm(){
  document.getElementById("poItemForm").innerHTML = "";
}

// Transfer Orders
async function loadTransferOrders() {
  const data = await api("/transfer-orders");
  if (!data) return;

  const role = localStorage.getItem("role");
  
  const rows = data.data.map(x => {
    let actionButtons = "";
    if(role !== "VIEWER" && role !== "OPERATOR"){
      actionButtons += `<button onclick="deleteTransfer(${x.ID})" class="btn-delete">Delete</button>`;
    }
    return `
      <tr>
        <td>${x.ID}</td>
        <td>${x.SOURCE_WAREHOUSE_ID}</td>
        <td>${x.DESTINATION_WAREHOUSE_ID}</td>
        <td>${actionButtons || 'No actions'}</td>
      </tr>
    `;
  }).join("");

  document.getElementById("transferTable").innerHTML = `<tr><th>ID</th><th>Source</th><th>Destination</th><th>Action</th></tr>${rows}`;
}

function showAddTransferForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Transfer Order</h3>
      <input id="transferSource" placeholder="Source Warehouse ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="transferDest" placeholder="Destination Warehouse ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="saveTransfer()">Save</button>
      <button class="btn btn-secondary" onclick="cancelTransferForm()">Cancel</button>
    </div>
  `;
  document.getElementById("transferForm").innerHTML = form;
}

async function saveTransfer(){
  const source_id = document.getElementById("transferSource").value;
  const dest_id = document.getElementById("transferDest").value;

  if(!source_id || !dest_id) {
    alert("Please fill all fields");
    return;
  }

  const res = await fetch(API + "/transfer-orders", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({source_warehouse_id:parseInt(source_id), destination_warehouse_id:parseInt(dest_id)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelTransferForm();
    loadTransferOrders();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelTransferForm(){
  document.getElementById("transferForm").innerHTML = "";
}

// Transfer Line Items
async function loadTransferLineItems() {
  const data = await api("/transfer-line-items");
  if (!data) return;

  // Group items by transfer ID
  const grouped = {};
  data.data.forEach(x => {
    if(!grouped[x.TRANSFER_ID]) grouped[x.TRANSFER_ID] = [];
    grouped[x.TRANSFER_ID].push(x);
  });

  let html = `<tr><th>ID</th><th>Transfer ID</th><th>Product</th><th>Qty</th><th>Action</th></tr>`;
  
  Object.keys(grouped).forEach(transferId => {
    grouped[transferId].forEach(item => {
      html += `
        <tr>
          <td>${item.ID}</td>
          <td>${item.TRANSFER_ID}</td>
          <td>${item.PRODUCT_ID}</td>
          <td>${item.QTY_REQUESTED}</td>
          <td><button onclick="completeTransfer(${item.TRANSFER_ID})" class="btn btn-success">✓ Transfer</button></td>
        </tr>
      `;
    });
  });

  document.getElementById("transferItemTable").innerHTML = html;
}

async function completeTransfer(transferId) {
  if(!confirm(`Complete transfer #${transferId}? This will update inventory and transactions.`)) {
    return;
  }

  try {
    const token = localStorage.getItem("token");
    if(!token) {
      alert("Error: No authentication token. Please login again.");
      return;
    }

    const res = await fetch(API + `/transfer-orders/${transferId}/complete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({})
    });

    const data = await res.json();
    
    if(res.ok) {
      alert(data.message || "Transfer completed successfully!");
      loadTransferLineItems();
      loadInventory();
      loadInventoryTransactions();
    } else {
      alert("Error: " + (data.message || data.error || "Unknown error occurred"));
    }
  } catch(err) {
    console.error("Transfer error:", err);
    alert("Error: " + err.message);
  }
}

function showAddTransferItemForm(){
  const form = `
    <div style="margin-bottom:20px; padding:20px; background:#f5f5f5; border-radius:8px;">
      <h3>Add Transfer Item</h3>
      <input id="transferItemId" placeholder="Transfer ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="transferItemProduct" placeholder="Product ID" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <input id="transferItemQty" placeholder="Quantity" type="number" style="display:block; margin:10px 0; padding:8px; width:100%;">
      <button class="btn btn-primary" onclick="saveTransferItem()">Save</button>
      <button class="btn btn-secondary" onclick="cancelTransferItemForm()">Cancel</button>
    </div>
  `;
  document.getElementById("transferItemForm").innerHTML = form;
}

async function saveTransferItem(){
  const transfer_id = document.getElementById("transferItemId").value;
  const product_id = document.getElementById("transferItemProduct").value;
  const qty_requested = document.getElementById("transferItemQty").value;

  if(!transfer_id || !product_id || !qty_requested) {
    alert("Please fill all fields");
    return;
  }

  const res = await fetch(API + "/transfer-line-items", {
    method: "POST",
    headers: {"Content-Type":"application/json", Authorization:"Bearer "+localStorage.getItem("token")},
    body: JSON.stringify({transfer_id:parseInt(transfer_id), product_id:parseInt(product_id), qty_requested:parseInt(qty_requested)})
  });

  const data = await res.json();
  if(res.ok){
    alert(data.message);
    cancelTransferItemForm();
    loadTransferLineItems();
  }else{
    alert("Error: " + data.message);
  }
}

function cancelTransferItemForm(){
  document.getElementById("transferItemForm").innerHTML = "";
}
