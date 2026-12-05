import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  getPermissionCodes,
  getRoleNames,
  hasAnyPermission,
  hasPermission,
  hasRole,
  staffPermissions,
} from './access.js';

describe('getRoleNames', () => {
  test('supports role objects and plain strings', () => {
    const user = { roles: [{ name: 'ADMIN' }, 'STAFF', { name: null }, null] };

    assert.deepEqual(getRoleNames(user), ['ADMIN', 'STAFF']);
  });

  test('returns empty list for missing user', () => {
    assert.deepEqual(getRoleNames(undefined), []);
    assert.deepEqual(getRoleNames({}), []);
  });
});

describe('hasRole', () => {
  test('detects a role by name', () => {
    const user = { roles: [{ name: 'MANAGER' }] };

    assert.equal(hasRole(user, 'MANAGER'), true);
    assert.equal(hasRole(user, 'ADMIN'), false);
  });
});

describe('getPermissionCodes', () => {
  test('merges direct permissions and role permissions without duplicates', () => {
    const user = {
      permissions: [{ code: 'GUEST_VIEW' }, 'ROOM_MANAGE_ROOMS', { code: null }],
      roles: [
        { name: 'STAFF', permissions: [{ code: 'GUEST_VIEW' }, { code: 'GUEST_MANAGE' }] },
        'STRING_ROLE',
      ],
    };

    assert.deepEqual(
      getPermissionCodes(user).sort(),
      ['GUEST_MANAGE', 'GUEST_VIEW', 'ROOM_MANAGE_ROOMS'].sort(),
    );
  });

  test('returns empty list for missing user', () => {
    assert.deepEqual(getPermissionCodes(null), []);
  });
});

describe('hasPermission', () => {
  test('finds direct permission', () => {
    const user = { permissions: [{ code: staffPermissions.viewGuests }] };

    assert.equal(hasPermission(user, staffPermissions.viewGuests), true);
    assert.equal(hasPermission(user, staffPermissions.manageGuests), false);
  });

  test('finds permission granted through a role', () => {
    const user = {
      roles: [{ name: 'FRONT_DESK', permissions: [{ code: staffPermissions.manageReservations }] }],
    };

    assert.equal(hasPermission(user, staffPermissions.manageReservations), true);
  });
});

describe('hasAnyPermission', () => {
  test('is true when at least one permission matches', () => {
    const user = { permissions: [{ code: staffPermissions.viewPayments }] };

    assert.equal(
      hasAnyPermission(user, [staffPermissions.viewPayments, staffPermissions.managePayments]),
      true,
    );
  });

  test('is false when none match', () => {
    const user = { permissions: [{ code: staffPermissions.viewGuests }] };

    assert.equal(
      hasAnyPermission(user, [staffPermissions.viewPayments, staffPermissions.managePayments]),
      false,
    );
  });

  test('is false for an empty permission list', () => {
    assert.equal(hasAnyPermission({ permissions: [] }, []), false);
  });
});
