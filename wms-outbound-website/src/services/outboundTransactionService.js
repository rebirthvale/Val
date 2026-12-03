/**
 * OutboundTransactionService (Entity Service - SOA Endpoints #8, #9, #10, #11).
 * Owns the outbound transaction record and its lifecycle (Queued, Under Correction, Confirmed, Cancelled).
 */
class OutboundTransactionService {
  constructor(store) {
    this.store = store;
  }

  /**
   * Endpoint #8: POST /api/v1/outbound-transactions
   * Status codes: 201, 400, 409
   */
  createTransaction(payload = {}) {
    const {
      itemId,
      itemName,
      quantity,
      destination,
      referenceNo,
      outboundDate,
      notes,
      reservationId,
      createdBy,
      createdByName,
      correlationId,
    } = payload;

    if (!itemId || !quantity || !destination || !referenceNo || !outboundDate || !reservationId) {
      return {
        status: 400,
        body: { error: 'Missing required fields to create outbound transaction.' },
      };
    }

    const schema = this.store.getOutboundSchema();
    const duplicate = schema.transactions.find(
      (t) => t.referenceNo === referenceNo && t.status !== 'Cancelled'
    );
    if (duplicate) {
      return {
        status: 409,
        body: {
          error: `Duplicate active outbound reference number: ${referenceNo}`,
        },
      };
    }

    const seq = this.store.nextSequence('nextTxSeq');
    const padded = String(seq).padStart(4, '0');
    const now = new Date().toISOString();
    const tx = {
      transactionId: `OUT-${1000 + seq}`,
      transactionNo: `OB-2026-${padded}`,
      itemId,
      itemName: itemName || itemId,
      quantity: Number(quantity),
      destination: String(destination).trim(),
      referenceNo: String(referenceNo).trim(),
      outboundDate: String(outboundDate).trim(),
      notes: notes ? String(notes).trim() : '',
      reservationId,
      status: 'Queued',
      createdBy: createdBy || 'USR-01',
      createdByName: createdByName || 'Warehouse Staff',
      createdAt: now,
      updatedAt: now,
      discrepancyReason: null,
      underCorrection: false,
      overdueReminderSent: false,
      escalatedToSuperAdmin: false,
      escalationReason: null,
      reversalRequest: null,
      correlationId: correlationId || null,
    };

    schema.transactions.unshift(tx);
    this.store.persist();

    return {
      status: 201,
      body: tx,
    };
  }

  /**
   * Endpoint #9: GET /api/v1/outbound-transactions/:transactionId
   * Status codes: 200, 404
   */
  getTransactionDetail(transactionId) {
    const { transactions } = this.store.getOutboundSchema();
    const tx = transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    return { status: 200, body: this.enrichOverdueMeta(tx) };
  }

  enrichOverdueMeta(tx) {
    const ageHours = (Date.now() - new Date(tx.createdAt).getTime()) / 3600000;
    const isOverdue = (tx.status === 'Queued' || tx.status === 'Under Correction') && ageHours >= 24;
    return {
      ...tx,
      ageHours: Math.round(ageHours * 10) / 10,
      isOverdue,
    };
  }

  /**
   * UC-20 View Outbound Transaction with filters (dateFrom, dateTo, status, search)
   */
  listTransactions(filters = {}) {
    const { transactions } = this.store.getOutboundSchema();
    const { dateFrom, dateTo, status, search } = filters;

    const filtered = transactions
      .map((tx) => this.enrichOverdueMeta(tx))
      .filter((tx) => {
        if (status && status !== 'All' && tx.status !== status) return false;
        if (dateFrom && tx.outboundDate < dateFrom) return false;
        if (dateTo && tx.outboundDate > dateTo) return false;
        if (search && search.trim() !== '') {
          const q = search.trim().toLowerCase();
          const haystack = [
            tx.transactionId,
            tx.transactionNo,
            tx.itemId,
            tx.itemName,
            tx.destination,
            tx.referenceNo,
            tx.createdByName,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

    return {
      status: 200,
      body: {
        transactions: filtered,
      },
    };
  }

  /**
   * UC-19 Edit Outbound Transaction (pre-confirmation only)
   */
  updateTransaction(transactionId, updates = {}) {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (tx.status !== 'Queued' && tx.status !== 'Under Correction') {
      return {
        status: 409,
        body: { error: `Cannot edit transaction in ${tx.status} status.` },
      };
    }

    if (updates.itemId !== undefined) tx.itemId = updates.itemId;
    if (updates.itemName !== undefined) tx.itemName = updates.itemName;
    if (updates.quantity !== undefined) tx.quantity = Number(updates.quantity);
    if (updates.destination !== undefined) tx.destination = String(updates.destination).trim();
    if (updates.referenceNo !== undefined) tx.referenceNo = String(updates.referenceNo).trim();
    if (updates.outboundDate !== undefined) tx.outboundDate = String(updates.outboundDate).trim();
    if (updates.notes !== undefined) tx.notes = String(updates.notes).trim();
    if (updates.reservationId !== undefined) tx.reservationId = updates.reservationId;

    if (updates.flagUnderCorrection === true) {
      tx.underCorrection = true;
      tx.status = 'Under Correction';
      tx.discrepancyReason = String(updates.discrepancyReason || '').trim();
    } else if (updates.resolveCorrection === true || tx.underCorrection) {
      tx.underCorrection = false;
      tx.status = 'Queued';
      if (updates.discrepancyReason) {
        tx.discrepancyReason = String(updates.discrepancyReason).trim();
      }
    }

    tx.updatedAt = new Date().toISOString();
    if (updates.correlationId) tx.correlationId = updates.correlationId;
    this.store.persist();

    return {
      status: 200,
      body: this.enrichOverdueMeta(tx),
    };
  }

  /**
   * Endpoint #10: PATCH /api/v1/outbound-transactions/:transactionId/confirm
   * Status codes: 200, 404, 409
   */
  confirmTransaction(transactionId, actor = {}) {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (tx.status === 'Under Correction' || tx.underCorrection) {
      return {
        status: 409,
        body: {
          error: 'Transaction is flagged Under Correction (E1) and cannot be confirmed until corrected.',
        },
      };
    }
    if (tx.status !== 'Queued') {
      return {
        status: 409,
        body: { error: `Cannot confirm transaction in ${tx.status} status.` },
      };
    }

    const now = new Date().toISOString();
    tx.status = 'Confirmed';
    tx.confirmedBy = actor.sub || actor.userId || 'USR-02';
    tx.confirmedByName = actor.fullName || 'Warehouse Supervisor';
    tx.confirmedAt = now;
    tx.updatedAt = now;
    this.store.persist();

    return {
      status: 200,
      body: this.enrichOverdueMeta(tx),
    };
  }

  /**
   * Endpoint #11: PATCH /api/v1/outbound-transactions/:transactionId/cancel
   * Status codes: 200, 404
   */
  cancelTransaction(transactionId, reason = 'Cancelled') {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (tx.status === 'Confirmed') {
      return {
        status: 409,
        body: { error: 'Confirmed transaction cannot be cancelled directly; use reversal request (E1).' },
      };
    }

    tx.status = 'Cancelled';
    tx.cancelReason = String(reason || 'Cancelled').trim();
    tx.updatedAt = new Date().toISOString();
    this.store.persist();

    return {
      status: 200,
      body: this.enrichOverdueMeta(tx),
    };
  }

  /**
   * Exception E1: Post-confirmation reversal request (Warehouse Supervisor) & approval (Super Admin).
   */
  requestReversal(transactionId, reason, actor) {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (tx.status !== 'Confirmed') {
      return { status: 409, body: { error: 'Reversal request is only applicable to Confirmed transactions.' } };
    }
    if (!reason || String(reason).trim() === '') {
      return { status: 400, body: { error: 'Discrepancy reason is required for a reversal request.' } };
    }

    tx.reversalRequest = {
      status: 'Pending Super Admin Approval',
      reason: String(reason).trim(),
      requestedBy: actor.fullName || actor.username,
      requestedAt: new Date().toISOString(),
    };
    tx.updatedAt = new Date().toISOString();
    this.store.persist();

    return { status: 200, body: this.enrichOverdueMeta(tx) };
  }

  markReversalApproved(transactionId, actor) {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (!tx.reversalRequest || tx.reversalRequest.status !== 'Pending Super Admin Approval') {
      return { status: 409, body: { error: 'No pending reversal request found on this transaction.' } };
    }

    tx.status = 'Reversed';
    tx.reversalRequest.status = 'Approved';
    tx.reversalRequest.approvedBy = actor.fullName || actor.username;
    tx.reversalRequest.approvedAt = new Date().toISOString();
    tx.updatedAt = new Date().toISOString();
    this.store.persist();

    return { status: 200, body: this.enrichOverdueMeta(tx) };
  }

  /**
   * Exception E2: Record supervisor reminder or Super Admin escalation on unconfirmed transaction.
   */
  recordEscalation(transactionId, level, reason) {
    const schema = this.store.getOutboundSchema();
    const tx = schema.transactions.find((t) => t.transactionId === transactionId);
    if (!tx) {
      return { status: 404, body: { error: `Outbound transaction ${transactionId} not found.` } };
    }
    if (tx.status !== 'Queued' && tx.status !== 'Under Correction') {
      return { status: 409, body: { error: 'Only unconfirmed queued transactions can be escalated.' } };
    }

    if (level === 'remind') {
      tx.overdueReminderSent = true;
    } else {
      tx.overdueReminderSent = true;
      tx.escalatedToSuperAdmin = true;
      tx.escalationReason = reason || 'Exceeded queue confirmation deadline (E2)';
    }
    tx.updatedAt = new Date().toISOString();
    this.store.persist();

    return { status: 200, body: this.enrichOverdueMeta(tx) };
  }
}

module.exports = { OutboundTransactionService };
