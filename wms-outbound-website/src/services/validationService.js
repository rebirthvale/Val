/**
 * ValidationService (Utility Service - SOA Endpoint #3).
 * Stateless validation of mandatory outbound attributes (SRS 4.10.2 & SOA Table 8).
 */
class ValidationService {
  /**
   * POST /api/v1/validations/outbound
   * Mandatory fields: itemId, quantity, destination, referenceNo, outboundDate
   * Status codes: 200, 400
   */
  validateOutboundInput(payload = {}, options = {}) {
    const { itemId, quantity, destination, referenceNo, outboundDate } = payload;
    const missingFields = [];

    if (!itemId || String(itemId).trim() === '') missingFields.push('itemId');
    if (quantity === undefined || quantity === null || String(quantity).trim() === '') {
      missingFields.push('quantity');
    }
    if (!destination || String(destination).trim() === '') missingFields.push('destination');
    if (!referenceNo || String(referenceNo).trim() === '') missingFields.push('referenceNo');
    if (!outboundDate || String(outboundDate).trim() === '') missingFields.push('outboundDate');

    if (missingFields.length > 0) {
      return {
        status: 400,
        body: {
          valid: false,
          missingFields,
          message: options.editMode
            ? 'All fields marked with * must be filled.'
            : 'All Attributes Are Mandatory',
        },
      };
    }

    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0 || !Number.isInteger(numQty)) {
      return {
        status: 400,
        body: {
          valid: false,
          missingFields: ['quantity'],
          message: 'Quantity must be a positive whole number.',
        },
      };
    }

    return {
      status: 200,
      body: {
        valid: true,
        missingFields: [],
      },
    };
  }
}

module.exports = { ValidationService };
