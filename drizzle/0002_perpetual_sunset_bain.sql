ALTER TYPE "public"."jomrent_portal_role" ADD VALUE IF NOT EXISTS 'super_admin';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"code_hash" text NOT NULL,
	"type" text DEFAULT 'login' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"attempts_left" integer DEFAULT 3 NOT NULL,
	"user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "otp_codes_phone_check" CHECK (length(replace(replace(replace("otp_codes"."phone", '+', ''), '-', ''), ' ', '')) between 8 and 15),
	CONSTRAINT "otp_codes_attempts_left_check" CHECK ("otp_codes"."attempts_left" >= 0),
	CONSTRAINT "otp_codes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE set null
);
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'otp_codes_user_id_fkey'
	) AND NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'otp_codes_user_id_user_id_fk'
	) THEN
		ALTER TABLE "otp_codes" RENAME CONSTRAINT "otp_codes_user_id_fkey" TO "otp_codes_user_id_user_id_fk";
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'otp_codes_user_id_user_id_fk'
	) THEN
		ALTER TABLE "otp_codes" ADD CONSTRAINT "otp_codes_user_id_user_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "neon_auth"."user"("id") ON DELETE set null;
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'otp_codes_attempts_left_check'
	) THEN
		ALTER TABLE "otp_codes" ADD CONSTRAINT "otp_codes_attempts_left_check"
			CHECK ("attempts_left" >= 0);
	END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "otp_codes_phone_idx" ON "otp_codes" USING btree ("phone");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "otp_codes_expires_idx" ON "otp_codes" USING btree ("expires_at", "used");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "referral_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"expires_at" timestamp with time zone,
	"max_uses" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "referral_codes_code_key" UNIQUE("code"),
	CONSTRAINT "referral_codes_max_uses_check" CHECK ("max_uses" is null or "max_uses" > 0),
	CONSTRAINT "referral_codes_owner_user_id_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "neon_auth"."user"("id") ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD COLUMN IF NOT EXISTS "max_uses" integer;
--> statement-breakpoint
ALTER TABLE "referral_codes" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referral_codes_owner_user_id_fkey'
	) AND NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referral_codes_owner_user_id_user_id_fk'
	) THEN
		ALTER TABLE "referral_codes" RENAME CONSTRAINT "referral_codes_owner_user_id_fkey" TO "referral_codes_owner_user_id_user_id_fk";
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referral_codes_owner_user_id_user_id_fk'
	) THEN
		ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_owner_user_id_user_id_fk"
			FOREIGN KEY ("owner_user_id") REFERENCES "neon_auth"."user"("id") ON DELETE cascade;
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referral_codes_max_uses_check'
	) THEN
		ALTER TABLE "referral_codes" ADD CONSTRAINT "referral_codes_max_uses_check"
			CHECK ("max_uses" is null or "max_uses" > 0);
	END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referral_codes_code_key" ON "referral_codes" USING btree ("code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "referral_codes_owner_idx" ON "referral_codes" USING btree ("owner_user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "referrals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referrer_id" uuid NOT NULL,
	"referred_phone" text NOT NULL,
	"referred_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"claimed_at" timestamp with time zone,
	CONSTRAINT "referrals_referrer_id_user_id_fk" FOREIGN KEY ("referrer_id") REFERENCES "neon_auth"."user"("id") ON DELETE cascade,
	CONSTRAINT "referrals_referred_user_id_user_id_fk" FOREIGN KEY ("referred_user_id") REFERENCES "neon_auth"."user"("id") ON DELETE set null
);
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'referrals' AND column_name = 'referred_email'
	) AND NOT EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'referrals' AND column_name = 'referred_phone'
	) THEN
		ALTER TABLE "referrals" RENAME COLUMN "referred_email" TO "referred_phone";
	END IF;
	IF EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referrals_referrer_id_fkey'
	) AND NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referrals_referrer_id_user_id_fk'
	) THEN
		ALTER TABLE "referrals" RENAME CONSTRAINT "referrals_referrer_id_fkey" TO "referrals_referrer_id_user_id_fk";
	END IF;
	IF EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referrals_referred_user_id_fkey'
	) AND NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'referrals_referred_user_id_user_id_fk'
	) THEN
		ALTER TABLE "referrals" RENAME CONSTRAINT "referrals_referred_user_id_fkey" TO "referrals_referred_user_id_user_id_fk";
	END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "referrals_referrer_idx" ON "referrals" USING btree ("referrer_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_referred_phone_uidx" ON "referrals" USING btree ("referred_phone");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "referrals_referred_user_uidx" ON "referrals" USING btree ("referred_user_id") WHERE "referred_user_id" is not null;
--> statement-breakpoint
DROP INDEX IF EXISTS "referrals_referred_email_idx";
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "phone_verified" boolean DEFAULT false;
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "referred_by" uuid;
--> statement-breakpoint
UPDATE "user_profiles" SET "phone_verified" = false WHERE "phone_verified" IS NULL;
--> statement-breakpoint
ALTER TABLE "user_profiles" ALTER COLUMN "phone_verified" SET DEFAULT false;
--> statement-breakpoint
ALTER TABLE "user_profiles" ALTER COLUMN "phone_verified" SET NOT NULL;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_referred_by_fkey'
	) AND NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_referred_by_user_id_fk'
	) THEN
		ALTER TABLE "user_profiles" RENAME CONSTRAINT "user_profiles_referred_by_fkey" TO "user_profiles_referred_by_user_id_fk";
	END IF;
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_referred_by_user_id_fk'
	) THEN
		ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_referred_by_user_id_fk"
			FOREIGN KEY ("referred_by") REFERENCES "neon_auth"."user"("id") ON DELETE set null;
	END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "user_profiles_phone_uidx" ON "user_profiles" USING btree ("phone");
--> statement-breakpoint
ALTER TABLE "payment_qr_configs" ALTER COLUMN "qr_payload" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "payment_qr_configs" DROP COLUMN IF EXISTS "qr_image_url";
