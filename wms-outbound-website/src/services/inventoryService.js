/**
 * InventoryService (Entity Service - SOA Endpoints #4, #5, #6, #7).
 * Single authority for warehouse stock levels and atomic stock reservations (NFR-04).
 */
class InventoryService {
  constructor(store) {
    this.store = store;
  }

  listItems() {
    const { items } = this.store.getInventorySchema();
    return {
      status: 200,
      body: {
        items: items.map((item) => ({
          ...item,
          available: item.onHand - item.reserved,
        })),
      },
    };
  }

  /**
   * Endpoint #4: GET /api/v1/inventory/items/:itemId/stock
   * Status codes: 200, 404
   */
  getStockAvailability(itemId) {
    const { items } = this.store.getInventorySchema();
    const item = items.find((i) => i.itemId === itemId);
    if (!item) {
      return { status: 404, body: { error: `Item ${itemId} not found.` } };
    }
    return {
      status: 200,
      body: {
        itemId: item.itemId,
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        onHand: item.onHand,
        reserved: item.reserved,
        available: item.onHand - item.reserved,
      },
    };
  }

  /**
   * Endpoint #5: POST /api/v1/inventory/reservations
   * Checks available stock and holds quantity atomically (NFR-04).
   * Status codes: 201, 404, 409
   */
  reserveStock({ itemId, quantity, referenceNo }, idempotencyKey) {
    const schema = this.store.getInventorySchema();
    if (idempotencyKey) {
      const existing = schema.reservations.find((r) => r.idempotencyKey === idempotencyKey);
      if (existing) {
        return { status: 201, body: existing };
      }
    }

    const item = schema.items.find((i) => i.itemId === itemId);
    if (!item) {
      return { status: 404, body: { error: `Item ${itemId} not found.` } };
    }

    const qty = Number(quantity);
    const available = item.onHand - item.reserved;
    if (!Number.isFinite(qty) || qty <= 0 || qty > available) {
      return {
        status: 409,
        body: {
          error: 'Insufficient stock quantity',
          itemId: item.itemId,
          requestedQuantity: qty,
          availableQuantity: available,
        },
      };
    }

    item.reserved += qty;
    const seq = this.store.nextSequence('nextResSeq');
    const reservation = {
      reservationId: `RES-${seq}`,
      itemId: item.itemId,
      quantity: qty,
      referenceNo: referenceNo || '',
      status: 'RESERVED',
      idempotencyKey: idempotencyKey || null,
      createdAt: new Date().toISOString(),
    };
    schema.reservations.push(reservation);
    this.store.persist();

    return {
      status: 201,
      body: reservation,
    };
  }

  /**
   * Endpoint #6: POST /api/v1/inventory/reservations/:reservationId/commit
   * Deducts reserved stock from onHand on confirmation (NFR-04).
   * Status codes: 200, 404, 409
   */
  commitReservation(reservationId, idempotencyKey) {
    const schema = this.store.getInventorySchema();
    const reservation = schema.reservations.find((r) => r.reservationId === reservationId);
    if (!reservation) {
      return { status: 404, body: { error: `Reservation ${reservationId} not found.` } };
    }

    const item = schema.items.find((i) => i.itemId === reservation.itemId);
    if (!item) {
      return { status: 404, body: { error: `Item ${reservation.itemId} not found.` } };
    }

    if (reservation.status === 'COMMITTED') {
      if (idempotencyKey && reservation.commitIdempotencyKey === idempotencyKey) {
        return {
          status: 200,
          body: {
            reservationId: reservation.reservationId,
            status: reservation.status,
            remainingStock: item.onHand,
          },
        };
      }
      return { status: 409, body: { error: 'Reservation has already been committed.' } };
    }

    if (reservation.status !== 'RESERVED') {
      return { status: 409, body: { error: `Cannot commit reservation in ${reservation.status} state.` } };
    }

    // NFR-04: prevent confirmed outbound transactions from reducing stock below zero
    if (item.onHand - reservation.quantity < 0) {
      return {
        status: 409,
        body: {
          error: 'Insufficient stock quantity',
          availableQuantity: item.onHand,
          requestedQuantity: reservation.quantity,
        },
      };
    }

    item.onHand -= reservation.quantity;
    item.reserved = Math.max(0, item.reserved - reservation.quantity);
    reservation.status = 'COMMITTED';
    reservation.commitIdempotencyKey = idempotencyKey || null;
    reservation.committedAt = new Date().toISOString();
    this.store.persist();

    return {
      status: 200,
      body: {
        reservationId: reservation.reservationId,
        status: reservation.status,
        remainingStock: item.onHand,
      },
    };
  }

  /**
   * Endpoint #7: POST /api/v1/inventory/reservations/:reservationId/release
   * Releases held stock back to available inventory (Saga Compensation / Cancel / Edit).
   * Status codes: 200, 404
   */
  releaseReservation(reservationId, idempotencyKey) {
    const schema = this.store.getInventorySchema();
    const reservation = schema.reservations.find((r) => r.reservationId === reservationId);
    if (!reservation) {
      return { status: 404, body: { error: `Reservation ${reservationId} not found.` } };
    }

    if (reservation.status === 'RELEASED') {
      return {
        status: 200,
        body: {
          reservationId: reservation.reservationId,
          status: reservation.status,
          idempotentReplay: Boolean(idempotencyKey),
        },
      };
    }

    if (reservation.status === 'COMMITTED') {
      return {
        status: 409,
        body: { error: 'Committed reservation cannot be released without reversal approval.' },
      };
    }

    const item = schema.items.find((i) => i.itemId === reservation.itemId);
    if (item) {
      item.reserved = Math.max(0, item.reserved - reservation.quantity);
    }
    reservation.status = 'RELEASED';
    reservation.releaseIdempotencyKey = idempotencyKey || null;
    reservation.releasedAt = new Date().toISOString();
    this.store.persist();

    return {
      status: 200,
      body: {
        reservationId: reservation.reservationId,
        status: reservation.status,
      },
    };
  }

  /**
   * Exception E1: Restores onHand stock when Super Admin approves a post-confirmation reversal.
   */
  restoreCommittedStock(itemId, quantity) {
    const schema = this.store.getInventorySchema();
    const item = schema.items.find((i) => i.itemId === itemId);
    if (!item) {
      return { status: 404, body: { error: `Item ${itemId} not found.` } };
    }
    item.onHand += Number(quantity);
    this.store.persist();
    return {
      status: 200,
      body: {
        itemId: item.itemId,
        onHand: item.onHand,
        reserved: item.reserved,
        available: item.onHand - item.reserved,
      },
    };
  }
}

module.exports = { InventoryService };
