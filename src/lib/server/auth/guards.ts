import { error, redirect } from '@sveltejs/kit';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import {
	landlordOrganizations,
	organizationPermissions,
	tenancies,
	tenancyMembers,
	userRoles
} from '$lib/server/db/schema';

export type OrganizationAccess = {
	organizationId: string;
	organizationName: string;
	role: 'owner' | 'admin' | 'manager' | 'accountant' | 'viewer';
	permissions: string[];
};

const writeRoles = ['owner', 'admin', 'manager'] as const;
const financeRoles = ['owner', 'admin', 'manager', 'accountant'] as const;

export function canManageOrganization(
	role: OrganizationAccess['role'],
	capability: 'records' | 'finance' | 'members' | 'read'
): boolean {
	if (capability === 'read') return true;
	if (capability === 'finance') return financeRoles.includes(role as (typeof financeRoles)[number]);
	if (capability === 'members') return role === 'owner' || role === 'admin';
	return writeRoles.includes(role as (typeof writeRoles)[number]);
}

export function requireUser(locals: App.Locals, destination = '/auth/sign-in') {
	if (!locals.user) throw redirect(303, destination);
	return locals.user;
}

export type PortalRole = 'landlord' | 'staff' | 'tenant' | 'super_admin';

export async function requirePortalRole(locals: App.Locals, roles: PortalRole[]) {
	const user = requireUser(locals);
	const match = await db
		.select({ role: userRoles.role })
		.from(userRoles)
		.where(and(eq(userRoles.userId, user.id), inArray(userRoles.role, roles)))
		.limit(1);

	if (!match[0]) throw error(403, 'You do not have access to this portal.');
	return { user, role: match[0].role };
}

export async function requireSuperAdmin(locals: App.Locals) {
	const { user } = await requirePortalRole(locals, ['super_admin']);
	return user;
}

export async function getOrganizationAccess(
	userId: string,
	organizationId?: string | null
): Promise<OrganizationAccess | null> {
	const result = await db.execute<{
		organization_id: string;
		organization_name: string;
		role: OrganizationAccess['role'];
		permissions: string[];
	}>(sql`
		SELECT op.organization_id,
		       lo.legal_name AS organization_name,
		       op.role,
		       op.permissions
		FROM ${organizationPermissions} op
		JOIN ${landlordOrganizations} lo ON lo.organization_id = op.organization_id
		JOIN neon_auth.member nm
		  ON nm."organizationId" = op.organization_id
		 AND nm."userId" = op.user_id
		WHERE op.user_id = ${userId}
		  ${organizationId ? sql`AND op.organization_id = ${organizationId}` : sql``}
		ORDER BY op.created_at
		LIMIT 1
	`);

	const row = result.rows[0];
	if (!row) return null;
	return {
		organizationId: row.organization_id,
		organizationName: row.organization_name,
		role: row.role,
		permissions: row.permissions ?? []
	};
}

export async function requireOrganizationAccess(
	locals: App.Locals,
	capability: 'records' | 'finance' | 'members' | 'read' = 'read',
	organizationId?: string | null
) {
	const { user } = await requirePortalRole(locals, ['landlord', 'staff']);
	const access = await getOrganizationAccess(user.id, organizationId);
	if (!access || !canManageOrganization(access.role, capability)) {
		throw error(403, 'You do not have permission to manage this organization.');
	}
	return { user, access };
}

export async function requireTenancyAccess(locals: App.Locals, tenancyId: string) {
	const user = requireUser(locals);
	const member = await db
		.select({ tenancyId: tenancyMembers.tenancyId, organizationId: tenancies.organizationId })
		.from(tenancyMembers)
		.innerJoin(tenancies, eq(tenancies.id, tenancyMembers.tenancyId))
		.where(and(eq(tenancyMembers.tenancyId, tenancyId), eq(tenancyMembers.userId, user.id)))
		.limit(1);

	if (!member[0]) throw error(403, 'You do not have access to this tenancy.');
	return { user, ...member[0] };
}
