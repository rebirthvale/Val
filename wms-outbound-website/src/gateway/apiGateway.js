const crypto = require('crypto');

const ALL_ROLES = ['Warehouse Staff', 'Warehouse Supervisor', 'Administrator', 'Super Admin'];

/**
 * API Gateway (SOA Section 5.4 & Section 6).
 * Handles JWT authentication, RBAC enforcement, X-Correlation-Id propagation,
 * and routing to the 6 underlying SOA service modules.
 */
class ApiGateway {
  constructor({
    store,
    authService,
    validationService,
    inventoryService,
    outboundTransactionService,
    activityLogService,
    outboundOrchestrationService,
  }) {
    this.store = store;
    this.authService = authService;
    this.validationService = validationService;
    this.inventoryService = inventoryService;
    this.outboundTransactionService = outboundTransactionService;
    this.activityLogService = activityLogService;
    this.outboundOrchestrationService = outboundOrchestrationService;
  }

  authenticate(headers) {
    const authHeader = headers['authorization'] || headers['Authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice(7).trim();
    return this.authService.verifyJwt(token);
  }

  sendJson(res, status, body, correlationId, trace) {
    const payload = trace ? { ...body, correlationId, soaTrace: trace } : { ...body, correlationId };
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Correlation-Id': correlationId,
    });
    res.end(JSON.stringify(payload));
  }

  requireRole(actor, allowedRoles, res, correlationId) {
    if (!allowedRoles.includes(actor.role)) {
      this.sendJson(
        res,
        403,
        { error: `Forbidden: role '${actor.role}' is not authorized for this action.` },
        correlationId
      );
      return false;
    }
    return true;
  }

  async handleRequest(req, res, parsedUrl, rawBody) {
    const method = req.method.toUpperCase();
    const pathname = parsedUrl.pathname;
    const correlationId = req.headers['x-correlation-id'] || crypto.randomUUID();
    const idempotencyKey = req.headers['idempotency-key'] || null;
    const simulateFailure = req.headers['x-simulate-failure'] || null;

    let body = {};
    if (rawBody && rawBody.trim().length > 0) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        return this.sendJson(res, 400, { error: 'Invalid JSON request body.' }, correlationId);
      }
    }

    // Endpoint #1: POST /api/v1/auth/login (no JWT required per SOA Section 6.1)
    if (method === 'POST' && pathname === '/api/v1/auth/login') {
      const result = this.authService.login(body);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'AuthService', endpoint: 'POST /api/v1/auth/login', status: result.status },
      ]);
    }

    // Every other endpoint requires Authorization: Bearer <JWT>
    const actor = this.authenticate(req.headers);
    if (!actor) {
      return this.sendJson(res, 401, { error: 'Missing or invalid JWT.' }, correlationId);
    }

    const meta = { correlationId, idempotencyKey, simulateFailure };

    // Demo reset endpoint for testing convenience
    if (method === 'POST' && pathname === '/api/v1/demo/reset') {
      this.store.reset();
      return this.sendJson(res, 200, { message: 'Demo warehouse data reset.' }, correlationId);
    }

    // Inventory item list (UI item selector)
    if (method === 'GET' && pathname === '/api/v1/inventory/items') {
      const result = this.inventoryService.listItems();
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'InventoryService', endpoint: 'GET /api/v1/inventory/items', status: result.status },
      ]);
    }

    // Endpoint #4: GET /api/v1/inventory/items/:itemId/stock
    let match = pathname.match(/^\/api\/v1\/inventory\/items\/([^/]+)\/stock$/);
    if (method === 'GET' && match) {
      const itemId = decodeURIComponent(match[1]);
      const result = this.inventoryService.getStockAvailability(itemId);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'InventoryService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #3: POST /api/v1/validations/outbound
    if (method === 'POST' && pathname === '/api/v1/validations/outbound') {
      const result = this.validationService.validateOutboundInput(body);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'ValidationService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #5: POST /api/v1/inventory/reservations
    if (method === 'POST' && pathname === '/api/v1/inventory/reservations') {
      const result = this.inventoryService.reserveStock(body, idempotencyKey);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'InventoryService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #6: POST /api/v1/inventory/reservations/:reservationId/commit
    match = pathname.match(/^\/api\/v1\/inventory\/reservations\/([^/]+)\/commit$/);
    if (method === 'POST' && match) {
      const result = this.inventoryService.commitReservation(decodeURIComponent(match[1]), idempotencyKey);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'InventoryService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #7: POST /api/v1/inventory/reservations/:reservationId/release
    match = pathname.match(/^\/api\/v1\/inventory\/reservations\/([^/]+)\/release$/);
    if (method === 'POST' && match) {
      const result = this.inventoryService.releaseReservation(decodeURIComponent(match[1]), idempotencyKey);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'InventoryService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #8: POST /api/v1/outbound-transactions
    if (method === 'POST' && pathname === '/api/v1/outbound-transactions') {
      const result = this.outboundTransactionService.createTransaction({ ...body, correlationId });
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'OutboundTransactionService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #9: GET /api/v1/outbound-transactions/:transactionId
    match = pathname.match(/^\/api\/v1\/outbound-transactions\/([^/]+)$/);
    if (method === 'GET' && match) {
      const result = this.outboundTransactionService.getTransactionDetail(decodeURIComponent(match[1]));
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'OutboundTransactionService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #10: PATCH /api/v1/outbound-transactions/:transactionId/confirm
    match = pathname.match(/^\/api\/v1\/outbound-transactions\/([^/]+)\/confirm$/);
    if (method === 'PATCH' && match) {
      if (!this.requireRole(actor, ['Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundTransactionService.confirmTransaction(decodeURIComponent(match[1]), actor);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'OutboundTransactionService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #11: PATCH /api/v1/outbound-transactions/:transactionId/cancel
    match = pathname.match(/^\/api\/v1\/outbound-transactions\/([^/]+)\/cancel$/);
    if (method === 'PATCH' && match) {
      if (!this.requireRole(actor, ['Warehouse Staff', 'Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundTransactionService.cancelTransaction(decodeURIComponent(match[1]), body.reason);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'OutboundTransactionService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #12: POST /api/v1/activity-logs
    if (method === 'POST' && pathname === '/api/v1/activity-logs') {
      const result = this.activityLogService.recordActivity({ ...body, correlationId });
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'ActivityLogService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #13: GET /api/v1/activity-logs (Allowed for Administrator and Super Admin per SOA 6.1)
    if (method === 'GET' && pathname === '/api/v1/activity-logs') {
      if (!this.requireRole(actor, ['Administrator', 'Super Admin'], res, correlationId)) return;
      const query = Object.fromEntries(parsedUrl.searchParams.entries());
      const result = this.activityLogService.listActivityLogs(query);
      return this.sendJson(res, result.status, result.body, correlationId, [
        { service: 'ActivityLogService', endpoint: pathname, status: result.status },
      ]);
    }

    // Endpoint #2: POST /api/v1/outbounds (UC-18 Create Outbound Transaction: Warehouse Staff & Super Admin)
    if (method === 'POST' && pathname === '/api/v1/outbounds') {
      if (!this.requireRole(actor, ['Warehouse Staff', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.createOutbound(body, actor, meta);
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // UC-20 View Outbound Transactions (All 4 roles)
    if (method === 'GET' && pathname === '/api/v1/outbounds') {
      if (!this.requireRole(actor, ALL_ROLES, res, correlationId)) return;
      const query = Object.fromEntries(parsedUrl.searchParams.entries());
      const result = this.outboundOrchestrationService.viewOutbounds(query);
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // UC-20 View Outbound Detail (All 4 roles)
    match = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)$/);
    if (method === 'GET' && match) {
      if (!this.requireRole(actor, ALL_ROLES, res, correlationId)) return;
      const result = this.outboundOrchestrationService.viewOutboundDetail(decodeURIComponent(match[1]));
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // UC-19 Edit Outbound Transaction (Warehouse Staff, Warehouse Supervisor, Super Admin)
    if (method === 'PUT' && match) {
      if (!this.requireRole(actor, ['Warehouse Staff', 'Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.editOutbound(decodeURIComponent(match[1]), body, actor, meta);
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // UC-19 Cancel / Delete Unconfirmed Outbound (Warehouse Staff, Warehouse Supervisor, Super Admin)
    if (method === 'DELETE' && match) {
      if (!this.requireRole(actor, ['Warehouse Staff', 'Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.cancelOutbound(
        decodeURIComponent(match[1]),
        body.reason,
        actor,
        meta
      );
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // UC-21 Confirm Outbound Transaction (Warehouse Supervisor, Super Admin)
    match = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)\/confirm$/);
    if (method === 'POST' && match) {
      if (!this.requireRole(actor, ['Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.confirmOutbound(decodeURIComponent(match[1]), actor, meta);
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // E1 Reversal Request (Warehouse Supervisor, Super Admin)
    match = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)\/reversal-request$/);
    if (method === 'POST' && match) {
      if (!this.requireRole(actor, ['Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.requestReversal(
        decodeURIComponent(match[1]),
        body.reason,
        actor,
        meta
      );
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // E1 Reversal Approval (Super Admin only per SRS Appendix C)
    match = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)\/reversal-approve$/);
    if (method === 'POST' && match) {
      if (!this.requireRole(actor, ['Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.approveReversal(decodeURIComponent(match[1]), actor, meta);
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    // E2 Overdue Reminder / Escalation
    match = pathname.match(/^\/api\/v1\/outbounds\/([^/]+)\/escalate$/);
    if (method === 'POST' && match) {
      if (!this.requireRole(actor, ['Warehouse Staff', 'Warehouse Supervisor', 'Super Admin'], res, correlationId)) return;
      const result = this.outboundOrchestrationService.escalateOverdue(
        decodeURIComponent(match[1]),
        body.level || 'escalate',
        body.reason,
        actor,
        meta
      );
      return this.sendJson(res, result.status, result.body, correlationId, result.trace);
    }

    return this.sendJson(res, 404, { error: `Endpoint not found: ${method} ${pathname}` }, correlationId);
  }
}

module.exports = { ApiGateway };
