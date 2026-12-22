import { collection } from '../db.js';

// Uma falha ao registrar não desfaz a ação já concluída, mas fica no log.
export async function audit(req, action, target = '', admin = req.admin) {
  try {
    await (await collection('audit_logs')).insertOne({
      action, target: String(target).slice(0, 160),
      adminId: admin?._id ?? null, username: admin?.username ?? null,
      ip: req.ip, createdAt: new Date(),
    });
  } catch (error) {
    console.error('[auditoria]', action, error.message);
  }
}
