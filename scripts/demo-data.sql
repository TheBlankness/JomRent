\set ON_ERROR_STOP on
-- Opt-in demonstration data. Supply existing Neon Auth IDs:
-- psql "$CONNECTION_STRING" -v organization_id='...' -v tenant_user_id='...' -f scripts/demo-data.sql
BEGIN;
WITH target_property AS (
	INSERT INTO properties (organization_id,name,address_line_1,city,state,postcode)
	SELECT :'organization_id'::uuid,'JomRent Demo Residence','88 Jalan Example','Kuala Lumpur','Kuala Lumpur','50000'
	WHERE EXISTS (SELECT 1 FROM landlord_organizations WHERE organization_id=:'organization_id'::uuid)
		AND NOT EXISTS (SELECT 1 FROM properties WHERE organization_id=:'organization_id'::uuid AND name='JomRent Demo Residence')
	RETURNING id
), property_row AS (
	SELECT id FROM target_property UNION ALL SELECT id FROM properties WHERE organization_id=:'organization_id'::uuid AND name='JomRent Demo Residence' LIMIT 1
), target_unit AS (
	INSERT INTO units (property_id,label,bedrooms,bathrooms,monthly_rent,security_deposit,status)
	SELECT id,'A-01',2,2,1800,3600,'vacant' FROM property_row
	WHERE NOT EXISTS (SELECT 1 FROM units WHERE property_id=(SELECT id FROM property_row) AND label='A-01')
	RETURNING id
), unit_row AS (
	SELECT id FROM target_unit UNION ALL SELECT id FROM units WHERE property_id=(SELECT id FROM property_row) AND label='A-01' LIMIT 1
), target_tenancy AS (
	INSERT INTO tenancies (organization_id,unit_id,start_date,monthly_rent,security_deposit,due_day,grace_days,late_fee_type,late_fee_value,status)
	SELECT :'organization_id'::uuid,id,date_trunc('month',current_date)::date,1800,3600,1,3,'fixed',50,'active' FROM unit_row
	WHERE EXISTS (SELECT 1 FROM neon_auth."user" WHERE id=:'tenant_user_id'::uuid)
		AND NOT EXISTS (SELECT 1 FROM tenancies WHERE unit_id=(SELECT id FROM unit_row) AND status='active')
	RETURNING id
), tenancy_row AS (
	SELECT id FROM target_tenancy UNION ALL SELECT id FROM tenancies WHERE unit_id=(SELECT id FROM unit_row) AND status='active' LIMIT 1
)
INSERT INTO tenancy_members (tenancy_id,user_id)
SELECT id,:'tenant_user_id'::uuid FROM tenancy_row
WHERE EXISTS (SELECT 1 FROM neon_auth."user" WHERE id=:'tenant_user_id'::uuid)
ON CONFLICT DO NOTHING;
INSERT INTO user_roles (user_id,role) SELECT :'tenant_user_id'::uuid,'tenant' WHERE EXISTS (SELECT 1 FROM neon_auth."user" WHERE id=:'tenant_user_id'::uuid) ON CONFLICT DO NOTHING;
UPDATE units SET status='occupied',updated_at=now() WHERE id IN (SELECT unit_id FROM tenancies WHERE organization_id=:'organization_id'::uuid AND status='active');
COMMIT;
SELECT p.name,u.label,t.status FROM properties p JOIN units u ON u.property_id=p.id LEFT JOIN tenancies t ON t.unit_id=u.id AND t.status='active' WHERE p.organization_id=:'organization_id'::uuid AND p.name='JomRent Demo Residence';
