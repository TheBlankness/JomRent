DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'tenant_invitations' AND column_name = 'email'
	) AND NOT EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'tenant_invitations' AND column_name = 'phone'
	) THEN
		ALTER TABLE "tenant_invitations" RENAME COLUMN "email" TO "phone";
	END IF;
END $$;
--> statement-breakpoint
DROP INDEX IF EXISTS "tenant_invitations_email_idx";
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD COLUMN IF NOT EXISTS "role" "jomrent_portal_role" DEFAULT 'landlord' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_invitations_phone_idx" ON "tenant_invitations" USING btree ("phone");
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referral_codes_role_check'
	) THEN
		ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_role_check"
			CHECK ("role"::text <> 'super_admin');
	END IF;
END $$;
