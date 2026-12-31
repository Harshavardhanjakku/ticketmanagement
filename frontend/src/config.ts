export const APP_CONFIG = {
  appName: 'TicketDesk',
  apiBaseUrl: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '',
  maxAttachmentBytes: 10 * 1024 * 1024, // 10 MB
  allowedAttachmentTypes: [
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'application/pdf',
    'text/plain',
    'text/csv',
  ],
};

export function getApiBaseUrl(): string {
  return APP_CONFIG.apiBaseUrl.trim().replace(/\/+$/, '');
}
