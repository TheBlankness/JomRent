import { sql } from 'drizzle-orm';
import {
	boolean,
	check,
	date,
	index,
	integer,
	jsonb,
	numeric,
	pgEnum,
	pgSchema,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

const neonAuth = pgSchema('neon_auth');
const neonAuthUsers = neonAuth.table('user', {
	id: uuid('id').primaryKey()
});
const neonAuthOrganizations = neonAuth.table('organization', {
	id: uuid('id').primaryKey()
});

export const portalRole = pgEnum('jomrent_portal_role', [
	'landlord',
	'staff',
	'tenant',
	'super_admin'
]);
export const organizationRole = pgEnum('jomrent_organization_role', [
	'owner',
	'admin',
	'manager',
	'accountant',
	'viewer'
]);
export const propertyStatus = pgEnum('jomrent_property_status', ['active', 'inactive']);
export const unitStatus = pgEnum('jomrent_unit_status', [
	'vacant',
	'occupied',
	'maintenance',
	'inactive'
]);
export const tenancyStatus = pgEnum('jomrent_tenancy_status', [
	'draft',
	'active',
	'ended',
	'cancelled'
]);
export const invitationStatus = pgEnum('jomrent_invitation_status', [
	'pending',
	'accepted',
	'expired',
	'revoked'
]);
export const chargeStatus = pgEnum('jomrent_charge_status', [
	'pending',
	'partial',
	'paid',
	'overdue',
	'waived'
]);
export const paymentStatus = pgEnum('jomrent_payment_status', ['pending', 'confirmed', 'rejected']);
export const maintenanceStatus = pgEnum('jomrent_maintenance_status', [
	'open',
	'acknowledged',
	'in_progress',
	'resolved',
	'closed'
]);
export const notificationStatus = pgEnum('jomrent_notification_status', [
	'queued',
	'processing',
	'sent',
	'failed',
	'cancelled'
]);

const timestamps = {
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
};

export const userProfiles = pgTable(
	'user_profiles',
	{
		userId: uuid('user_id')
			.primaryKey()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		displayName: text('display_name').notNull(),
		phone: text('phone'),
		phoneVerified: boolean('phone_verified').default(false).notNull(),
		referredBy: uuid('referred_by').references(() => neonAuthUsers.id, {
			onDelete: 'set null'
		}),
		locale: text('locale').default('en-MY').notNull(),
		onboardingCompleted: boolean('onboarding_completed').default(false).notNull(),
		...timestamps
	},
	(table) => [uniqueIndex('user_profiles_phone_uidx').on(table.phone)]
);

export const userRoles = pgTable(
	'user_roles',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		role: portalRole('role').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.role] }),
		index('user_roles_role_idx').on(table.role)
	]
);

export const landlordOrganizations = pgTable('landlord_organizations', {
	organizationId: uuid('organization_id')
		.primaryKey()
		.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
	legalName: text('legal_name').notNull(),
	registrationNumber: text('registration_number'),
	defaultCurrency: text('default_currency').default('MYR').notNull(),
	timezone: text('timezone').default('Asia/Kuala_Lumpur').notNull(),
	...timestamps
});

export const organizationPermissions = pgTable(
	'organization_permissions',
	{
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		role: organizationRole('role').default('viewer').notNull(),
		permissions: jsonb('permissions').$type<string[]>().default([]).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.organizationId, table.userId] }),
		index('organization_permissions_user_idx').on(table.userId)
	]
);

export const tenantProfiles = pgTable('tenant_profiles', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
	identityLastFour: text('identity_last_four'),
	emergencyContactName: text('emergency_contact_name'),
	emergencyContactPhone: text('emergency_contact_phone'),
	...timestamps
});

export const properties = pgTable(
	'properties',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		propertyType: text('property_type').default('residential').notNull(),
		addressLine1: text('address_line_1').notNull(),
		addressLine2: text('address_line_2'),
		city: text('city').notNull(),
		state: text('state').notNull(),
		postcode: text('postcode').notNull(),
		country: text('country').default('MY').notNull(),
		status: propertyStatus('status').default('active').notNull(),
		...timestamps
	},
	(table) => [index('properties_organization_idx').on(table.organizationId)]
);

export const units = pgTable(
	'units',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		propertyId: uuid('property_id')
			.notNull()
			.references(() => properties.id, { onDelete: 'cascade' }),
		label: text('label').notNull(),
		bedrooms: integer('bedrooms').default(0).notNull(),
		bathrooms: numeric('bathrooms', { precision: 4, scale: 1 }).default('0').notNull(),
		floorAreaSqFt: integer('floor_area_sq_ft'),
		monthlyRent: numeric('monthly_rent', { precision: 12, scale: 2 }).default('0').notNull(),
		securityDeposit: numeric('security_deposit', { precision: 12, scale: 2 })
			.default('0')
			.notNull(),
		utilityDeposit: numeric('utility_deposit', { precision: 12, scale: 2 }).default('0').notNull(),
		status: unitStatus('status').default('vacant').notNull(),
		...timestamps
	},
	(table) => [
		uniqueIndex('units_property_label_uidx').on(table.propertyId, table.label),
		index('units_status_idx').on(table.status)
	]
);

export const tenancies = pgTable(
	'tenancies',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		unitId: uuid('unit_id')
			.notNull()
			.references(() => units.id, { onDelete: 'restrict' }),
		startDate: date('start_date').notNull(),
		endDate: date('end_date'),
		monthlyRent: numeric('monthly_rent', { precision: 12, scale: 2 }).notNull(),
		securityDeposit: numeric('security_deposit', { precision: 12, scale: 2 })
			.default('0')
			.notNull(),
		dueDay: integer('due_day').default(1).notNull(),
		graceDays: integer('grace_days').default(0).notNull(),
		lateFeeType: text('late_fee_type').default('none').notNull(),
		lateFeeValue: numeric('late_fee_value', { precision: 12, scale: 2 }).default('0').notNull(),
		status: tenancyStatus('status').default('draft').notNull(),
		...timestamps
	},
	(table) => [
		index('tenancies_organization_idx').on(table.organizationId),
		index('tenancies_unit_status_idx').on(table.unitId, table.status),
		uniqueIndex('tenancies_active_unit_uidx')
			.on(table.unitId)
			.where(sql`${table.status} = 'active'`),
		check('tenancies_due_day_check', sql`${table.dueDay} between 1 and 28`),
		check(
			'tenancies_date_check',
			sql`${table.endDate} is null or ${table.endDate} >= ${table.startDate}`
		)
	]
);

export const tenancyMembers = pgTable(
	'tenancy_members',
	{
		tenancyId: uuid('tenancy_id')
			.notNull()
			.references(() => tenancies.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		memberRole: text('member_role').default('tenant').notNull(),
		joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.tenancyId, table.userId] }),
		index('tenancy_members_user_idx').on(table.userId)
	]
);

export const tenantInvitations = pgTable(
	'tenant_invitations',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		tenancyId: uuid('tenancy_id')
			.notNull()
			.references(() => tenancies.id, { onDelete: 'cascade' }),
		phone: text('phone').notNull(),
		tokenHash: text('token_hash').notNull(),
		invitedBy: uuid('invited_by')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'restrict' }),
		status: invitationStatus('status').default('pending').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		acceptedBy: uuid('accepted_by').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		acceptedAt: timestamp('accepted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		uniqueIndex('tenant_invitations_token_uidx').on(table.tokenHash),
		index('tenant_invitations_phone_idx').on(table.phone)
	]
);

export const referralCodes = pgTable(
	'referral_codes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		code: text('code').notNull().unique('referral_codes_code_key'),
		ownerUserId: uuid('owner_user_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		role: portalRole('role').default('landlord').notNull(),
		isActive: boolean('is_active').default(true).notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }),
		maxUses: integer('max_uses'),
		...timestamps
	},
	(table) => [
		index('referral_codes_owner_idx').on(table.ownerUserId),
		check('referral_codes_max_uses_check', sql`${table.maxUses} is null or ${table.maxUses} > 0`),
		check('referral_codes_role_check', sql`${table.role}::text <> 'super_admin'`)
	]
);

export const referrals = pgTable(
	'referrals',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		referrerId: uuid('referrer_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		referredPhone: text('referred_phone').notNull(),
		referredUserId: uuid('referred_user_id').references(() => neonAuthUsers.id, {
			onDelete: 'set null'
		}),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		claimedAt: timestamp('claimed_at', { withTimezone: true })
	},
	(table) => [
		index('referrals_referrer_idx').on(table.referrerId),
		uniqueIndex('referrals_referred_phone_uidx').on(table.referredPhone),
		uniqueIndex('referrals_referred_user_uidx')
			.on(table.referredUserId)
			.where(sql`${table.referredUserId} is not null`)
	]
);

export const otpCodes = pgTable(
	'otp_codes',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		phone: text('phone').notNull(),
		codeHash: text('code_hash').notNull(),
		type: text('type').default('login').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		used: boolean('used').default(false).notNull(),
		attemptsLeft: integer('attempts_left').default(3).notNull(),
		userId: uuid('user_id').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('otp_codes_phone_idx').on(table.phone),
		index('otp_codes_expires_idx').on(table.expiresAt, table.used),
		check(
			'otp_codes_phone_check',
			sql`length(replace(replace(replace(${table.phone}, '+', ''), '-', ''), ' ', '')) between 8 and 15`
		),
		check('otp_codes_attempts_left_check', sql`${table.attemptsLeft} >= 0`)
	]
);

export const paymentQrConfigs = pgTable(
	'payment_qr_configs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'cascade' }),
		provider: text('provider').notNull(),
		accountName: text('account_name').notNull(),
		qrPayload: text('qr_payload').notNull(),
		isActive: boolean('is_active').default(true).notNull(),
		...timestamps
	},
	(table) => [index('payment_qr_organization_idx').on(table.organizationId)]
);

export const rentCharges = pgTable(
	'rent_charges',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		tenancyId: uuid('tenancy_id')
			.notNull()
			.references(() => tenancies.id, { onDelete: 'cascade' }),
		period: date('period').notNull(),
		dueDate: date('due_date').notNull(),
		rentAmount: numeric('rent_amount', { precision: 12, scale: 2 }).notNull(),
		adjustments: numeric('adjustments', { precision: 12, scale: 2 }).default('0').notNull(),
		lateFee: numeric('late_fee', { precision: 12, scale: 2 }).default('0').notNull(),
		totalDue: numeric('total_due', { precision: 12, scale: 2 }).notNull(),
		amountPaid: numeric('amount_paid', { precision: 12, scale: 2 }).default('0').notNull(),
		status: chargeStatus('status').default('pending').notNull(),
		...timestamps
	},
	(table) => [
		uniqueIndex('rent_charges_tenancy_period_uidx').on(table.tenancyId, table.period),
		index('rent_charges_due_status_idx').on(table.dueDate, table.status)
	]
);

export const paymentDeclarations = pgTable(
	'payment_declarations',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		tenancyId: uuid('tenancy_id')
			.notNull()
			.references(() => tenancies.id, { onDelete: 'cascade' }),
		declaredBy: uuid('declared_by')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'restrict' }),
		amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
		paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
		method: text('method').notNull(),
		reference: text('reference'),
		receiptUrl: text('receipt_url'),
		status: paymentStatus('status').default('pending').notNull(),
		reviewedBy: uuid('reviewed_by').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
		reviewNote: text('review_note'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('payment_declarations_tenancy_idx').on(table.tenancyId),
		index('payment_declarations_status_idx').on(table.status)
	]
);

export const paymentAllocations = pgTable(
	'payment_allocations',
	{
		paymentId: uuid('payment_id')
			.notNull()
			.references(() => paymentDeclarations.id, { onDelete: 'cascade' }),
		chargeId: uuid('charge_id')
			.notNull()
			.references(() => rentCharges.id, { onDelete: 'cascade' }),
		amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [primaryKey({ columns: [table.paymentId, table.chargeId] })]
);

export const paymentActivity = pgTable(
	'payment_activity',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		paymentId: uuid('payment_id')
			.notNull()
			.references(() => paymentDeclarations.id, { onDelete: 'cascade' }),
		actorUserId: uuid('actor_user_id').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		action: text('action').notNull(),
		details: jsonb('details').$type<Record<string, unknown>>().default({}).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('payment_activity_payment_idx').on(table.paymentId)]
);

export const expenses = pgTable(
	'expenses',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
		unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
		category: text('category').notNull(),
		amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
		incurredOn: date('incurred_on').notNull(),
		vendor: text('vendor'),
		description: text('description').notNull(),
		receiptUrl: text('receipt_url'),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'restrict' }),
		...timestamps
	},
	(table) => [
		index('expenses_organization_date_idx').on(table.organizationId, table.incurredOn),
		index('expenses_property_idx').on(table.propertyId)
	]
);

export const maintenanceReports = pgTable(
	'maintenance_reports',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => neonAuthOrganizations.id, { onDelete: 'cascade' }),
		propertyId: uuid('property_id')
			.notNull()
			.references(() => properties.id, { onDelete: 'cascade' }),
		unitId: uuid('unit_id').references(() => units.id, { onDelete: 'set null' }),
		tenancyId: uuid('tenancy_id').references(() => tenancies.id, { onDelete: 'set null' }),
		reportedBy: uuid('reported_by')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'restrict' }),
		type: text('type').default('maintenance').notNull(),
		priority: text('priority').default('normal').notNull(),
		status: maintenanceStatus('status').default('open').notNull(),
		title: text('title').notNull(),
		description: text('description').notNull(),
		estimatedCost: numeric('estimated_cost', { precision: 12, scale: 2 }),
		actualCost: numeric('actual_cost', { precision: 12, scale: 2 }),
		assignedTo: text('assigned_to'),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		...timestamps
	},
	(table) => [
		index('maintenance_organization_status_idx').on(table.organizationId, table.status),
		index('maintenance_tenancy_idx').on(table.tenancyId)
	]
);

export const maintenanceAttachments = pgTable(
	'maintenance_attachments',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		reportId: uuid('report_id')
			.notNull()
			.references(() => maintenanceReports.id, { onDelete: 'cascade' }),
		uploadedBy: uuid('uploaded_by')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'restrict' }),
		fileUrl: text('file_url').notNull(),
		fileName: text('file_name').notNull(),
		mimeType: text('mime_type'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('maintenance_attachments_report_idx').on(table.reportId)]
);

export const issueActivity = pgTable(
	'issue_activity',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		reportId: uuid('report_id')
			.notNull()
			.references(() => maintenanceReports.id, { onDelete: 'cascade' }),
		actorUserId: uuid('actor_user_id').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		action: text('action').notNull(),
		details: jsonb('details').$type<Record<string, unknown>>().default({}).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('issue_activity_report_idx').on(table.reportId)]
);

export const notificationPreferences = pgTable('notification_preferences', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
	emailEnabled: boolean('email_enabled').default(true).notNull(),
	whatsappEnabled: boolean('whatsapp_enabled').default(false).notNull(),
	whatsappNumber: text('whatsapp_number'),
	whatsappConsentAt: timestamp('whatsapp_consent_at', { withTimezone: true }),
	...timestamps
});

export const notificationQueue = pgTable(
	'notification_queue',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => neonAuthUsers.id, { onDelete: 'cascade' }),
		channel: text('channel').notNull(),
		template: text('template').notNull(),
		payload: jsonb('payload').$type<Record<string, unknown>>().default({}).notNull(),
		status: notificationStatus('status').default('queued').notNull(),
		scheduledFor: timestamp('scheduled_for', { withTimezone: true }).defaultNow().notNull(),
		attempts: integer('attempts').default(0).notNull(),
		lastError: text('last_error'),
		sentAt: timestamp('sent_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [index('notification_queue_dispatch_idx').on(table.status, table.scheduledFor)]
);

export const jobRuns = pgTable(
	'job_runs',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		jobName: text('job_name').notNull(),
		idempotencyKey: text('idempotency_key').notNull(),
		status: text('status').notNull(),
		summary: jsonb('summary').$type<Record<string, unknown>>().default({}).notNull(),
		startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
		finishedAt: timestamp('finished_at', { withTimezone: true })
	},
	(table) => [uniqueIndex('job_runs_idempotency_uidx').on(table.jobName, table.idempotencyKey)]
);

export const auditEvents = pgTable(
	'audit_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		organizationId: uuid('organization_id').references(() => neonAuthOrganizations.id, {
			onDelete: 'set null'
		}),
		actorUserId: uuid('actor_user_id').references(() => neonAuthUsers.id, { onDelete: 'set null' }),
		action: text('action').notNull(),
		entityType: text('entity_type').notNull(),
		entityId: text('entity_id').notNull(),
		metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('audit_events_org_created_idx').on(table.organizationId, table.createdAt),
		index('audit_events_entity_idx').on(table.entityType, table.entityId)
	]
);
