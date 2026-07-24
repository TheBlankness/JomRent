import { describe, expect, it } from 'vitest';
import { canManageOrganization } from './guards';

describe('organization access policy', () => {
	it('allows every organization member to read', () => {
		for (const role of ['owner', 'admin', 'manager', 'accountant', 'viewer'] as const)
			expect(canManageOrganization(role, 'read')).toBe(true);
	});
	it('limits member administration to owners and admins', () => {
		expect(canManageOrganization('owner', 'members')).toBe(true);
		expect(canManageOrganization('admin', 'members')).toBe(true);
		expect(canManageOrganization('manager', 'members')).toBe(false);
	});
	it('lets accounting roles manage finance but not rental records', () => {
		expect(canManageOrganization('accountant', 'finance')).toBe(true);
		expect(canManageOrganization('accountant', 'records')).toBe(false);
	});
	it('keeps viewers read-only', () => {
		expect(canManageOrganization('viewer', 'finance')).toBe(false);
		expect(canManageOrganization('viewer', 'records')).toBe(false);
		expect(canManageOrganization('viewer', 'members')).toBe(false);
	});
});
