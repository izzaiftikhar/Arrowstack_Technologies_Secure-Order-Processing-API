/** Pass the transaction client so the audit row is saved only if the change is. */
function audit(db, req, action, entity, entityId, details = {}, userId = req.user?.id) {
  return db.query(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, details, request_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId ?? null, action, entity, entityId ?? null, details, req.id]
  );
}
module.exports = audit;
