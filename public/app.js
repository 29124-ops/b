// ========================================================
// BB Organic POS & Dashboard Application State & Logic
// ========================================================

const API_BASE = ''; // Same origin (http://localhost:8000)

let productsState = [];
let cartState = [];
let activeCategory = 'ทั้งหมด';
let activeSearchQuery = '';
let activePaymentMethod = 'cash';

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  setupNavigation();
  setupSearchAndFilters();
  loadProducts();
  loadDashboardData();
  renderCart();
});

// Live Clock
function initClock() {
  const clockEl = document.getElementById('live-clock');
  function update() {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  update();
  setInterval(update, 1000);
}

// Navigation Tabs
function setupNavigation() {
  const tabButtons = document.querySelectorAll('.nav-tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      switchTab(targetTab);
    });
  });
}

function switchTab(tabId) {
  // Update Buttons
  document.querySelectorAll('.nav-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
  });

  // Update Views
  document.querySelectorAll('.tab-view').forEach(view => {
    view.classList.toggle('active', view.id === `view-${tabId}`);
  });

  // Trigger data reload for active tab
  if (tabId === 'dashboard') {
    loadDashboardData();
  } else if (tabId === 'inventory') {
    loadInventoryData();
  } else if (tabId === 'history') {
    loadSalesHistory();
  } else if (tabId === 'pos') {
    loadProducts();
  }
}

// ========================================================
// 1. PRODUCTS & POS SYSTEM
// ========================================================

async function loadProducts() {
  try {
    const res = await fetch(`${API_BASE}/api/products`);
    const result = await res.json();
    if (result.success) {
      productsState = result.data;
      renderProductsGrid();
      updateLowStockBadge();
    }
  } catch (err) {
    console.warn('API fetch failed, checking fallback data:', err);
    // Use fallback sample products if server is not responding yet
    if (productsState.length === 0) {
      productsState = getSampleProductsFallback();
      renderProductsGrid();
    }
  }
}

function setupSearchAndFilters() {
  // POS Search Input
  const posSearchInput = document.getElementById('pos-search-input');
  if (posSearchInput) {
    posSearchInput.addEventListener('input', (e) => {
      activeSearchQuery = e.target.value.trim().toLowerCase();
      renderProductsGrid();
    });
  }

  // POS Category Pills
  const catPills = document.querySelectorAll('#pos-category-pills .category-pill');
  catPills.forEach(pill => {
    pill.addEventListener('click', () => {
      catPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeCategory = pill.getAttribute('data-category');
      renderProductsGrid();
    });
  });

  // Inventory Search Input
  const invSearchInput = document.getElementById('inventory-search-input');
  if (invSearchInput) {
    invSearchInput.addEventListener('input', () => {
      loadInventoryData();
    });
  }
}

function renderProductsGrid() {
  const grid = document.getElementById('pos-products-grid');
  if (!grid) return;

  // Filter products
  const filtered = productsState.filter(p => {
    const matchCat = (activeCategory === 'ทั้งหมด' || p.category === activeCategory);
    const matchSearch = !activeSearchQuery || 
      p.name.toLowerCase().includes(activeSearchQuery) || 
      p.code.toLowerCase().includes(activeSearchQuery) ||
      (p.description && p.description.toLowerCase().includes(activeSearchQuery));
    return matchCat && matchSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 3rem; color: var(--text-muted);">
        <div style="font-size: 3rem; margin-bottom: 0.5rem;">🔍</div>
        <p style="font-size: 1.1rem; font-weight: 600;">ไม่พบสินค้าที่ตรงกับการค้นหา</p>
        <p style="font-size: 0.85rem; margin-top: 0.25rem;">ลองค้นหาด้วยคำอื่น หรือกดเลือกหมวดหมู่ "ทั้งหมด"</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const isOut = p.stock <= 0;
    const isLow = p.stock > 0 && p.stock <= (p.min_stock || 10);
    
    let stockBadge = `<span class="card-stock-tag in">เหลือ ${p.stock}</span>`;
    if (isOut) stockBadge = `<span class="card-stock-tag out">หมดสต็อก</span>`;
    else if (isLow) stockBadge = `<span class="card-stock-tag low">ใกล้หมด (${p.stock})</span>`;

    const imgUrl = p.image || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=80';
    const profitMargin = p.sale_price > 0 ? (((p.sale_price - p.cost_price) / p.sale_price) * 100).toFixed(0) : 0;

    return `
      <div class="product-card ${isOut ? 'out-of-stock' : ''}" onclick="${isOut ? '' : `addToCart(${p.id})`}">
        <div class="card-img-wrap">
          <img src="${imgUrl}" alt="${escapeHtml(p.name)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=80'">
          <span class="card-badge-cat">${escapeHtml(p.category)}</span>
          ${stockBadge}
        </div>
        <div class="card-body">
          <span class="card-sku">${escapeHtml(p.code)}</span>
          <h3 class="card-title" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</h3>
          
          <div class="card-footer">
            <div class="card-price-group">
              <span class="card-price">฿${formatMoney(p.sale_price)}</span>
              <span class="card-cost-hint">ทุน ฿${formatMoney(p.cost_price)} (กำไร +${profitMargin}%)</span>
            </div>
            <button class="card-add-btn" title="เพิ่มลงตะกร้า" ${isOut ? 'disabled' : ''} onclick="event.stopPropagation(); addToCart(${p.id});">
              +
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ========================================================
// 2. SHOPPING CART LOGIC
// ========================================================

function addToCart(productId) {
  const product = productsState.find(p => p.id === productId);
  if (!product) return;

  if (product.stock <= 0) {
    showToast(`สินค้า "${product.name}" หมดสต็อกแล้ว`, 'error');
    return;
  }

  const existing = cartState.find(item => item.id === productId);
  if (existing) {
    if (existing.quantity + 1 > product.stock) {
      showToast(`สินค้าคงเหลือไม่พอ (มีเพียง ${product.stock} ชิ้น)`, 'error');
      return;
    }
    existing.quantity += 1;
  } else {
    cartState.push({
      id: product.id,
      code: product.code,
      name: product.name,
      price: product.sale_price,
      cost: product.cost_price,
      image: product.image,
      stock: product.stock,
      quantity: 1
    });
  }

  renderCart();
  showToast(`เพิ่ม "${product.name}" ลงตะกร้าแล้ว`);
}

function updateCartQty(productId, delta) {
  const itemIndex = cartState.findIndex(item => item.id === productId);
  if (itemIndex === -1) return;

  const item = cartState[itemIndex];
  const newQty = item.quantity + delta;

  if (newQty <= 0) {
    cartState.splice(itemIndex, 1);
  } else {
    if (newQty > item.stock) {
      showToast(`สินค้าคงเหลือไม่พอ (มีเพียง ${item.stock} ชิ้น)`, 'error');
      return;
    }
    item.quantity = newQty;
  }

  renderCart();
}

function removeFromCart(productId) {
  cartState = cartState.filter(item => item.id !== productId);
  renderCart();
}

function clearCart() {
  if (cartState.length === 0) return;
  cartState = [];
  renderCart();
  showToast('ล้างตะกร้าสินค้าเรียบร้อย');
}

function renderCart() {
  const cartList = document.getElementById('cart-items-list');
  const badge = document.getElementById('cart-total-qty-badge');
  const subtotalEl = document.getElementById('cart-subtotal');
  const grandTotalEl = document.getElementById('cart-grand-total');
  const checkoutBtn = document.getElementById('btn-checkout');

  const totalQty = cartState.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartState.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  if (badge) badge.textContent = `${totalQty} รายการ`;
  if (subtotalEl) subtotalEl.textContent = `฿${formatMoney(subtotal)}`;
  if (grandTotalEl) grandTotalEl.textContent = `฿${formatMoney(subtotal)}`;

  if (checkoutBtn) {
    checkoutBtn.disabled = cartState.length === 0;
  }

  if (!cartList) return;

  if (cartState.length === 0) {
    cartList.innerHTML = `
      <div class="cart-empty-state">
        <div class="cart-empty-icon">🛒</div>
        <p style="font-weight: 600; color: var(--text-main);">ยังไม่มีสินค้าในตะกร้า</p>
        <p style="font-size: 0.8rem;">คลิกที่การ์ดสินค้าหรือปุ่ม (+) เพื่อเลือกสินค้า</p>
      </div>
    `;
    return;
  }

  cartList.innerHTML = cartState.map(item => `
    <div class="cart-item-row">
      <img src="${item.image || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=80'}" class="cart-item-img" alt="${escapeHtml(item.name)}">
      <div class="cart-item-details">
        <div class="cart-item-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
        <div class="cart-item-price-each">฿${formatMoney(item.price)} / ชิ้น</div>
      </div>
      <div class="cart-qty-ctrl">
        <button class="cart-qty-btn" onclick="updateCartQty(${item.id}, -1)">-</button>
        <span class="cart-qty-num">${item.quantity}</span>
        <button class="cart-qty-btn" onclick="updateCartQty(${item.id}, 1)">+</button>
      </div>
      <div class="cart-item-subtotal">฿${formatMoney(item.price * item.quantity)}</div>
      <button onclick="removeFromCart(${item.id})" style="background:none; border:none; color:var(--text-light); cursor:pointer; font-size: 1rem; padding: 0.2rem;" title="ลบ">✕</button>
    </div>
  `).join('');
}

// ========================================================
// 3. CHECKOUT & PAYMENT & RECEIPT
// ========================================================

function openCheckoutModal() {
  if (cartState.length === 0) return;

  const subtotal = cartState.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  document.getElementById('checkout-display-total').textContent = `฿${formatMoney(subtotal)}`;
  
  // Reset payment method to cash
  selectPaymentMethod('cash');
  
  const cashInput = document.getElementById('cash-received-input');
  cashInput.value = '';
  document.getElementById('cash-change-display').textContent = '฿0.00';

  // Update promptpay QR
  const qrImg = document.getElementById('promptpay-qr-img');
  const qrAmount = document.getElementById('qr-amount-text');
  if (qrAmount) qrAmount.textContent = `฿${formatMoney(subtotal)}`;
  if (qrImg) {
    // Generate PromptPay compatible QR image via QR server
    const qrData = encodeURIComponent(`https://promptpay.io/0891234567/${subtotal}.png`);
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=PROMPTPAY:0891234567:AMOUNT:${subtotal}`;
  }

  openModal('modal-checkout');
}

function selectPaymentMethod(method) {
  activePaymentMethod = method;
  
  document.querySelectorAll('.payment-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-pmethod') === method);
  });

  document.getElementById('payment-cash-section').style.display = (method === 'cash' ? 'block' : 'none');
  document.getElementById('payment-promptpay-section').style.display = (method === 'promptpay' ? 'block' : 'none');
  document.getElementById('payment-transfer-section').style.display = (method === 'transfer' ? 'block' : 'none');
}

function setCashExact() {
  const subtotal = cartState.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const input = document.getElementById('cash-received-input');
  input.value = subtotal;
  calculateCashChange();
}

function addCashReceived(amount) {
  const input = document.getElementById('cash-received-input');
  const current = parseFloat(input.value || 0);
  input.value = current + amount;
  calculateCashChange();
}

function calculateCashChange() {
  const subtotal = cartState.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const received = parseFloat(document.getElementById('cash-received-input').value || 0);
  const change = Math.max(0, received - subtotal);
  document.getElementById('cash-change-display').textContent = `฿${formatMoney(change)}`;
}

async function processCheckout() {
  if (cartState.length === 0) return;

  const subtotal = cartState.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  let amountReceived = subtotal;

  if (activePaymentMethod === 'cash') {
    amountReceived = parseFloat(document.getElementById('cash-received-input').value || 0);
    if (amountReceived < subtotal) {
      showToast(`ยอดเงินที่รับมา (฿${formatMoney(amountReceived)}) น้อยกว่ายอดชำระ (฿${formatMoney(subtotal)})`, 'error');
      return;
    }
  }

  const payload = {
    items: cartState.map(i => ({ id: i.id, quantity: i.quantity })),
    payment_method: activePaymentMethod,
    amount_received: amountReceived,
    discount: 0,
    vat_rate: 0
  };

  try {
    const res = await fetch(`${API_BASE}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (result.success) {
      closeModal('modal-checkout');
      showReceipt(result.data);
      cartState = [];
      renderCart();
      loadProducts();
      showToast('🎉 บันทึกการขายสำเร็จเรียบร้อย!');
    } else {
      showToast(result.message || 'เกิดข้อผิดพลาดในการคิดเงิน', 'error');
    }
  } catch (err) {
    console.error('Checkout error:', err);
    showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
  }
}

function showReceipt(order) {
  if (!order) return;

  document.getElementById('rcpt-order-no').textContent = order.order_no;
  document.getElementById('rcpt-date').textContent = order.created_at || new Date().toLocaleString('th-TH');

  const itemsContainer = document.getElementById('rcpt-items-list');
  itemsContainer.innerHTML = (order.items || []).map(item => `
    <div class="receipt-row">
      <span>${escapeHtml(item.product_name)} x ${item.quantity}</span>
      <strong>฿${formatMoney(item.subtotal)}</strong>
    </div>
  `).join('');

  document.getElementById('rcpt-subtotal').textContent = `฿${formatMoney(order.total_amount)}`;
  document.getElementById('rcpt-discount').textContent = `฿${formatMoney(order.discount || 0)}`;
  document.getElementById('rcpt-vat').textContent = `฿${formatMoney(order.vat || 0)}`;
  document.getElementById('rcpt-grand-total').textContent = `฿${formatMoney(order.total_amount)}`;

  let pmethodText = 'เงินสด';
  if (order.payment_method === 'promptpay') pmethodText = 'PromptPay QR';
  else if (order.payment_method === 'transfer') pmethodText = 'โอนเงิน / บัตร';
  document.getElementById('rcpt-pmethod').textContent = pmethodText;

  const cashRecRow = document.getElementById('rcpt-cash-received-row');
  const cashChgRow = document.getElementById('rcpt-cash-change-row');

  if (order.payment_method === 'cash') {
    cashRecRow.style.display = 'flex';
    cashChgRow.style.display = 'flex';
    document.getElementById('rcpt-amount-received').textContent = `฿${formatMoney(order.amount_received)}`;
    document.getElementById('rcpt-change').textContent = `฿${formatMoney(order.change_amount)}`;
  } else {
    cashRecRow.style.display = 'none';
    cashChgRow.style.display = 'none';
  }

  openModal('modal-receipt');
}

// ========================================================
// 4. DASHBOARD & PROFIT/SALES/COST ANALYTICS
// ========================================================

async function loadDashboardData() {
  try {
    const res = await fetch(`${API_BASE}/api/dashboard`);
    const result = await res.json();
    if (result.success) {
      renderDashboard(result.data);
    }
  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

function renderDashboard(data) {
  const kpi = data.kpi || {};
  const today = data.today || {};

  const totalRev = kpi.total_revenue || 0;
  const totalCost = kpi.total_cost || 0;
  const totalProfit = kpi.total_profit || 0;
  const totalOrders = kpi.total_orders || 0;

  const marginPct = totalRev > 0 ? ((totalProfit / totalRev) * 100).toFixed(1) : '0.0';

  // KPI Elements
  document.getElementById('kpi-revenue').textContent = `฿${formatMoney(totalRev)}`;
  document.getElementById('kpi-cost').textContent = `฿${formatMoney(totalCost)}`;
  document.getElementById('kpi-profit').textContent = `฿${formatMoney(totalProfit)}`;
  document.getElementById('kpi-profit-margin').textContent = `อัตรากำไร ${marginPct}%`;
  document.getElementById('kpi-orders-count').textContent = totalOrders;
  document.getElementById('kpi-low-stock-count').textContent = data.low_stock_count || 0;

  document.getElementById('kpi-today-sales').textContent = `วันนี้: ฿${formatMoney(today.today_revenue || 0)}`;
  document.getElementById('kpi-today-profit').textContent = `(กำไรวันนี้ ฿${formatMoney(today.today_profit || 0)})`;
  document.getElementById('kpi-today-orders').textContent = `วันนี้ ${today.today_orders || 0} รายการ`;

  // Render Bar Chart
  renderDashboardChart(data.daily_trends || []);

  // Render Top 5 Products
  renderTopProducts(data.top_products || []);

  // Render Recent Orders
  renderRecentOrders(data.recent_orders || []);
}

function renderDashboardChart(trends) {
  const chartEl = document.getElementById('dash-chart-bars');
  if (!chartEl) return;

  if (trends.length === 0) {
    chartEl.innerHTML = `<div style="text-align: center; width: 100%; color: var(--text-muted); margin: auto;">ยังไม่มีข้อมูลยอดขายในรอบ 7 วัน</div>`;
    return;
  }

  // Find max value to scale bars
  const maxVal = Math.max(...trends.map(t => Math.max(t.revenue, t.cost, t.profit)), 100);

  chartEl.innerHTML = trends.map(t => {
    const dateObj = new Date(t.sale_date);
    const dayLabel = dateObj.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric' });

    const revH = Math.max(6, (t.revenue / maxVal) * 160);
    const costH = Math.max(6, (t.cost / maxVal) * 160);
    const profitH = Math.max(6, (t.profit / maxVal) * 160);

    return `
      <div class="bar-group">
        <div class="bars-wrapper">
          <div class="bar-col sales" style="height: ${revH}px;" data-val="ขาย ฿${formatMoney(t.revenue)}"></div>
          <div class="bar-col cost" style="height: ${costH}px;" data-val="ทุน ฿${formatMoney(t.cost)}"></div>
          <div class="bar-col profit" style="height: ${profitH}px;" data-val="กำไร ฿${formatMoney(t.profit)}"></div>
        </div>
        <span class="bar-label">${dayLabel}</span>
      </div>
    `;
  }).join('');
}

function renderTopProducts(topList) {
  const container = document.getElementById('dash-top-products');
  if (!container) return;

  if (topList.length === 0) {
    container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1.5rem;">ยังไม่มีข้อมูลการขายสินค้า</div>`;
    return;
  }

  const maxQty = Math.max(...topList.map(p => p.total_qty), 1);

  container.innerHTML = topList.map((p, idx) => {
    const pct = ((p.total_qty / maxQty) * 100).toFixed(0);
    return `
      <div class="top-product-row">
        <div class="top-prod-header">
          <span>#${idx + 1} ${escapeHtml(p.product_name)}</span>
          <span style="color: var(--primary); font-family: 'Outfit', sans-serif;">${p.total_qty} ชิ้น (฿${formatMoney(p.total_sales)})</span>
        </div>
        <div class="top-prod-bar-bg">
          <div class="top-prod-bar-fill" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function renderRecentOrders(orders) {
  const tbody = document.getElementById('dash-recent-orders-tbody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">ยังไม่มีรายการสั่งซื้อ</td></tr>`;
    return;
  }

  tbody.innerHTML = orders.map(ord => {
    let pmethodLabel = 'เงินสด';
    if (ord.payment_method === 'promptpay') pmethodLabel = '📱 PromptPay';
    else if (ord.payment_method === 'transfer') pmethodLabel = '💳 โอน/บัตร';

    return `
      <tr>
        <td><strong>${escapeHtml(ord.order_no)}</strong></td>
        <td>${ord.created_at || '-'}</td>
        <td>${pmethodLabel}</td>
        <td style="font-family: 'Outfit'; font-weight: 700; color: var(--text-main);">฿${formatMoney(ord.total_amount)}</td>
        <td style="font-family: 'Outfit'; color: var(--text-muted);">฿${formatMoney(ord.total_cost)}</td>
        <td style="font-family: 'Outfit'; font-weight: 700; color: var(--primary);">+฿${formatMoney(ord.total_profit)}</td>
        <td>
          <button class="btn-view-receipt" onclick="viewOrderReceipt('${ord.order_no}')">ดูใบเสร็จ</button>
        </td>
      </tr>
    `;
  }).join('');
}

// ========================================================
// 5. INVENTORY & STOCK MANAGEMENT
// ========================================================

async function loadInventoryData() {
  const filterVal = document.getElementById('inventory-status-filter')?.value || 'all';
  const searchVal = document.getElementById('inventory-search-input')?.value.trim() || '';

  try {
    let url = `${API_BASE}/api/products?q=${encodeURIComponent(searchVal)}`;
    if (filterVal !== 'all') {
      url += `&stock_status=${filterVal}`;
    }
    const res = await fetch(url);
    const result = await res.json();
    if (result.success) {
      renderInventoryTable(result.data);
    }
  } catch (err) {
    console.error('Failed to load inventory:', err);
  }
}

function renderInventoryTable(products) {
  const tbody = document.getElementById('inventory-table-tbody');
  if (!tbody) return;

  if (products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem;">ไม่พบรายการสินค้า</td></tr>`;
    return;
  }

  tbody.innerHTML = products.map(p => {
    const isOut = p.stock <= 0;
    const isLow = p.stock > 0 && p.stock <= (p.min_stock || 10);

    let statusBadge = `<span class="status-badge in-stock">🟢 ปกติ (${p.stock})</span>`;
    if (isOut) statusBadge = `<span class="status-badge out-stock">🔴 หมดสต็อก</span>`;
    else if (isLow) statusBadge = `<span class="status-badge low-stock">🟡 ใกล้หมด (${p.stock})</span>`;

    const unitProfit = p.sale_price - p.cost_price;
    const profitMargin = p.sale_price > 0 ? ((unitProfit / p.sale_price) * 100).toFixed(1) : '0';

    return `
      <tr>
        <td><strong style="font-family: 'Outfit';">${escapeHtml(p.code)}</strong></td>
        <td>
          <div class="table-product-info">
            <img src="${p.image || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=500&auto=format&fit=crop&q=80'}" class="table-thumb" alt="${escapeHtml(p.name)}">
            <div>
              <div style="font-weight: 600;">${escapeHtml(p.name)}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(p.description || '')}</div>
            </div>
          </div>
        </td>
        <td><span class="card-badge-cat" style="position:static;">${escapeHtml(p.category)}</span></td>
        <td style="font-family: 'Outfit';">฿${formatMoney(p.cost_price)}</td>
        <td style="font-family: 'Outfit'; font-weight: 700; color: var(--text-main);">฿${formatMoney(p.sale_price)}</td>
        <td>
          <span style="font-family: 'Outfit'; font-weight: 700; color: var(--primary);">+฿${formatMoney(unitProfit)}</span>
          <span style="font-size: 0.75rem; color: var(--text-muted);">(${profitMargin}%)</span>
        </td>
        <td><strong style="font-family: 'Outfit'; font-size: 1.05rem;">${p.stock}</strong> ชิ้น</td>
        <td>${statusBadge}</td>
        <td>
          <div class="table-action-btns">
            <button class="btn-icon-action" onclick="openStockAdjustModal(${p.id})">📦 ปรับสต็อก</button>
            <button class="btn-icon-action" onclick="openEditProductModal(${p.id})">✏️ แก้ไข</button>
            <button class="btn-icon-action danger" onclick="deleteProduct(${p.id}, '${escapeHtml(p.name)}')">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function updateLowStockBadge() {
  const lowCount = productsState.filter(p => p.stock <= (p.min_stock || 10)).length;
  const badge = document.getElementById('low-stock-badge');
  if (badge) {
    if (lowCount > 0) {
      badge.textContent = lowCount;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }
}

// ========================================================
// 6. ADD & EDIT PRODUCT FORM
// ========================================================

function openAddProductModal() {
  document.getElementById('modal-product-title').textContent = '➕ เพิ่มรายการสินค้าใหม่';
  document.getElementById('prod-id').value = '';
  document.getElementById('product-form').reset();
  generateAutoBarcode();
  updateProfitPreview();
  openModal('modal-product');
}

function openEditProductModal(productId) {
  const product = productsState.find(p => p.id === productId);
  if (!product) return;

  document.getElementById('modal-product-title').textContent = '✏️ แก้ไขข้อมูลสินค้า';
  document.getElementById('prod-id').value = product.id;
  document.getElementById('prod-name').value = product.name;
  document.getElementById('prod-category').value = product.category;
  document.getElementById('prod-code').value = product.code;
  document.getElementById('prod-cost').value = product.cost_price;
  document.getElementById('prod-price').value = product.sale_price;
  document.getElementById('prod-stock').value = product.stock;
  document.getElementById('prod-min-stock').value = product.min_stock || 10;
  document.getElementById('prod-image').value = product.image || '';
  document.getElementById('prod-desc').value = product.description || '';

  updateProfitPreview();
  openModal('modal-product');
}

function generateAutoBarcode() {
  const randNum = Math.floor(1000 + Math.random() * 9000);
  document.getElementById('prod-code').value = `ORG-${randNum}`;
}

function updateProfitPreview() {
  const cost = parseFloat(document.getElementById('prod-cost').value || 0);
  const price = parseFloat(document.getElementById('prod-price').value || 0);
  const profit = price - cost;
  const margin = price > 0 ? ((profit / price) * 100).toFixed(1) : 0;

  const previewEl = document.getElementById('preview-profit-text');
  if (previewEl) {
    previewEl.textContent = `฿${formatMoney(profit)} (${margin}%)`;
    previewEl.style.color = profit >= 0 ? 'var(--primary)' : 'var(--danger)';
  }
}

async function handleSaveProduct(e) {
  e.preventDefault();

  const prodId = document.getElementById('prod-id').value;
  const payload = {
    name: document.getElementById('prod-name').value.trim(),
    category: document.getElementById('prod-category').value,
    code: document.getElementById('prod-code').value.trim(),
    cost_price: parseFloat(document.getElementById('prod-cost').value || 0),
    sale_price: parseFloat(document.getElementById('prod-price').value || 0),
    stock: parseInt(document.getElementById('prod-stock').value || 0),
    min_stock: parseInt(document.getElementById('prod-min-stock').value || 10),
    image: document.getElementById('prod-image').value.trim(),
    description: document.getElementById('prod-desc').value.trim()
  };

  try {
    const isEdit = Boolean(prodId);
    const url = isEdit ? `${API_BASE}/api/products/${prodId}` : `${API_BASE}/api/products`;
    const method = isEdit ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (result.success) {
      closeModal('modal-product');
      showToast(result.message || 'บันทึกข้อมูลสินค้าเรียบร้อย');
      loadProducts();
      loadInventoryData();
      loadDashboardData();
    } else {
      showToast(result.message || 'ไม่สามารถบันทึกได้', 'error');
    }
  } catch (err) {
    console.error('Save product error:', err);
    showToast('เกิดข้อผิดพลาดในการเชื่อมต่อ', 'error');
  }
}

async function deleteProduct(productId, name) {
  if (!confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบสินค้า "${name}"?`)) return;

  try {
    const res = await fetch(`${API_BASE}/api/products/${productId}`, {
      method: 'DELETE'
    });
    const result = await res.json();
    if (result.success) {
      showToast(result.message || 'ลบสินค้าสำเร็จ');
      loadProducts();
      loadInventoryData();
      loadDashboardData();
    } else {
      showToast(result.message || 'เกิดข้อผิดพลาด', 'error');
    }
  } catch (err) {
    console.error('Delete product error:', err);
  }
}

// ========================================================
// 7. STOCK ADJUSTMENT
// ========================================================

function openStockAdjustModal(productId) {
  const product = productsState.find(p => p.id === productId);
  if (!product) return;

  document.getElementById('adj-product-id').value = product.id;
  document.getElementById('adj-product-name').textContent = product.name;
  document.getElementById('adj-product-code').textContent = product.code;
  document.getElementById('adj-product-current').textContent = product.stock;
  document.getElementById('adj-qty').value = '';
  document.getElementById('adj-note').value = '';

  openModal('modal-stock-adjust');
}

async function handleSaveStockAdjust(e) {
  e.preventDefault();

  const productId = document.getElementById('adj-product-id').value;
  const adjType = document.getElementById('adj-type').value;
  const qtyNum = parseInt(document.getElementById('adj-qty').value || 0);
  const note = document.getElementById('adj-note').value.trim();

  if (qtyNum <= 0) {
    showToast('กรุณากรอกจำนวนที่ถูกต้อง', 'error');
    return;
  }

  const changeQty = (adjType === 'in' ? qtyNum : -qtyNum);
  const reason = (adjType === 'in' ? 'รับสินค้าเข้าคลัง' : 'ตัดจำหน่าย / สินค้าชำรุด');

  try {
    const res = await fetch(`${API_BASE}/api/stock/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: productId,
        change_qty: changeQty,
        reason,
        note
      })
    });
    const result = await res.json();

    if (result.success) {
      closeModal('modal-stock-adjust');
      showToast(result.message || 'ปรับปรุงสต็อกสำเร็จ');
      loadProducts();
      loadInventoryData();
      loadDashboardData();
    } else {
      showToast(result.message || 'เกิดข้อผิดพลาด', 'error');
    }
  } catch (err) {
    console.error('Stock adjust error:', err);
  }
}

// ========================================================
// 8. SALES HISTORY
// ========================================================

async function loadSalesHistory() {
  try {
    const res = await fetch(`${API_BASE}/api/orders`);
    const result = await res.json();
    if (result.success) {
      renderHistoryTable(result.data);
    }
  } catch (err) {
    console.error('Load history error:', err);
  }
}

function renderHistoryTable(orders) {
  const tbody = document.getElementById('history-table-tbody');
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 2rem;">ยังไม่มีประวัติการขาย</td></tr>`;
    return;
  }

  tbody.innerHTML = orders.map(ord => {
    let pmethodLabel = 'เงินสด';
    if (ord.payment_method === 'promptpay') pmethodLabel = '📱 PromptPay';
    else if (ord.payment_method === 'transfer') pmethodLabel = '💳 โอน/บัตร';

    const marginPct = ord.total_amount > 0 ? ((ord.total_profit / ord.total_amount) * 100).toFixed(1) : '0';

    return `
      <tr>
        <td><strong style="font-family: 'Outfit';">${escapeHtml(ord.order_no)}</strong></td>
        <td>${ord.created_at || '-'}</td>
        <td>${pmethodLabel}</td>
        <td style="font-family: 'Outfit'; font-weight: 700; color: var(--text-main);">฿${formatMoney(ord.total_amount)}</td>
        <td style="font-family: 'Outfit'; color: var(--text-muted);">฿${formatMoney(ord.total_cost)}</td>
        <td style="font-family: 'Outfit'; font-weight: 700; color: var(--primary);">+฿${formatMoney(ord.total_profit)}</td>
        <td><span class="status-badge in-stock">${marginPct}%</span></td>
        <td style="text-align: center;">
          <button class="btn-view-receipt" onclick="viewOrderReceipt('${ord.order_no}')">ดูใบเสร็จ</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function viewOrderReceipt(orderNo) {
  try {
    const res = await fetch(`${API_BASE}/api/orders/${orderNo}`);
    const result = await res.json();
    if (result.success) {
      showReceipt(result.data);
    }
  } catch (err) {
    console.error('Fetch order error:', err);
  }
}

// ========================================================
// UTILITIES (Modals, Toasts, Formatters)
// ========================================================

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

// Close modal when clicking on overlay
window.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active');
  }
});

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✅' : '⚠️'}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function formatMoney(amount) {
  return Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getSampleProductsFallback() {
  return [
    { id: 1, code: 'ORG-001', name: 'มะเขือเทศออร์แกนิค (Organic Tomatoes)', category: 'ผักอินทรีย์', cost_price: 35, sale_price: 65, stock: 50, min_stock: 15, image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=500&auto=format&fit=crop&q=80' },
    { id: 2, code: 'ORG-002', name: 'แครอทปลอดสารพิษ (Fresh Carrots)', category: 'ผักอินทรีย์', cost_price: 22, sale_price: 45, stock: 100, min_stock: 20, image: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=500&auto=format&fit=crop&q=80' },
    { id: 3, code: 'ORG-003', name: 'กะหล่ำปลีสด (Fresh Cabbage)', category: 'ผักอินทรีย์', cost_price: 18, sale_price: 35, stock: 80, min_stock: 15, image: 'https://images.unsplash.com/photo-1594282486552-05b4d80fbb9f?w=500&auto=format&fit=crop&q=80' },
    { id: 4, code: 'ORG-004', name: 'บรอกโคลีพรีเมียม (Premium Broccoli)', category: 'ผักอินทรีย์', cost_price: 45, sale_price: 85, stock: 40, min_stock: 10, image: 'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?w=500&auto=format&fit=crop&q=80' }
  ];
}
