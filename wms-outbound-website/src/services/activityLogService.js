/**
 * ActivityLogService (Utility Service - SOA Endpoints #12, #13).
 * Append-only audit capability driven by asynchronous events (202 Accepted).
 */
class ActivityLogService {
  constructor(store) {
    this.store = store;
  }

  /**
   * Endpoint #12: POST /api/v1/activity-logs
   * Status codes: 202, 400
   */
  recordActivity(payload = {}) {
    const { userId, role, action, entityType, entityId, correlationId, details } = payload;
    if (!userId || !action || !entityType || !entityId) {
      return {
        status: 400,
        body: { error: 'Missing required activity log fields (userId, action, entityType, entityId).' },
      };
    }

    const schema = this.store.getAuditSchema();
    const seq = this.store.nextSequence('nextLogSeq');
    const entry = {
      logId: `LOG-${seq}`,
      userId,
      role: role || 'System',
      action,
      entityType,
      entityId,
      correlationId: correlationId || null,
      details: details || '',
      createdAt: new Date().toISOString(),
    };

    schema.activityLogs.unshift(entry);
    this.store.persist();

    return {
      status: 202,
      body: {
        accepted: true,
        logId: entry.logId,
      },
    };
  }

  /**
   * Endpoint #13: GET /api/v1/activity-logs
   * Query params: userId, action, page, limit
   * Status codes: 200, 403 (enforced at API Gateway)
   */
  listActivityLogs(query = {}) {
    const { activityLogs } = this.store.getAuditSchema();
    const { userId, action, page = 1, limit = 50 } = query;

    let filtered = activityLogs;
    if (userId) {
      filtered = filtered.filter((l) => l.userId === userId);
    }
    if (action) {
      filtered = filtered.filter((l) => l.action === action);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 50));
    const offset = (pageNum - 1) * limitNum;

    return {
      status: 200,
      body: {
        logs: filtered.slice(offset, offset + limitNum),
        total: filtered.length,
        page: pageNum,
        limit: limitNum,
      },
    };
  }
}

module.exports = { ActivityLogService };
