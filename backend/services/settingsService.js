// services/settingsService.js — pengaturan publik (whitelist key)
import { getAllSettings } from '../repositories/settingsRepository.js';

const PUBLIC_KEYS = ['admin_whatsapp', 'business_name'];

export async function getPublicSettings() {
  const all = await getAllSettings();
  return {
    adminWhatsapp: all.admin_whatsapp ?? '',
    businessName: all.business_name ?? '',
  };
}

export { PUBLIC_KEYS };
