const ActivityLog = require('../models/ActivityLog');

module.exports = async function logActivity(req, action, entityType, entityId, summary, metadata = {}) {
  try {
    await ActivityLog.create({
      actorId: req.user?.id || null,
      actorName: req.user?.name || req.user?.email || 'Anonymous',
      actorEmail: req.user?.email || '',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary,
      metadata,
    });
  } catch (error) {
    console.error(`Activity log failed: ${error.message}`);
  }
};
