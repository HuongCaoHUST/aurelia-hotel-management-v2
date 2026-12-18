import qrcode from 'qrcode-generator';

export const EXPO_LINK_STORAGE_KEY = 'aurelia.settings.expoLink';

export function normalizeExpoLink(value) {
  return String(value || '').trim();
}

export function isExpoGoLink(value) {
  return /^exps?:\/\/\S+$/i.test(normalizeExpoLink(value));
}

export function buildExpoQrSvg(value) {
  const link = normalizeExpoLink(value);
  if (!isExpoGoLink(link)) return '';

  const qr = qrcode(0, 'M');
  qr.addData(link);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
}
