-- Migration: Add referral system tables for invite-only sign-up
-- Run after schema.ts has been updated with referralCodes and referrals tables
-- Generated via: yarn db:generate (after updating schema)

CREATE TABLE "referral_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL UNIQUE,
	"owner_user_id" uuid NOT NULL REFERENCES neon_auth.user(id) ON DELETE CASCADE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "referral_codes_owner_idx" ON "referral_codes" ("owner_user_id");--> statement-breakpoint

CREATE TABLE "referrals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referrer_id" uuid NOT NULL REFERENCES neon_auth.user(id) ON DELETE CASCADE,
	"referred_email" text NOT NULL,
	"referred_user_id" uuid REFERENCES neon_auth.user(id) ON DELETE SET NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"claimed_at" timestamp with time zone
);

CREATE INDEX "referrals_referrer_idx" ON "referrals" ("referrer_id");--> statement-breakpoint

CREATE INDEX "referrals_referred_email_idx" ON "referrals" ("referred_email");

-- Optional: Add referral tracking to user_profiles (not in original schema but useful)
ALTER TABLE "user_profiles" 
ADD COLUMN IF NOT EXISTS "referred_by" uuid REFERENCES neon_auth.user(id) ON DELETE SET NULL;
