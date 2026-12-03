/**
 * OutboundOrchestrationService (Task Service - SOA Endpoint #2 + UC-18/19/20/21 + E1/E2).
 * Coordinates ValidationService, InventoryService, OutboundTransactionService, and ActivityLogService
 * using the Saga pattern with compensating actions (SOA Section 5.4).
 */
class OutboundOrchestrationService {
  constructor({ validationService, inventoryService, outboundTransactionService, activityLogService }) {
    this.validationService = validationService;
    this.inventoryService = inventoryService;
    this.outboundTransactionService = outboundTransactionService;
    this.activityLogService = activityLogService;
  }

  emitLogAsync(entry) {
    // Asynchronous fire-and-forget audit event (Hohpe & Woolf, 2003; SOA Section 5.4)
    try {
      this.activityLogService.recordActivity(entry);
    } catch {
      // Logging failure never fails an outbound transaction (SOA Table 6)
    }
  }

  /**
   * UC-18 Create Outbound Transaction (Endpoint #2: POST /api/v1/outbounds)
   * Saga: Validate -> Reserve Stock -> Create Queued Transaction -> Async Activity Log.
   * Compensates by releasing stock reservation if transaction creation fails.
   */
  createOutbound(payload, actor, meta = {}) {
    const trace = [];
    const { correlationId, idempotencyKey, simulateFailure } = meta;

    // Step 1: Validate mandatory attributes (Endpoint #3)
    const valRes = this.validationService.validateOutboundInput(payload);
    trace.push({ service: 'ValidationService', endpoint: 'POST /api/v1/validations/outbound', status: valRes.status });
    if (valRes.status !== 200) {
      return { status: valRes.status, body: valRes.body, trace };
    }

    // Step 2: Check item & reserve stock atomically (Endpoints #4 & #5)
    const stockRes = this.inventoryService.getStockAvailability(payload.itemId);
    trace.push({ service: 'InventoryService', endpoint: `GET /api/v1/inventory/items/${payload.itemId}/stock`, status: stockRes.status });
    if (stockRes.status !== 200) {
      return { status: stockRes.status, body: stockRes.body, trace };
    }

    const reserveRes = this.inventoryService.reserveStock(
      {
        itemId: payload.itemId,
        quantity: Number(payload.quantity),
        referenceNo: payload.referenceNo,
      },
      idempotencyKey
    );
    trace.push({ service: 'InventoryService', endpoint: 'POST /api/v1/inventory/reservations', status: reserveRes.status });
    if (reserveRes.status !== 201) {
      return { status: reserveRes.status, body: reserveRes.body, trace };
    }

    const reservationId = reserveRes.body.reservationId;

    // Optional saga failure simulation for testing compensation
    if (simulateFailure === 'createTransaction') {
      const compRes = this.inventoryService.releaseReservation(reservationId);
      trace.push({
        service: 'InventoryService (Compensation)',
        endpoint: `POST /api/v1/inventory/reservations/${reservationId}/release`,
        status: compRes.status,
      });
      return {
        status: 500,
        body: {
          error: 'Transaction creation failed; stock reservation compensated and released.',
          compensatedReservationId: reservationId,
        },
        trace,
      };
    }

    // Step 3: Create Outbound Transaction in Queued state (Endpoint #8)
    const txRes = this.outboundTransactionService.createTransaction({
      itemId: payload.itemId,
      itemName: stockRes.body.name,
      quantity: Number(payload.quantity),
      destination: payload.destination,
      referenceNo: payload.referenceNo,
      outboundDate: payload.outboundDate,
      notes: payload.notes,
      reservationId,
      createdBy: actor.sub,
      createdByName: actor.fullName,
      correlationId,
    });
    trace.push({ service: 'OutboundTransactionService', endpoint: 'POST /api/v1/outbound-transactions', status: txRes.status });

    if (txRes.status !== 201) {
      // Saga Compensation: release reservation if transaction creation fails
      const compRes = this.inventoryService.releaseReservation(reservationId);
      trace.push({
        service: 'InventoryService (Compensation)',
        endpoint: `POST /api/v1/inventory/reservations/${reservationId}/release`,
        status: compRes.status,
      });
      return { status: txRes.status, body: txRes.body, trace };
    }

    // Step 4: Async Activity Log (Endpoint #12)
    this.emitLogAsync({
      userId: actor.sub,
      role: actor.role,
      action: 'OUTBOUND_CREATED',
      entityType: 'OutboundTransaction',
      entityId: txRes.body.transactionId,
      correlationId,
      details: `Created queued outbound ${txRes.body.transactionNo} (${txRes.body.quantity} x ${txRes.body.itemName})`,
    });
    trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });

    return {
      status: 201,
      body: {
        message: 'Transaction queued successfully',
        transaction: txRes.body,
        reservation: reserveRes.body,
      },
      trace,
    };
  }

  /**
   * UC-20 View Outbound Transactions (list & filter)
   */
  viewOutbounds(filters = {}) {
    const res = this.outboundTransactionService.listTransactions(filters);
    return {
      status: res.status,
      body: res.body,
      trace: [{ service: 'OutboundTransactionService', endpoint: 'GET /api/v1/outbound-transactions', status: res.status }],
    };
  }

  /**
   * UC-20 View Single Outbound Transaction Detail (Endpoint #9)
   */
  viewOutboundDetail(transactionId) {
    const res = this.outboundTransactionService.getTransactionDetail(transactionId);
    return {
      status: res.status,
      body: res.body,
      trace: [{ service: 'OutboundTransactionService', endpoint: `GET /api/v1/outbound-transactions/${transactionId}`, status: res.status }],
    };
  }

  /**
   * UC-19 Edit Outbound Transaction (pre-confirmation + E1 discrepancy handling).
   */
  editOutbound(transactionId, payload, actor, meta = {}) {
    const trace = [];
    const { correlationId } = meta;

    const existingRes = this.outboundTransactionService.getTransactionDetail(transactionId);
    trace.push({ service: 'OutboundTransactionService', endpoint: `GET /api/v1/outbound-transactions/${transactionId}`, status: existingRes.status });
    if (existingRes.status !== 200) {
      return { status: existingRes.status, body: existingRes.body, trace };
    }

    const existing = existingRes.body;
    if (existing.status !== 'Queued' && existing.status !== 'Under Correction') {
      return {
        status: 409,
        body: { error: `Only Queued or Under Correction transactions can be edited (current: ${existing.status}).` },
        trace,
      };
    }

    // Validate mandatory (*) fields
    const valRes = this.validationService.validateOutboundInput(payload, { editMode: true });
    trace.push({ service: 'ValidationService', endpoint: 'POST /api/v1/validations/outbound', status: valRes.status });
    if (valRes.status !== 200) {
      return { status: valRes.status, body: valRes.body, trace };
    }

    if (payload.flagUnderCorrection && (!payload.discrepancyReason || String(payload.discrepancyReason).trim() === '')) {
      return {
        status: 400,
        body: {
          valid: false,
          missingFields: ['discrepancyReason'],
          message: 'Discrepancy reason is required when flagging Under Correction (E1).',
        },
        trace,
      };
    }

    const newItemId = payload.itemId;
    const newQty = Number(payload.quantity);
    const stockRes = this.inventoryService.getStockAvailability(newItemId);
    trace.push({ service: 'InventoryService', endpoint: `GET /api/v1/inventory/items/${newItemId}/stock`, status: stockRes.status });
    if (stockRes.status !== 200) {
      return { status: stockRes.status, body: stockRes.body, trace };
    }

    let finalReservationId = existing.reservationId;
    const itemOrQtyChanged = existing.itemId !== newItemId || existing.quantity !== newQty;

    if (itemOrQtyChanged) {
      // Check effective availability (if same item, current reservation's quantity will be released first)
      const effectiveAvailable =
        existing.itemId === newItemId
          ? stockRes.body.available + existing.quantity
          : stockRes.body.available;

      if (newQty > effectiveAvailable) {
        return {
          status: 409,
          body: {
            error: 'Insufficient stock quantity',
            itemId: newItemId,
            requestedQuantity: newQty,
            availableQuantity: effectiveAvailable,
          },
          trace,
        };
      }

      // Release old reservation and reserve new quantity
      const relRes = this.inventoryService.releaseReservation(existing.reservationId);
      trace.push({
        service: 'InventoryService',
        endpoint: `POST /api/v1/inventory/reservations/${existing.reservationId}/release`,
        status: relRes.status,
      });

      const newReserveRes = this.inventoryService.reserveStock({
        itemId: newItemId,
        quantity: newQty,
        referenceNo: payload.referenceNo,
      });
      trace.push({
        service: 'InventoryService',
        endpoint: 'POST /api/v1/inventory/reservations',
        status: newReserveRes.status,
      });
      if (newReserveRes.status !== 201) {
        // Restore old reservation on unexpected failure
        this.inventoryService.reserveStock({
          itemId: existing.itemId,
          quantity: existing.quantity,
          referenceNo: existing.referenceNo,
        });
        return { status: newReserveRes.status, body: newReserveRes.body, trace };
      }
      finalReservationId = newReserveRes.body.reservationId;
    }

    const updateRes = this.outboundTransactionService.updateTransaction(transactionId, {
      itemId: newItemId,
      itemName: stockRes.body.name,
      quantity: newQty,
      destination: payload.destination,
      referenceNo: payload.referenceNo,
      outboundDate: payload.outboundDate,
      notes: payload.notes,
      reservationId: finalReservationId,
      flagUnderCorrection: Boolean(payload.flagUnderCorrection),
      resolveCorrection: Boolean(payload.resolveCorrection),
      discrepancyReason: payload.discrepancyReason,
      correlationId,
    });
    trace.push({ service: 'OutboundTransactionService', endpoint: `PUT /api/v1/outbound-transactions/${transactionId}`, status: updateRes.status });

    if (updateRes.status !== 200) {
      return { status: updateRes.status, body: updateRes.body, trace };
    }

    this.emitLogAsync({
      userId: actor.sub,
      role: actor.role,
      action: payload.flagUnderCorrection ? 'OUTBOUND_FLAGGED_CORRECTION' : 'OUTBOUND_EDITED',
      entityType: 'OutboundTransaction',
      entityId: transactionId,
      correlationId,
      details: payload.flagUnderCorrection
        ? `Flagged ${updateRes.body.transactionNo} Under Correction (E1): ${payload.discrepancyReason}`
        : `Updated ${updateRes.body.transactionNo} (${updateRes.body.quantity} x ${updateRes.body.itemName})`,
    });
    trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });

    return {
      status: 200,
      body: {
        message: 'Outbound Transaction Updated Successfully',
        transaction: updateRes.body,
      },
      trace,
    };
  }

  /**
   * UC-19 Delete/Cancel unconfirmed Outbound Transaction (Endpoints #7 & #11)
   */
  cancelOutbound(transactionId, reason, actor, meta = {}) {
    const trace = [];
    const { correlationId, idempotencyKey } = meta;

    const existingRes = this.outboundTransactionService.getTransactionDetail(transactionId);
    trace.push({ service: 'OutboundTransactionService', endpoint: `GET /api/v1/outbound-transactions/${transactionId}`, status: existingRes.status });
    if (existingRes.status !== 200) {
      return { status: existingRes.status, body: existingRes.body, trace };
    }

    const existing = existingRes.body;
    if (existing.status === 'Confirmed' || existing.status === 'Reversed') {
      return {
        status: 409,
        body: { error: 'Confirmed transaction cannot be cancelled directly.' },
        trace,
      };
    }

    if (existing.status !== 'Cancelled') {
      const relRes = this.inventoryService.releaseReservation(existing.reservationId, idempotencyKey);
      trace.push({
        service: 'InventoryService',
        endpoint: `POST /api/v1/inventory/reservations/${existing.reservationId}/release`,
        status: relRes.status,
      });
    }

    const cancelRes = this.outboundTransactionService.cancelTransaction(transactionId, reason);
    trace.push({
      service: 'OutboundTransactionService',
      endpoint: `PATCH /api/v1/outbound-transactions/${transactionId}/cancel`,
      status: cancelRes.status,
    });

    this.emitLogAsync({
      userId: actor.sub,
      role: actor.role,
      action: 'OUTBOUND_CANCELLED',
      entityType: 'OutboundTransaction',
      entityId: transactionId,
      correlationId,
      details: `Cancelled ${existing.transactionNo}: ${reason || 'Cancelled by user'}`,
    });
    trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });

    return {
      status: cancelRes.status,
      body: {
        message: 'Outbound transaction cancelled and stock reservation released.',
        transaction: cancelRes.body,
      },
      trace,
    };
  }

  /**
   * UC-21 Confirm Outbound Transaction (Endpoints #6, #10, #12)
   * Commits stock reservation (NFR-04) and marks transaction Confirmed.
   */
  confirmOutbound(transactionId, actor, meta = {}) {
    const trace = [];
    const { correlationId, idempotencyKey } = meta;

    const existingRes = this.outboundTransactionService.getTransactionDetail(transactionId);
    trace.push({ service: 'OutboundTransactionService', endpoint: `GET /api/v1/outbound-transactions/${transactionId}`, status: existingRes.status });
    if (existingRes.status !== 200) {
      return { status: existingRes.status, body: existingRes.body, trace };
    }

    const existing = existingRes.body;
    if (existing.status === 'Under Correction' || existing.underCorrection) {
      return {
        status: 409,
        body: { error: 'Cannot confirm: transaction is Under Correction (E1). Edit and resolve discrepancy first.' },
        trace,
      };
    }
    if (existing.status !== 'Queued') {
      return {
        status: 409,
        body: { error: `Transaction cannot be confirmed from ${existing.status} state.` },
        trace,
      };
    }

    // Step 1: Commit stock reservation (Endpoint #6)
    const commitRes = this.inventoryService.commitReservation(existing.reservationId, idempotencyKey);
    trace.push({
      service: 'InventoryService',
      endpoint: `POST /api/v1/inventory/reservations/${existing.reservationId}/commit`,
      status: commitRes.status,
    });
    if (commitRes.status !== 200) {
      return { status: commitRes.status, body: commitRes.body, trace };
    }

    // Step 2: Confirm outbound transaction (Endpoint #10)
    const confirmRes = this.outboundTransactionService.confirmTransaction(transactionId, actor);
    trace.push({
      service: 'OutboundTransactionService',
      endpoint: `PATCH /api/v1/outbound-transactions/${transactionId}/confirm`,
      status: confirmRes.status,
    });
    if (confirmRes.status !== 200) {
      // Compensate committed stock if transaction state transition fails
      this.inventoryService.restoreCommittedStock(existing.itemId, existing.quantity);
      return { status: confirmRes.status, body: confirmRes.body, trace };
    }

    // Step 3: Async Activity Log (Endpoint #12)
    this.emitLogAsync({
      userId: actor.sub,
      role: actor.role,
      action: 'OUTBOUND_CONFIRMED',
      entityType: 'OutboundTransaction',
      entityId: transactionId,
      correlationId,
      details: `Confirmed ${confirmRes.body.transactionNo}; committed ${existing.quantity} units of ${existing.itemId} (remaining stock: ${commitRes.body.remainingStock})`,
    });
    trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });

    return {
      status: 200,
      body: {
        message: 'Transaction confirmed successfully.',
        transaction: confirmRes.body,
        remainingStock: commitRes.body.remainingStock,
      },
      trace,
    };
  }

  /**
   * Exception E1: Supervisor raises reversal request on an already Confirmed outbound.
   */
  requestReversal(transactionId, reason, actor, meta = {}) {
    const trace = [];
    const { correlationId } = meta;
    const res = this.outboundTransactionService.requestReversal(transactionId, reason, actor);
    trace.push({
      service: 'OutboundTransactionService',
      endpoint: `POST /api/v1/outbounds/${transactionId}/reversal-request`,
      status: res.status,
    });
    if (res.status === 200) {
      this.emitLogAsync({
        userId: actor.sub,
        role: actor.role,
        action: 'OUTBOUND_REVERSAL_REQUESTED',
        entityType: 'OutboundTransaction',
        entityId: transactionId,
        correlationId,
        details: `Requested reversal for ${res.body.transactionNo}: ${reason}`,
      });
      trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });
      return {
        status: 200,
        body: {
          message: 'Reversal request submitted for Super Admin approval.',
          transaction: res.body,
        },
        trace,
      };
    }
    return { status: res.status, body: res.body, trace };
  }

  /**
   * Exception E1: Super Admin approves reversal -> restores inventory & logs adjustment.
   */
  approveReversal(transactionId, actor, meta = {}) {
    const trace = [];
    const { correlationId } = meta;
    const markRes = this.outboundTransactionService.markReversalApproved(transactionId, actor);
    trace.push({
      service: 'OutboundTransactionService',
      endpoint: `POST /api/v1/outbounds/${transactionId}/reversal-approve`,
      status: markRes.status,
    });
    if (markRes.status !== 200) {
      return { status: markRes.status, body: markRes.body, trace };
    }

    const restoreRes = this.inventoryService.restoreCommittedStock(
      markRes.body.itemId,
      markRes.body.quantity
    );
    trace.push({
      service: 'InventoryService',
      endpoint: `POST /api/v1/inventory/items/${markRes.body.itemId}/restore`,
      status: restoreRes.status,
    });

    this.emitLogAsync({
      userId: actor.sub,
      role: actor.role,
      action: 'OUTBOUND_REVERSAL_APPROVED',
      entityType: 'OutboundTransaction',
      entityId: transactionId,
      correlationId,
      details: `Approved reversal for ${markRes.body.transactionNo}; restored ${markRes.body.quantity} units to ${markRes.body.itemId}`,
    });
    trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });

    return {
      status: 200,
      body: {
        message: 'Reversal approved and stock quantity restored.',
        transaction: markRes.body,
        stock: restoreRes.body,
      },
      trace,
    };
  }

  /**
   * Exception E2: Send reminder to Warehouse Supervisor or escalate to Super Admin.
   */
  escalateOverdue(transactionId, level, reason, actor, meta = {}) {
    const trace = [];
    const { correlationId } = meta;
    const res = this.outboundTransactionService.recordEscalation(transactionId, level, reason);
    trace.push({
      service: 'OutboundTransactionService',
      endpoint: `POST /api/v1/outbounds/${transactionId}/escalate`,
      status: res.status,
    });
    if (res.status === 200) {
      this.emitLogAsync({
        userId: actor.sub,
        role: actor.role,
        action: level === 'remind' ? 'OUTBOUND_OVERDUE_REMINDER' : 'OUTBOUND_ESCALATED_SUPERADMIN',
        entityType: 'OutboundTransaction',
        entityId: transactionId,
        correlationId,
        details:
          level === 'remind'
            ? `Sent overdue confirmation reminder to Warehouse Supervisor for ${res.body.transactionNo}`
            : `Escalated overdue ${res.body.transactionNo} to Super Admin`,
      });
      trace.push({ service: 'ActivityLogService (Async)', endpoint: 'POST /api/v1/activity-logs', status: 202 });
      return {
        status: 200,
        body: {
          message: level === 'remind' ? 'Overdue reminder sent to Warehouse Supervisor.' : 'Escalated to Super Admin.',
          transaction: res.body,
        },
        trace,
      };
    }
    return { status: res.status, body: res.body, trace };
  }
}

module.exports = { OutboundOrchestrationService };
