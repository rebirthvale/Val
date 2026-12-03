const ROLE_CREDENTIALS = {
  staff: { username: 'staff', password: 'staff123' },
  supervisor: { username: 'supervisor', password: 'supervisor123' },
  admin: { username: 'admin', password: 'admin123' },
  superadmin: { username: 'superadmin', password: 'superadmin123' },
};

const ROLE_TO_KEY = {
  'Warehouse Staff': 'staff',
  'Warehouse Supervisor': 'supervisor',
  Administrator: 'admin',
  'Super Admin': 'superadmin',
};

const I18N = {
  en: {
    appTitle: 'Warehouse Management System',
    moduleSubtitle: 'Outbound Management Module (SRS + SOA)',
    username: 'Username',
    password: 'Password',
    signIn: 'Sign In',
    quickRoleLogin: 'Quick Sign-In (SRS Roles)',
    outboundTitle: 'Outbound Management',
    switchRole: 'Switch Role:',
    resetData: 'Reset Data',
    logout: 'Logout',
    tabView: 'View Outbound',
    tabCreate: 'Create Outbound Transaction',
    tabConfirm: 'Confirm Outbound Transaction',
    tabLogs: 'Activity & SOA Trace',
    stockSnapshot: 'Live Inventory Stock Snapshot (InventoryService)',
    stockNote: 'Available = On-Hand − Reserved (NFR-04: cannot drop below 0)',
    viewHeading: 'View Outbound Transactions (UC-20)',
    viewDesc: 'Filter, inspect details, edit queued records, or jump to confirmation.',
    simViewError: 'Simulate load error',
    refresh: 'Refresh',
    searchLabel: 'Search',
    statusLabel: 'Status',
    dateFrom: 'Date From',
    dateTo: 'Date To',
    applyFilters: 'Apply Filters',
    clear: 'Clear',
    createHeading: 'Create Outbound Transaction (UC-18)',
    createDesc: 'Validates mandatory attributes, reserves stock atomically, and queues the transaction.',
    simSagaFail: 'Simulate Saga Step-3 Failure (500 Compensation)',
    itemLabel: 'Item',
    quantityLabel: 'Quantity',
    destinationLabel: 'Destination',
    referenceLabel: 'Reference No. (Delivery Order)',
    outboundDateLabel: 'Outbound Date',
    notesLabel: 'Notes (Optional)',
    submitCreate: 'Create Outbound Transaction',
    resetForm: 'Reset Form',
    confirmHeading: 'Confirm Outbound Transaction (UC-21)',
    confirmDesc: 'Review queued transactions, handle E1/E2 exceptions, and commit stock deductions.',
    simQueueError: 'Simulate queue load error',
    refreshQueue: 'Refresh Queue',
    queuedListHeading: 'Queued & Under Correction Outbound Queue',
    confirmedReversalHeading: 'Confirmed Transactions (E1 Post-Confirmation Reversal)',
    logsHeading: 'Activity Log & Live SOA Trace',
    logsDesc: 'Inspect X-Correlation-Id saga calls and ActivityLogService records (Endpoint #13: Administrator & Super Admin).',
    refreshLogs: 'Refresh Logs',
    recentTrace: 'Recent SOA Service Calls (Client Session)',
    auditLogHeading: 'ActivityLogService Records (GET /api/v1/activity-logs)',
    editModalTitle: 'Edit Outbound Transaction (UC-19)',
  },
  id: {
    appTitle: 'Sistem Manajemen Gudang (WMS)',
    moduleSubtitle: 'Modul Manajemen Barang Keluar / Outbound (SRS + SOA)',
    username: 'Nama Pengguna',
    password: 'Kata Sandi',
    signIn: 'Masuk',
    quickRoleLogin: 'Masuk Cepat (Peran SRS)',
    outboundTitle: 'Manajemen Outbound',
    switchRole: 'Ganti Peran:',
    resetData: 'Reset Data',
    logout: 'Keluar',
    tabView: 'Lihat Outbound',
    tabCreate: 'Buat Transaksi Outbound',
    tabConfirm: 'Konfirmasi Transaksi Outbound',
    tabLogs: 'Log Aktivitas & Jejak SOA',
    stockSnapshot: 'Ringkasan Stok Inventaris Langsung (InventoryService)',
    stockNote: 'Tersedia = Stok Fisik − Direservasi (NFR-04: tidak boleh kurang dari 0)',
    viewHeading: 'Lihat Transaksi Outbound (UC-20)',
    viewDesc: 'Filter, periksa detail, ubah transaksi antrean, atau lanjutkan ke konfirmasi.',
    simViewError: 'Simulasi gagal memuat data',
    refresh: 'Muat Ulang',
    searchLabel: 'Cari',
    statusLabel: 'Status',
    dateFrom: 'Dari Tanggal',
    dateTo: 'Sampai Tanggal',
    applyFilters: 'Terapkan Filter',
    clear: 'Bersihkan',
    createHeading: 'Buat Transaksi Outbound (UC-18)',
    createDesc: 'Validasi atribut wajib, reservasi stok secara atomik, dan masukkan transaksi ke antrean.',
    simSagaFail: 'Simulasi Kegagalan Saga Langkah-3 (Kompensasi 500)',
    itemLabel: 'Barang',
    quantityLabel: 'Jumlah',
    destinationLabel: 'Tujuan',
    referenceLabel: 'No. Referensi (Delivery Order)',
    outboundDateLabel: 'Tanggal Keluar',
    notesLabel: 'Catatan (Opsional)',
    submitCreate: 'Buat Transaksi Outbound',
    resetForm: 'Reset Formulir',
    confirmHeading: 'Konfirmasi Transaksi Outbound (UC-21)',
    confirmDesc: 'Tinjau antrean transaksi, tangani pengecualian E1/E2, dan potong stok gudang.',
    simQueueError: 'Simulasi gagal memuat antrean',
    refreshQueue: 'Muat Ulang Antrean',
    queuedListHeading: 'Antrean Outbound (Queued & Under Correction)',
    confirmedReversalHeading: 'Transaksi Terkonfirmasi (Pembalikan Pasca-Konfirmasi E1)',
    logsHeading: 'Log Aktivitas & Jejak Layanan SOA',
    logsDesc: 'Periksa jejak X-Correlation-Id dan catatan ActivityLogService (Endpoint #13: Administrator & Super Admin).',
    refreshLogs: 'Muat Ulang Log',
    recentTrace: 'Panggilan Layanan SOA Terbaru (Sesi Klien)',
    auditLogHeading: 'Catatan ActivityLogService (GET /api/v1/activity-logs)',
    editModalTitle: 'Ubah Transaksi Outbound (UC-19)',
  },
};

const state = {
  token: null,
  user: null,
  lang: 'en',
  activeTab: 'view',
  items: [],
  transactions: [],
  traces: [],
};

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getPermissions(role) {
  return {
    canCreate: role === 'Warehouse Staff' || role === 'Super Admin',
    canEdit: role === 'Warehouse Staff' || role === 'Warehouse Supervisor' || role === 'Super Admin',
    canView: true,
    canConfirm: role === 'Warehouse Supervisor' || role === 'Super Admin',
    canRequestReversal: role === 'Warehouse Supervisor' || role === 'Super Admin',
    canApproveReversal: role === 'Super Admin',
    canViewActivityLogs: role === 'Administrator' || role === 'Super Admin',
  };
}

function makeIdempotencyKey() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function apiFetch(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  const correlationId = res.headers.get('X-Correlation-Id') || data.correlationId || '';

  if (data.soaTrace || correlationId) {
    state.traces.unshift({
      time: new Date().toLocaleTimeString(),
      method: (options.method || 'GET').toUpperCase(),
      url,
      status: res.status,
      correlationId,
      steps: data.soaTrace || [],
    });
    if (state.traces.length > 25) state.traces.pop();
    renderTraces();
  }

  return { status: res.status, ok: res.ok, data, correlationId };
}

function showPopup(title, message, meta = '') {
  document.getElementById('popup-title').textContent = title;
  document.getElementById('popup-message').textContent = message;
  document.getElementById('popup-meta').textContent = meta;
  document.getElementById('popup-modal').classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

function applyLanguage() {
  const dict = I18N[state.lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.getElementById('lang-toggle').textContent = state.lang === 'en' ? 'EN / ID' : 'ID / EN';
}

function applyRolePermissions() {
  if (!state.user) return;
  const perms = getPermissions(state.user.role);
  document.getElementById('user-display').textContent = `${state.user.fullName} (@${state.user.username})`;
  document.getElementById('role-badge').textContent = state.user.role;
  document.getElementById('role-switcher').value = ROLE_TO_KEY[state.user.role] || 'staff';

  document.getElementById('nav-create').disabled = !perms.canCreate;
  document.getElementById('nav-confirm').disabled = !perms.canConfirm;

  if (state.activeTab === 'create' && !perms.canCreate) switchTab('view');
  if (state.activeTab === 'confirm' && !perms.canConfirm) switchTab('view');
}

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  ['view', 'create', 'confirm', 'logs'].forEach((t) => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tabName);
  });

  if (tabName === 'view') loadOutbounds();
  if (tabName === 'create') updateCreateStockHint();
  if (tabName === 'confirm') loadConfirmQueue();
  if (tabName === 'logs') loadActivityLogs();
}

async function performLogin(username, password) {
  const errBox = document.getElementById('login-error');
  errBox.classList.add('hidden');
  const res = await apiFetch('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    errBox.textContent = res.data.error || 'Login failed.';
    errBox.classList.remove('hidden');
    return false;
  }

  state.token = res.data.token;
  state.user = res.data.user;
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');

  applyRolePermissions();
  await loadItems();
  await loadOutbounds();
  return true;
}

async function loadItems() {
  const res = await apiFetch('/api/v1/inventory/items');
  if (!res.ok) return;
  state.items = res.data.items || [];

  const cardsEl = document.getElementById('stock-cards');
  cardsEl.innerHTML = state.items
    .map(
      (it) => `
      <div class="stock-card ${it.available === 0 ? 'empty' : ''}">
        <div class="stock-card-title">${esc(it.name)}</div>
        <div class="stock-card-sku">${esc(it.itemId)} · ${esc(it.sku)}</div>
        <div class="stock-metrics">
          <span>On-Hand: <strong>${it.onHand}</strong></span>
          <span>Reserved: <strong>${it.reserved}</strong></span>
          <span>Avail: <strong>${it.available}</strong> ${esc(it.unit)}</span>
        </div>
      </div>`
    )
    .join('');

  const createSel = document.getElementById('create-item');
  const prevCreate = createSel.value;
  createSel.innerHTML =
    `<option value="">-- Select Item --</option>` +
    state.items
      .map(
        (it) =>
          `<option value="${esc(it.itemId)}">${esc(it.itemId)} — ${esc(it.name)} (Avail: ${it.available} ${esc(it.unit)})</option>`
      )
      .join('');
  if (prevCreate) createSel.value = prevCreate;

  const editSel = document.getElementById('edit-item');
  editSel.innerHTML = state.items
    .map(
      (it) =>
        `<option value="${esc(it.itemId)}">${esc(it.itemId)} — ${esc(it.name)} (Avail: ${it.available} ${esc(it.unit)})</option>`
    )
    .join('');

  updateCreateStockHint();
}

function updateCreateStockHint() {
  const itemId = document.getElementById('create-item').value;
  const hint = document.getElementById('create-stock-hint');
  const item = state.items.find((i) => i.itemId === itemId);
  if (!item) {
    hint.textContent = 'Select a warehouse item to inspect live stock availability.';
    return;
  }
  hint.textContent = `On-Hand: ${item.onHand} | Reserved: ${item.reserved} | Available: ${item.available} ${item.unit}`;
}

function statusBadgeHtml(tx) {
  const cls = `status-${tx.status.toLowerCase().replace(/\s+/g, '-')}`;
  let html = `<span class="badge ${cls}">${esc(tx.status)}</span>`;
  if (tx.isOverdue) {
    html += `<span class="badge status-overdue">E2 Overdue (${tx.ageHours}h)</span>`;
  }
  return html;
}

async function loadOutbounds() {
  const errBanner = document.getElementById('view-error-banner');
  const emptyBanner = document.getElementById('view-empty-banner');
  const tbody = document.getElementById('outbound-tbody');
  errBanner.classList.add('hidden');
  emptyBanner.classList.add('hidden');

  if (document.getElementById('simulate-view-error').checked) {
    tbody.innerHTML = '';
    errBanner.textContent = 'Unable to Load Outbound Transaction';
    errBanner.classList.remove('hidden');
    return;
  }

  const params = new URLSearchParams();
  const search = document.getElementById('filter-search').value.trim();
  const status = document.getElementById('filter-status').value;
  const dateFrom = document.getElementById('filter-date-from').value;
  const dateTo = document.getElementById('filter-date-to').value;
  if (search) params.set('search', search);
  if (status && status !== 'All') params.set('status', status);
  if (dateFrom) params.set('dateFrom', dateFrom);
  if (dateTo) params.set('dateTo', dateTo);

  const res = await apiFetch(`/api/v1/outbounds?${params.toString()}`);
  if (!res.ok) {
    tbody.innerHTML = '';
    errBanner.textContent = res.data.error || 'Unable to Load Outbound Transaction';
    errBanner.classList.remove('hidden');
    return;
  }

  state.transactions = res.data.transactions || [];
  if (state.transactions.length === 0) {
    tbody.innerHTML = '';
    emptyBanner.classList.remove('hidden');
    return;
  }

  const perms = getPermissions(state.user.role);
  tbody.innerHTML = state.transactions
    .map((tx) => {
      const editable = perms.canEdit && (tx.status === 'Queued' || tx.status === 'Under Correction');
      const confirmable = perms.canConfirm && tx.status === 'Queued';
      return `
      <tr>
        <td><strong>${esc(tx.transactionNo)}</strong><br><small class="muted-note">${esc(tx.transactionId)}</small></td>
        <td>${esc(tx.itemName)}<br><small class="muted-note">${esc(tx.itemId)}</small></td>
        <td><strong>${tx.quantity}</strong></td>
        <td>${esc(tx.destination)}</td>
        <td>${esc(tx.referenceNo)}</td>
        <td>${esc(tx.outboundDate)}</td>
        <td>${statusBadgeHtml(tx)}</td>
        <td>
          <div class="action-cell">
            <button type="button" class="btn btn-sm btn-ghost" data-action="detail" data-id="${esc(tx.transactionId)}">View</button>
            ${editable ? `<button type="button" class="btn btn-sm btn-outline" data-action="edit" data-id="${esc(tx.transactionId)}">Edit</button>` : ''}
            ${confirmable ? `<button type="button" class="btn btn-sm btn-secondary" data-action="confirm" data-id="${esc(tx.transactionId)}">Confirm</button>` : ''}
          </div>
        </td>
      </tr>`;
    })
    .join('');
}

async function openDetailModal(txId) {
  const res = await apiFetch(`/api/v1/outbounds/${encodeURIComponent(txId)}`);
  if (!res.ok) {
    showPopup('Error', res.data.error || 'Unable to Load Outbound Transaction');
    return;
  }
  const tx = res.data;
  const perms = getPermissions(state.user.role);

  document.getElementById('detail-modal-title').textContent = `${tx.transactionNo} (${tx.status})`;
  document.getElementById('detail-modal-body').innerHTML = `
    <dl class="detail-dl">
      <dt>Transaction ID</dt><dd>${esc(tx.transactionId)}</dd>
      <dt>Transaction No.</dt><dd>${esc(tx.transactionNo)}</dd>
      <dt>Item</dt><dd>${esc(tx.itemName)} (${esc(tx.itemId)})</dd>
      <dt>Quantity</dt><dd>${tx.quantity}</dd>
      <dt>Destination</dt><dd>${esc(tx.destination)}</dd>
      <dt>Reference No.</dt><dd>${esc(tx.referenceNo)}</dd>
      <dt>Outbound Date</dt><dd>${esc(tx.outboundDate)}</dd>
      <dt>Status</dt><dd>${statusBadgeHtml(tx)}</dd>
      <dt>Reservation ID</dt><dd>${esc(tx.reservationId)}</dd>
      <dt>Created By</dt><dd>${esc(tx.createdByName)} (${esc(tx.createdAt)})</dd>
      <dt>Notes</dt><dd>${esc(tx.notes || '—')}</dd>
      <dt>Correlation ID</dt><dd><code>${esc(tx.correlationId || '—')}</code></dd>
      ${tx.discrepancyReason ? `<dt>E1 Discrepancy</dt><dd>${esc(tx.discrepancyReason)}</dd>` : ''}
      ${tx.escalatedToSuperAdmin ? `<dt>E2 Escalation</dt><dd>Escalated to Super Admin (${esc(tx.escalationReason || '')})</dd>` : ''}
      ${tx.reversalRequest ? `<dt>E1 Reversal</dt><dd>${esc(tx.reversalRequest.status)} — ${esc(tx.reversalRequest.reason)} (by ${esc(tx.reversalRequest.requestedBy)})</dd>` : ''}
    </dl>
  `;

  const footer = document.getElementById('detail-modal-footer');
  footer.innerHTML = '';

  if (perms.canEdit && (tx.status === 'Queued' || tx.status === 'Under Correction')) {
    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-outline';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => {
      closeModal('detail-modal');
      openEditModal(tx.transactionId);
    };
    footer.appendChild(editBtn);
  }

  if (perms.canConfirm && tx.status === 'Queued') {
    const confBtn = document.createElement('button');
    confBtn.className = 'btn btn-secondary';
    confBtn.textContent = 'Confirm';
    confBtn.onclick = async () => {
      closeModal('detail-modal');
      await confirmTransaction(tx.transactionId);
    };
    footer.appendChild(confBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.className = 'btn btn-primary';
  closeBtn.textContent = 'Close';
  closeBtn.onclick = () => closeModal('detail-modal');
  footer.appendChild(closeBtn);

  document.getElementById('detail-modal').classList.remove('hidden');
}

function openEditModal(txId) {
  const tx = state.transactions.find((t) => t.transactionId === txId);
  if (!tx) return;

  document.getElementById('edit-tx-id').value = tx.transactionId;
  document.getElementById('edit-item').value = tx.itemId;
  document.getElementById('edit-quantity').value = tx.quantity;
  document.getElementById('edit-destination').value = tx.destination;
  document.getElementById('edit-reference').value = tx.referenceNo;
  document.getElementById('edit-date').value = tx.outboundDate;
  document.getElementById('edit-notes').value = tx.notes || '';
  document.getElementById('edit-discrepancy-reason').value = tx.discrepancyReason || '';

  const flagBox = document.getElementById('edit-flag-e1');
  const resolveRow = document.getElementById('edit-resolve-e1-row');
  const resolveBox = document.getElementById('edit-resolve-e1');

  flagBox.checked = false;
  resolveBox.checked = tx.status === 'Under Correction';
  resolveRow.classList.toggle('hidden', tx.status !== 'Under Correction');

  document.getElementById('edit-modal').classList.remove('hidden');
}

async function handleCreateSubmit(e) {
  e.preventDefault();
  const payload = {
    itemId: document.getElementById('create-item').value,
    quantity: document.getElementById('create-quantity').value,
    destination: document.getElementById('create-destination').value,
    referenceNo: document.getElementById('create-reference').value,
    outboundDate: document.getElementById('create-date').value,
    notes: document.getElementById('create-notes').value,
  };

  const extraHeaders = { 'Idempotency-Key': makeIdempotencyKey() };
  if (document.getElementById('simulate-saga-fail').checked) {
    extraHeaders['x-simulate-failure'] = 'createTransaction';
  }

  const res = await apiFetch('/api/v1/outbounds', {
    method: 'POST',
    headers: extraHeaders,
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const msg = res.data.message || res.data.error || 'Failed to create outbound transaction.';
    showPopup(
      res.status === 400 ? 'Validation Warning' : res.status === 409 ? 'Stock Conflict' : 'Saga Error (Compensated)',
      msg,
      `HTTP ${res.status} · X-Correlation-Id: ${res.correlationId}`
    );
    await loadItems();
    return;
  }

  const tx = res.data.transaction;
  const preview = document.getElementById('created-preview');
  preview.innerHTML = `
    <strong>${esc(res.data.message)}</strong> — <code>${esc(tx.transactionNo)}</code> (${esc(tx.status)})<br>
    Item: ${esc(tx.itemName)} × ${tx.quantity} → ${esc(tx.destination)} | Ref: ${esc(tx.referenceNo)}<br>
    <small>Reservation: ${esc(tx.reservationId)} · X-Correlation-Id: ${esc(res.correlationId)}</small>
  `;
  preview.classList.remove('hidden');

  showPopup('Outbound Queued', 'Transaction queued successfully', `Tx: ${tx.transactionNo} · HTTP 201`);
  document.getElementById('create-form').reset();
  document.getElementById('create-date').value = new Date().toISOString().slice(0, 10);
  await loadItems();
  await loadOutbounds();
}

async function handleEditSubmit(e) {
  e.preventDefault();
  const txId = document.getElementById('edit-tx-id').value;
  const payload = {
    itemId: document.getElementById('edit-item').value,
    quantity: document.getElementById('edit-quantity').value,
    destination: document.getElementById('edit-destination').value,
    referenceNo: document.getElementById('edit-reference').value,
    outboundDate: document.getElementById('edit-date').value,
    notes: document.getElementById('edit-notes').value,
    flagUnderCorrection: document.getElementById('edit-flag-e1').checked,
    resolveCorrection: document.getElementById('edit-resolve-e1').checked,
    discrepancyReason: document.getElementById('edit-discrepancy-reason').value,
  };

  const res = await apiFetch(`/api/v1/outbounds/${encodeURIComponent(txId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    showPopup(
      'Edit Validation',
      res.data.message || res.data.error || 'All fields marked with * must be filled.',
      `HTTP ${res.status} · X-Correlation-Id: ${res.correlationId}`
    );
    return;
  }

  closeModal('edit-modal');
  showPopup(
    'Success',
    'Outbound Transaction Updated Successfully',
    `Tx: ${res.data.transaction.transactionNo} · Status: ${res.data.transaction.status}`
  );
  await loadItems();
  await loadOutbounds();
}

async function handleCancelTransaction() {
  const txId = document.getElementById('edit-tx-id').value;
  const res = await apiFetch(`/api/v1/outbounds/${encodeURIComponent(txId)}`, {
    method: 'DELETE',
    headers: { 'Idempotency-Key': makeIdempotencyKey() },
    body: JSON.stringify({ reason: 'Cancelled via Edit Outbound (UC-19)' }),
  });

  if (!res.ok) {
    showPopup('Error', res.data.error || 'Failed to cancel transaction.');
    return;
  }

  closeModal('edit-modal');
  showPopup('Cancelled', 'Outbound transaction cancelled and stock reservation released.');
  await loadItems();
  await loadOutbounds();
}

async function confirmTransaction(txId) {
  const res = await apiFetch(`/api/v1/outbounds/${encodeURIComponent(txId)}/confirm`, {
    method: 'POST',
    headers: { 'Idempotency-Key': makeIdempotencyKey() },
  });

  if (!res.ok) {
    showPopup(
      'Confirmation Blocked',
      res.data.error || 'Unable to confirm transaction.',
      `HTTP ${res.status} · X-Correlation-Id: ${res.correlationId}`
    );
    return;
  }

  showPopup(
    'Confirmed',
    'Transaction confirmed successfully.',
    `Remaining stock: ${res.data.remainingStock} · X-Correlation-Id: ${res.correlationId}`
  );
  await loadItems();
  await loadOutbounds();
  if (state.activeTab === 'confirm') await loadConfirmQueue();
}

async function loadConfirmQueue() {
  const errBanner = document.getElementById('confirm-error-banner');
  const queueList = document.getElementById('confirm-queue-list');
  const confirmedList = document.getElementById('confirmed-reversal-list');
  errBanner.classList.add('hidden');

  if (document.getElementById('simulate-queue-error').checked) {
    queueList.innerHTML = '';
    confirmedList.innerHTML = '';
    errBanner.textContent = 'Failed to load outbound queue.';
    errBanner.classList.remove('hidden');
    return;
  }

  const res = await apiFetch('/api/v1/outbounds');
  if (!res.ok) {
    errBanner.textContent = 'Failed to load outbound queue.';
    errBanner.classList.remove('hidden');
    return;
  }

  const all = res.data.transactions || [];
  const queued = all.filter((t) => t.status === 'Queued' || t.status === 'Under Correction');
  const confirmed = all.filter((t) => t.status === 'Confirmed');
  const perms = getPermissions(state.user.role);

  queueList.innerHTML =
    queued.length === 0
      ? '<div class="empty-state">No queued transactions awaiting confirmation.</div>'
      : queued
          .map(
            (tx) => `
        <div class="queue-card">
          <div class="queue-card-top">
            <strong>${esc(tx.transactionNo)}</strong>
            <div>${statusBadgeHtml(tx)}</div>
          </div>
          <div class="queue-card-meta">
            ${esc(tx.itemName)} × <strong>${tx.quantity}</strong> → ${esc(tx.destination)}<br>
            Ref: ${esc(tx.referenceNo)} · Outbound Date: ${esc(tx.outboundDate)}
          </div>
          ${tx.discrepancyReason ? `<div class="inline-alert error">E1: ${esc(tx.discrepancyReason)}</div>` : ''}
          ${tx.escalatedToSuperAdmin ? `<div class="inline-alert info">E2 Escalated to Super Admin</div>` : ''}
          <div class="queue-card-actions">
            <button type="button" class="btn btn-sm btn-secondary" ${tx.status === 'Under Correction' ? 'disabled title="Blocked until E1 discrepancy is resolved"' : ''} data-confirm-id="${esc(tx.transactionId)}">Confirm</button>
            ${tx.isOverdue && !tx.overdueReminderSent ? `<button type="button" class="btn btn-sm btn-warning" data-remind-id="${esc(tx.transactionId)}">Send E2 Reminder</button>` : ''}
            ${tx.isOverdue && !tx.escalatedToSuperAdmin ? `<button type="button" class="btn btn-sm btn-danger" data-escalate-id="${esc(tx.transactionId)}">Escalate to Super Admin</button>` : ''}
            ${tx.escalatedToSuperAdmin && state.user.role === 'Super Admin' ? `<button type="button" class="btn btn-sm btn-outline" data-cancel-id="${esc(tx.transactionId)}">Cancel Escalated</button>` : ''}
          </div>
        </div>`
          )
          .join('');

  confirmedList.innerHTML =
    confirmed.length === 0
      ? '<div class="empty-state">No confirmed transactions.</div>'
      : confirmed
          .map((tx) => {
            const pendingRev = tx.reversalRequest && tx.reversalRequest.status === 'Pending Super Admin Approval';
            return `
            <div class="queue-card">
              <div class="queue-card-top">
                <strong>${esc(tx.transactionNo)}</strong>
                <div>${statusBadgeHtml(tx)}</div>
              </div>
              <div class="queue-card-meta">
                ${esc(tx.itemName)} × <strong>${tx.quantity}</strong> · Confirmed by ${esc(tx.confirmedByName || 'Supervisor')}
              </div>
              ${pendingRev ? `<div class="inline-alert info">E1 Reversal Pending: ${esc(tx.reversalRequest.reason)}</div>` : ''}
              <div class="queue-card-actions">
                ${!pendingRev && perms.canRequestReversal ? `<button type="button" class="btn btn-sm btn-warning" data-reversal-req="${esc(tx.transactionId)}">Request Reversal (E1)</button>` : ''}
                ${pendingRev && perms.canApproveReversal ? `<button type="button" class="btn btn-sm btn-danger" data-reversal-app="${esc(tx.transactionId)}">Approve Reversal (Super Admin)</button>` : ''}
              </div>
            </div>`;
          })
          .join('');
}

function renderTraces() {
  const el = document.getElementById('soa-trace-list');
  if (!el) return;
  el.innerHTML = state.traces
    .map(
      (t) => `
      <div class="trace-item">
        <div><strong>${esc(t.method)} ${esc(t.url)}</strong> → HTTP <strong>${t.status}</strong> <span class="muted-note">(${esc(t.time)})</span></div>
        <div class="muted-note">X-Correlation-Id: <code>${esc(t.correlationId)}</code></div>
        ${t.steps.length ? `<div class="muted-note">Saga: ${t.steps.map((s) => `${esc(s.service)} (${s.status})`).join(' → ')}</div>` : ''}
      </div>`
    )
    .join('');
}

async function loadActivityLogs() {
  renderTraces();
  const notice = document.getElementById('activity-log-notice');
  const list = document.getElementById('activity-log-list');
  notice.classList.add('hidden');

  const res = await apiFetch('/api/v1/activity-logs');
  if (res.status === 403) {
    list.innerHTML = '';
    notice.textContent = 'Endpoint #13 (GET /api/v1/activity-logs) is restricted to Administrator and Super Admin roles (SOA Section 6.1).';
    notice.classList.remove('hidden');
    return;
  }

  const logs = res.data.logs || [];
  list.innerHTML = logs
    .map(
      (l) => `
      <div class="trace-item">
        <div><strong>${esc(l.action)}</strong> · ${esc(l.entityId)} <span class="muted-note">(${esc(l.role)})</span></div>
        <div>${esc(l.details)}</div>
        <div class="muted-note"><code>${esc(l.correlationId || '')}</code> · ${esc(l.createdAt)}</div>
      </div>`
    )
    .join('');
}

function initEventHandlers() {
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = document.getElementById('login-username').value;
    const p = document.getElementById('login-password').value;
    await performLogin(u, p);
  });

  document.querySelectorAll('.role-card').forEach((btn) => {
    btn.addEventListener('click', () => performLogin(btn.dataset.username, btn.dataset.password));
  });

  document.getElementById('role-switcher').addEventListener('change', async (e) => {
    const creds = ROLE_CREDENTIALS[e.target.value];
    if (creds) {
      await performLogin(creds.username, creds.password);
      if (state.activeTab === 'confirm') await loadConfirmQueue();
      if (state.activeTab === 'logs') await loadActivityLogs();
    }
  });

  document.getElementById('lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'id' : 'en';
    applyLanguage();
  });

  document.getElementById('logout-btn').addEventListener('click', () => {
    state.token = null;
    state.user = null;
    state.traces = [];
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('login-form').reset();
  });

  document.getElementById('reset-demo-btn').addEventListener('click', async () => {
    await apiFetch('/api/v1/demo/reset', { method: 'POST' });
    await loadItems();
    await loadOutbounds();
    if (state.activeTab === 'confirm') await loadConfirmQueue();
    if (state.activeTab === 'logs') await loadActivityLogs();
    showPopup('Demo Reset', 'Warehouse inventory and outbound transactions reset to seed state.');
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!btn.disabled) switchTab(btn.dataset.tab);
    });
  });

  document.getElementById('create-item').addEventListener('change', updateCreateStockHint);
  document.getElementById('create-form').addEventListener('submit', handleCreateSubmit);
  document.getElementById('reset-create-btn').addEventListener('click', () => {
    document.getElementById('create-form').reset();
    document.getElementById('create-date').value = new Date().toISOString().slice(0, 10);
    document.getElementById('created-preview').classList.add('hidden');
    updateCreateStockHint();
  });

  document.getElementById('filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadOutbounds();
  });
  document.getElementById('clear-filters-btn').addEventListener('click', () => {
    document.getElementById('filter-form').reset();
    loadOutbounds();
  });
  document.getElementById('refresh-view-btn').addEventListener('click', loadOutbounds);
  document.getElementById('simulate-view-error').addEventListener('change', loadOutbounds);

  document.getElementById('outbound-tbody').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'detail') openDetailModal(id);
    if (action === 'edit') openEditModal(id);
    if (action === 'confirm') confirmTransaction(id);
  });

  document.getElementById('edit-form').addEventListener('submit', handleEditSubmit);
  document.getElementById('edit-cancel-tx-btn').addEventListener('click', handleCancelTransaction);

  document.getElementById('refresh-confirm-btn').addEventListener('click', loadConfirmQueue);
  document.getElementById('simulate-queue-error').addEventListener('change', loadConfirmQueue);

  document.getElementById('tab-confirm').addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.confirmId) await confirmTransaction(btn.dataset.confirmId);
    if (btn.dataset.remindId) {
      await apiFetch(`/api/v1/outbounds/${encodeURIComponent(btn.dataset.remindId)}/escalate`, {
        method: 'POST',
        body: JSON.stringify({ level: 'remind' }),
      });
      showPopup('E2 Reminder Sent', 'Reminder notification logged for Warehouse Supervisor.');
      await loadConfirmQueue();
    }
    if (btn.dataset.escalateId) {
      await apiFetch(`/api/v1/outbounds/${encodeURIComponent(btn.dataset.escalateId)}/escalate`, {
        method: 'POST',
        body: JSON.stringify({ level: 'escalate', reason: 'Unconfirmed past 24h queue SLA (E2)' }),
      });
      showPopup('E2 Escalated', 'Transaction escalated to Super Admin.');
      await loadConfirmQueue();
    }
    if (btn.dataset.cancelId) {
      await apiFetch(`/api/v1/outbounds/${encodeURIComponent(btn.dataset.cancelId)}`, {
        method: 'DELETE',
        headers: { 'Idempotency-Key': makeIdempotencyKey() },
        body: JSON.stringify({ reason: 'Cancelled by Super Admin after E2 escalation' }),
      });
      showPopup('Cancelled', 'Escalated transaction cancelled and stock reservation released.');
      await loadItems();
      await loadConfirmQueue();
    }
    if (btn.dataset.reversalReq) {
      await apiFetch(`/api/v1/outbounds/${encodeURIComponent(btn.dataset.reversalReq)}/reversal-request`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Physical dispatch discrepancy detected after confirmation (E1)' }),
      });
      showPopup('E1 Reversal Requested', 'Reversal request submitted for Super Admin approval.');
      await loadConfirmQueue();
    }
    if (btn.dataset.reversalApp) {
      await apiFetch(`/api/v1/outbounds/${encodeURIComponent(btn.dataset.reversalApp)}/reversal-approve`, {
        method: 'POST',
      });
      showPopup('E1 Reversal Approved', 'Stock restored and adjustment logged.');
      await loadItems();
      await loadConfirmQueue();
    }
  });

  document.getElementById('refresh-logs-btn').addEventListener('click', loadActivityLogs);

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.getElementById('create-date').value = new Date().toISOString().slice(0, 10);
  applyLanguage();
}

initEventHandlers();
