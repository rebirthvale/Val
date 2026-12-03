const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createAppServer } = require('../server');

describe('WMS Outbound Management (SRS + SOA)', () => {
  let server;
  let store;
  let baseUrl;
  let tmpDbPath;

  async function reqJson(route, options = {}) {
    const res = await fetch(`${baseUrl}${route}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, headers: res.headers, data };
  }

  async function loginAs(username, password) {
    const res = await reqJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    assert.equal(res.status, 200);
    return res.data.token;
  }

  before(async () => {
    tmpDbPath = path.join(os.tmpdir(), `wms-outbound-test-${Date.now()}.json`);
    const app = createAppServer({ dbPath: tmpDbPath });
    server = app.server;
    store = app.store;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  beforeEach(() => {
    store.reset();
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(tmpDbPath)) fs.unlinkSync(tmpDbPath);
  });

  it('Endpoint #1 AuthService enforces login validation and JWT on protected routes', async () => {
    const missing = await reqJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'staff' }),
    });
    assert.equal(missing.status, 400);

    const badPass = await reqJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'staff', password: 'wrong' }),
    });
    assert.equal(badPass.status, 401);

    const noAuth = await reqJson('/api/v1/outbounds');
    assert.equal(noAuth.status, 401);

    const token = await loginAs('staff', 'staff123');
    assert.ok(token.split('.').length === 3);
  });

  it('Enforces RBAC matrix across all 4 SRS roles (403 on unauthorized actions)', async () => {
    const staffToken = await loginAs('staff', 'staff123');
    const supToken = await loginAs('supervisor', 'supervisor123');
    const adminToken = await loginAs('admin', 'admin123');

    // Supervisor & Administrator cannot Create Outbound (UC-18)
    for (const token of [supToken, adminToken]) {
      const r = await reqJson('/api/v1/outbounds', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      assert.equal(r.status, 403);
    }

    // Staff & Administrator cannot Confirm Outbound (UC-21)
    for (const token of [staffToken, adminToken]) {
      const r = await reqJson('/api/v1/outbounds/OUT-1001/confirm', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(r.status, 403);
    }

    // Administrator cannot Edit or Cancel Outbound (UC-19)
    const editAdmin = await reqJson('/api/v1/outbounds/OUT-1001', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(editAdmin.status, 403);

    // Staff & Supervisor cannot query Endpoint #13 Activity Logs (SOA 6.1)
    for (const token of [staffToken, supToken]) {
      const r = await reqJson('/api/v1/activity-logs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(r.status, 403);
    }

    const adminLogs = await reqJson('/api/v1/activity-logs', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminLogs.status, 200);
    assert.ok(Array.isArray(adminLogs.data.logs));
  });

  it('UC-18 Create Outbound handles mandatory validation, insufficient stock, happy path, and Saga compensation', async () => {
    const staffToken = await loginAs('staff', 'staff123');

    // Empty mandatory fields -> 400 + exact SRS message
    const emptyRes = await reqJson('/api/v1/outbounds', {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ itemId: 'ITM-001', quantity: '' }),
    });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.data.message, 'All Attributes Are Mandatory');

    // Insufficient stock (ITM-005 has 0 available; ITM-001 has 35 available) -> 409
    const lowStock = await reqJson('/api/v1/outbounds', {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 99,
        destination: 'Medan Hub',
        referenceNo: 'DO-2026-8888',
        outboundDate: '2026-12-03',
      }),
    });
    assert.equal(lowStock.status, 409);
    assert.equal(lowStock.data.error, 'Insufficient stock quantity');

    // Saga Step-3 failure -> 500 and reservation released back to 35 available
    const sagaFail = await reqJson('/api/v1/outbounds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${staffToken}`,
        'x-simulate-failure': 'createTransaction',
      },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 5,
        destination: 'Medan Hub',
        referenceNo: 'DO-2026-8889',
        outboundDate: '2026-12-03',
      }),
    });
    assert.equal(sagaFail.status, 500);
    const stockAfterComp = await reqJson('/api/v1/inventory/items/ITM-001/stock', {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(stockAfterComp.data.available, 35);

    // Happy path -> 201 Queued + X-Correlation-Id + stock reserved increases
    const created = await reqJson('/api/v1/outbounds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${staffToken}`,
        'Idempotency-Key': 'create-happy-1',
      },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 5,
        destination: 'Medan Hub',
        referenceNo: 'DO-2026-8890',
        outboundDate: '2026-12-03',
        notes: 'Test dispatch',
      }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.message, 'Transaction queued successfully');
    assert.equal(created.data.transaction.status, 'Queued');
    assert.ok(created.headers.get('x-correlation-id'));

    const stockAfterCreate = await reqJson('/api/v1/inventory/items/ITM-001/stock', {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(stockAfterCreate.data.reserved, 15);
    assert.equal(stockAfterCreate.data.available, 30);
  });

  it('UC-19 Edit Outbound validates *, adjusts stock reservation, enforces E1, and supports Cancel', async () => {
    const staffToken = await loginAs('staff', 'staff123');
    const supToken = await loginAs('supervisor', 'supervisor123');

    // Missing * field
    const badEdit = await reqJson('/api/v1/outbounds/OUT-1001', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 12,
        destination: '',
        referenceNo: 'DO-2026-0101',
        outboundDate: '2026-12-03',
      }),
    });
    assert.equal(badEdit.status, 400);
    assert.equal(badEdit.data.message, 'All fields marked with * must be filled.');

    // Flag E1 Under Correction while updating qty 10 -> 12
    const e1Flag = await reqJson('/api/v1/outbounds/OUT-1001', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 12,
        destination: 'Jakarta Distribution Hub',
        referenceNo: 'DO-2026-0101',
        outboundDate: '2026-12-03',
        flagUnderCorrection: true,
        discrepancyReason: 'Box count mismatch during packing',
      }),
    });
    assert.equal(e1Flag.status, 200);
    assert.equal(e1Flag.data.message, 'Outbound Transaction Updated Successfully');
    assert.equal(e1Flag.data.transaction.status, 'Under Correction');

    // Supervisor cannot confirm while Under Correction (E1 block)
    const blocked = await reqJson('/api/v1/outbounds/OUT-1001/confirm', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supToken}` },
    });
    assert.equal(blocked.status, 409);

    // Resolve E1 correction -> returns to Queued
    const resolved = await reqJson('/api/v1/outbounds/OUT-1001', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        itemId: 'ITM-001',
        quantity: 12,
        destination: 'Jakarta Distribution Hub',
        referenceNo: 'DO-2026-0101',
        outboundDate: '2026-12-03',
        resolveCorrection: true,
      }),
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.transaction.status, 'Queued');

    // Cancel unconfirmed OUT-1002 releases its 25 reserved units of ITM-002
    const cancelled = await reqJson('/api/v1/outbounds/OUT-1002', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ reason: 'Customer cancelled' }),
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.transaction.status, 'Cancelled');

    const stockItm2 = await reqJson('/api/v1/inventory/items/ITM-002/stock', {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(stockItm2.data.reserved, 0);
    assert.equal(stockItm2.data.available, 120);
  });

  it('UC-20 View and UC-21 Confirm Outbound + E1 Reversal + E2 Escalation + Idempotency', async () => {
    const supToken = await loginAs('supervisor', 'supervisor123');
    const superToken = await loginAs('superadmin', 'superadmin123');

    // View filter returning empty
    const emptySearch = await reqJson('/api/v1/outbounds?search=NON_EXISTENT_XYZ', {
      headers: { Authorization: `Bearer ${supToken}` },
    });
    assert.equal(emptySearch.status, 200);
    assert.equal(emptySearch.data.transactions.length, 0);

    // Confirm OUT-1001 (10 x ITM-001; ITM-001 starts onHand=45, reserved=10)
    const confirmed = await reqJson('/api/v1/outbounds/OUT-1001/confirm', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supToken}`,
        'Idempotency-Key': 'confirm-1001',
      },
    });
    assert.equal(confirmed.status, 200);
    assert.equal(confirmed.data.message, 'Transaction confirmed successfully.');
    assert.equal(confirmed.data.remainingStock, 35);
    assert.equal(confirmed.data.transaction.status, 'Confirmed');

    // E1 Post-confirmation reversal: Supervisor requests, Super Admin approves -> restores 10 units
    const revReq = await reqJson('/api/v1/outbounds/OUT-1001/reversal-request', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supToken}` },
      body: JSON.stringify({ reason: 'Wrong item batch dispatched' }),
    });
    assert.equal(revReq.status, 200);

    const revForbidden = await reqJson('/api/v1/outbounds/OUT-1001/reversal-approve', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supToken}` },
    });
    assert.equal(revForbidden.status, 403);

    const revApp = await reqJson('/api/v1/outbounds/OUT-1001/reversal-approve', {
      method: 'POST',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    assert.equal(revApp.status, 200);
    assert.equal(revApp.data.transaction.status, 'Reversed');
    assert.equal(revApp.data.stock.onHand, 45);

    // E2 Overdue escalation on OUT-1002
    const esc = await reqJson('/api/v1/outbounds/OUT-1002/escalate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${supToken}` },
      body: JSON.stringify({ level: 'escalate', reason: 'Overdue > 24h' }),
    });
    assert.equal(esc.status, 200);
    assert.equal(esc.data.transaction.escalatedToSuperAdmin, true);

    // Direct Endpoint #5 / #7 idempotency test
    const res1 = await reqJson('/api/v1/inventory/reservations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${superToken}`,
        'Idempotency-Key': 'direct-idem-key',
      },
      body: JSON.stringify({ itemId: 'ITM-004', quantity: 1, referenceNo: 'DO-IDEM' }),
    });
    const res2 = await reqJson('/api/v1/inventory/reservations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${superToken}`,
        'Idempotency-Key': 'direct-idem-key',
      },
      body: JSON.stringify({ itemId: 'ITM-004', quantity: 1, referenceNo: 'DO-IDEM' }),
    });
    assert.equal(res1.status, 201);
    assert.equal(res2.status, 201);
    assert.equal(res1.data.reservationId, res2.data.reservationId);
  });
});
