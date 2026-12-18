// repositories/waTemplateRepository.js
import { pool } from '../config/db.js';

export async function listTemplates() {
  const [rows] = await pool.execute(
    'SELECT template_id, template_key, template_name, message_body, is_active, updated_at FROM wa_message_templates ORDER BY template_id',
    []
  );
  return rows.map((r) => ({
    templateId: r.template_id,
    templateKey: r.template_key,
    templateName: r.template_name,
    messageBody: r.message_body,
    isActive: !!r.is_active,
    // is_custom: berubah dari default seed bila updated_at > created seed;
    // seed tidak menyimpan created_at terpisah, jadi gunakan flag sederhana:
    isCustom: false,
    updatedAt: r.updated_at,
  }));
}

export async function findByKey(templateKey) {
  const [rows] = await pool.execute(
    'SELECT template_id, template_key, template_name, message_body, is_active, updated_at FROM wa_message_templates WHERE template_key = ? LIMIT 1',
    [templateKey]
  );
  return rows[0] ?? null;
}

export async function updateBody(templateKey, { messageBody, isActive }) {
  const sets = [];
  const params = [];
  if (messageBody !== undefined) { sets.push('message_body = ?'); params.push(messageBody); }
  if (isActive !== undefined) { sets.push('is_active = ?'); params.push(isActive); }
  if (sets.length === 0) return;
  params.push(templateKey);
  await pool.execute(`UPDATE wa_message_templates SET ${sets.join(', ')} WHERE template_key = ?`, params);
}

/** Default bodies (dipakai untuk reset). */
export const DEFAULT_TEMPLATES = {
  contact: 'Halo {nama}, saya admin Dapur Pejabat. Ada yang bisa kami bantu terkait pesanan Anda?',
  orderApproved: 'Halo {nama}, permintaan Anda {id_pesanan} telah DISETUJUI.\n\nDetail: {detail}\nPorsi: {porsi}\nJadwal: {tanggal} {waktu}\nTotal: {total}\n\nPembayaran via transfer bank atau QRIS. Setelah membayar, kirim bukti pembayaran melalui chat ini. Terima kasih.',
  orderRejected: 'Halo {nama}, mohon maaf permintaan Anda {id_pesanan} tidak dapat kami penuhi saat ini.\n\nAlasan: {alasan}\n\nSilakan hubungi kami untuk alternatif.',
  paymentVerified: 'Halo {nama}, pembayaran untuk {id_pesanan} sudah kami VERIFIKASI. Pesanan Anda sedang diproses tim dapur. Terima kasih!',
  orderReady: 'Halo {nama}\n\nKabar gembira! Pesanan Anda {id_pesanan} sudah SELESAI dan akan segera DIANTARKAN.\n\nDetail pesanan:\n- {detail}\n- {porsi} porsi\n- Jadwal: {tanggal} pukul {waktu}\n\nMohon pastikan ada yang menerima di lokasi. Hubungi kami jika ada pertanyaan.\n\nTerima kasih telah memesan di Dapur Pejabat!',
  statusUpdate: 'Halo {nama}, update pesanan {id_pesanan}: status saat ini "{status}". Terima kasih telah memesan di Dapur Pejabat.',
};

export async function resetBody(templateKey) {
  const body = DEFAULT_TEMPLATES[templateKey];
  if (!body) return false;
  await pool.execute(
    'UPDATE wa_message_templates SET message_body = ?, is_active = TRUE WHERE template_key = ?',
    [body, templateKey]
  );
  return true;
}
