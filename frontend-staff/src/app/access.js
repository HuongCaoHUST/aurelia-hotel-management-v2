export const staffPermissions = {
  viewDashboard: 'DASHBOARD_VIEW',
  manageStaffAccounts: 'ROLE_MANAGE_ROLES',
  deleteStaffAccounts: 'STAFF_DELETE',
  viewAmenities: 'AMENITY_VIEW',
  manageAmenities: 'AMENITY_MANAGE',
  viewHousekeeping: 'HOUSEKEEPING_VIEW',
  manageHousekeeping: 'HOUSEKEEPING_MANAGE',
  manageRooms: 'ROOM_MANAGE_ROOMS',
  viewGuests: 'GUEST_VIEW',
  manageGuests: 'GUEST_MANAGE',
  viewReservations: 'RESERVATION_VIEW',
  manageReservations: 'RESERVATION_MANAGE',
  viewPayments: 'PAYMENT_VIEW',
  managePayments: 'PAYMENT_MANAGE',
  viewSettings: 'SETTINGS_VIEW',
  manageSettings: 'SETTINGS_MANAGE',
  viewAuditLog: 'AUDIT_VIEW',
  viewChat: 'CHAT_VIEW',
  manageChat: 'CHAT_MANAGE',
};

export const guestPermissions = [staffPermissions.viewGuests, staffPermissions.manageGuests];
export const reservationPermissions = [staffPermissions.viewReservations, staffPermissions.manageReservations];
export const paymentPermissions = [staffPermissions.viewPayments, staffPermissions.managePayments];
export const settingsPermissions = [staffPermissions.viewSettings, staffPermissions.manageSettings];
export const amenityPermissions = [staffPermissions.viewAmenities, staffPermissions.manageAmenities];
export const housekeepingPermissions = [staffPermissions.viewHousekeeping, staffPermissions.manageHousekeeping];
export const chatPermissions = [staffPermissions.viewChat, staffPermissions.manageChat];

export function getRoleNames(user) {
  return (user?.roles || []).map((role) => typeof role === 'string' ? role : role?.name).filter(Boolean);
}

export function hasRole(user, roleName) {
  return getRoleNames(user).includes(roleName);
}

export function getPermissionCodes(user) {
  const directPermissions = (user?.permissions || []).map((permission) => (
    typeof permission === 'string' ? permission : permission?.code
  )).filter(Boolean);
  const rolePermissions = (user?.roles || []).flatMap((role) => {
    if (typeof role === 'string') return [];
    return (role?.permissions || []).map((permission) => permission?.code).filter(Boolean);
  });
  return [...new Set([...directPermissions, ...rolePermissions])];
}

export function hasPermission(user, permissionCode) {
  return getPermissionCodes(user).includes(permissionCode);
}

export function hasAnyPermission(user, permissionCodes) {
  return permissionCodes.some((permissionCode) => hasPermission(user, permissionCode));
}
