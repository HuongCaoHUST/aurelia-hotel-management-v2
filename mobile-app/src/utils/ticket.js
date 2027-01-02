// Builds the compact payload encoded into a booking QR ticket.
export function buildTicketData({ code, name, checkIn, checkOut }) {
  return JSON.stringify({
    type: 'AURELIA_BOOKING',
    code: code || '',
    name: name || '',
    checkIn: checkIn || '',
    checkOut: checkOut || ''
  });
}
