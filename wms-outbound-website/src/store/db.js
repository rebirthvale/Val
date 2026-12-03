const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_DB_PATH = path.join(__dirname, '..', '..', 'data', 'wms-outbound-db.json');

/**
 * Hashes a plaintext password with a per-user salt using SHA-256 (NFR-06).
 */
function hashPassword(password, salt) {
  return crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
}

function createUserRecord(userId, username, fullName, role, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    userId,
    username,
    fullName,
    role,
    salt,
    passwordHash: hashPassword(password, salt),
  };
}

function hoursAgoIso(hours) {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function dateOffsetYmd(daysOffset) {
  const d = new Date(Date.now() + daysOffset * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

/**
 * Builds fresh seed data spanning all 4 SRS roles, warehouse items,
 * and outbound lifecycle states (Queued, Under Correction, Confirmed, Cancelled, Overdue E2).
 */
function createSeedData() {
  const users = [
    createUserRecord('USR-01', 'staff', 'Budi Santoso', 'Warehouse Staff', 'staff123'),
    createUserRecord('USR-02', 'supervisor', 'Sari Wijaya', 'Warehouse Supervisor', 'supervisor123'),
    createUserRecord('USR-03', 'admin', 'Andi Pratama', 'Administrator', 'admin123'),
    createUserRecord('USR-04', 'superadmin', 'Valentine Kachundu', 'Super Admin', 'superadmin123'),
  ];

  const items = [
    { itemId: 'ITM-001', sku: 'SKU-EL-101', name: 'Industrial Barcode Scanner', unit: 'pcs', onHand: 45, reserved: 10 },
    { itemId: 'ITM-002', sku: 'SKU-PK-204', name: 'Heavy-Duty Corrugated Box (L)', unit: 'box', onHand: 120, reserved: 25 },
    { itemId: 'ITM-003', sku: 'SKU-SF-309', name: 'Thermal Shipping Label Roll', unit: 'roll', onHand: 30, reserved: 5 },
    { itemId: 'ITM-004', sku: 'SKU-EQ-412', name: 'Hydraulic Pallet Jack', unit: 'unit', onHand: 6, reserved: 0 },
    { itemId: 'ITM-005', sku: 'SKU-EL-518', name: 'RFID Handheld Terminal', unit: 'pcs', onHand: 0, reserved: 0 },
  ];

  const reservations = [
    {
      reservationId: 'RES-1001',
      itemId: 'ITM-001',
      quantity: 10,
      referenceNo: 'DO-2026-0101',
      status: 'RESERVED',
      idempotencyKey: 'seed-res-1001',
      createdAt: hoursAgoIso(3),
    },
    {
      reservationId: 'RES-1002',
      itemId: 'ITM-002',
      quantity: 25,
      referenceNo: 'DO-2026-0098',
      status: 'RESERVED',
      idempotencyKey: 'seed-res-1002',
      createdAt: hoursAgoIso(30),
    },
    {
      reservationId: 'RES-1003',
      itemId: 'ITM-003',
      quantity: 5,
      referenceNo: 'DO-2026-0099',
      status: 'RESERVED',
      idempotencyKey: 'seed-res-1003',
      createdAt: hoursAgoIso(6),
    },
    {
      reservationId: 'RES-1000',
      itemId: 'ITM-004',
      quantity: 2,
      referenceNo: 'DO-2026-0095',
      status: 'COMMITTED',
      idempotencyKey: 'seed-res-1000',
      createdAt: hoursAgoIso(52),
    },
  ];

  const transactions = [
    {
      transactionId: 'OUT-1001',
      transactionNo: 'OB-2026-0001',
      itemId: 'ITM-001',
      itemName: 'Industrial Barcode Scanner',
      quantity: 10,
      destination: 'Jakarta Distribution Hub',
      referenceNo: 'DO-2026-0101',
      outboundDate: dateOffsetYmd(0),
      notes: 'Standard morning dispatch',
      reservationId: 'RES-1001',
      status: 'Queued',
      createdBy: 'USR-01',
      createdByName: 'Budi Santoso',
      createdAt: hoursAgoIso(3),
      updatedAt: hoursAgoIso(3),
      discrepancyReason: null,
      underCorrection: false,
      overdueReminderSent: false,
      escalatedToSuperAdmin: false,
      escalationReason: null,
      reversalRequest: null,
      correlationId: 'seed-corr-1001',
    },
    {
      transactionId: 'OUT-1002',
      transactionNo: 'OB-2026-0002',
      itemId: 'ITM-002',
      itemName: 'Heavy-Duty Corrugated Box (L)',
      quantity: 25,
      destination: 'Surabaya Fulfillment Center',
      referenceNo: 'DO-2026-0098',
      outboundDate: dateOffsetYmd(0),
      notes: 'Urgent packaging restock (>24h unconfirmed)',
      reservationId: 'RES-1002',
      status: 'Queued',
      createdBy: 'USR-01',
      createdByName: 'Budi Santoso',
      createdAt: hoursAgoIso(30),
      updatedAt: hoursAgoIso(30),
      discrepancyReason: null,
      underCorrection: false,
      overdueReminderSent: false,
      escalatedToSuperAdmin: false,
      escalationReason: null,
      reversalRequest: null,
      correlationId: 'seed-corr-1002',
    },
    {
      transactionId: 'OUT-1003',
      transactionNo: 'OB-2026-0003',
      itemId: 'ITM-003',
      itemName: 'Thermal Shipping Label Roll',
      quantity: 5,
      destination: 'Bandung Regional Depot',
      referenceNo: 'DO-2026-0099',
      outboundDate: dateOffsetYmd(1),
      notes: 'Picked roll batch mismatch flagged by staff',
      reservationId: 'RES-1003',
      status: 'Under Correction',
      createdBy: 'USR-01',
      createdByName: 'Budi Santoso',
      createdAt: hoursAgoIso(6),
      updatedAt: hoursAgoIso(4),
      discrepancyReason: 'Physical count showed 5 rolls picked instead of 8 on initial sheet (E1).',
      underCorrection: true,
      overdueReminderSent: false,
      escalatedToSuperAdmin: false,
      escalationReason: null,
      reversalRequest: null,
      correlationId: 'seed-corr-1003',
    },
    {
      transactionId: 'OUT-1000',
      transactionNo: 'OB-2026-0000',
      itemId: 'ITM-004',
      itemName: 'Hydraulic Pallet Jack',
      quantity: 2,
      destination: 'Semarang Cross-Dock',
      referenceNo: 'DO-2026-0095',
      outboundDate: dateOffsetYmd(-2),
      notes: 'Confirmed and released by supervisor',
      reservationId: 'RES-1000',
      status: 'Confirmed',
      createdBy: 'USR-01',
      createdByName: 'Budi Santoso',
      confirmedBy: 'USR-02',
      confirmedByName: 'Sari Wijaya',
      confirmedAt: hoursAgoIso(48),
      createdAt: hoursAgoIso(52),
      updatedAt: hoursAgoIso(48),
      discrepancyReason: null,
      underCorrection: false,
      overdueReminderSent: false,
      escalatedToSuperAdmin: false,
      escalationReason: null,
      reversalRequest: null,
      correlationId: 'seed-corr-1000',
    },
  ];

  const activityLogs = [
    {
      logId: 'LOG-1000',
      userId: 'USR-01',
      role: 'Warehouse Staff',
      action: 'OUTBOUND_CREATED',
      entityType: 'OutboundTransaction',
      entityId: 'OUT-1000',
      correlationId: 'seed-corr-1000',
      details: 'Created outbound OB-2026-0000 (2 x Hydraulic Pallet Jack)',
      createdAt: hoursAgoIso(52),
    },
    {
      logId: 'LOG-1001',
      userId: 'USR-02',
      role: 'Warehouse Supervisor',
      action: 'OUTBOUND_CONFIRMED',
      entityType: 'OutboundTransaction',
      entityId: 'OUT-1000',
      correlationId: 'seed-corr-1000',
      details: 'Confirmed outbound OB-2026-0000 and committed 2 units from ITM-004',
      createdAt: hoursAgoIso(48),
    },
    {
      logId: 'LOG-1002',
      userId: 'USR-01',
      role: 'Warehouse Staff',
      action: 'OUTBOUND_EDITED',
      entityType: 'OutboundTransaction',
      entityId: 'OUT-1003',
      correlationId: 'seed-corr-1003',
      details: 'Flagged OB-2026-0003 Under Correction (E1 discrepancy)',
      createdAt: hoursAgoIso(4),
    },
  ];

  return {
    meta: { nextTxSeq: 4, nextResSeq: 1004, nextLogSeq: 1003 },
    auth: { users },
    inventory: { items, reservations },
    outbound: { transactions },
    audit: { activityLogs },
  };
}

/**
 * Logical database-per-service store backed by a JSON file.
 */
class JsonSchemaStore {
  constructor(dbPath = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.state = null;
    this.loadOrSeed();
  }

  loadOrSeed() {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        this.state = JSON.parse(raw);
        return;
      } catch {
        // Fall through to re-seed if file is unreadable
      }
    }
    this.state = createSeedData();
    this.persist();
  }

  persist() {
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2), 'utf8');
  }

  reset() {
    this.state = createSeedData();
    this.persist();
    return this.state;
  }

  getAuthSchema() {
    return this.state.auth;
  }

  getInventorySchema() {
    return this.state.inventory;
  }

  getOutboundSchema() {
    return this.state.outbound;
  }

  getAuditSchema() {
    return this.state.audit;
  }

  nextSequence(key) {
    const val = this.state.meta[key];
    this.state.meta[key] = val + 1;
    this.persist();
    return val;
  }
}

module.exports = {
  JsonSchemaStore,
  hashPassword,
  createSeedData,
};
