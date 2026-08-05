-- Migration: Add otp_codes table for WhatsApp OTP authentication
-- Run after schema.ts has been updated with otpCodes table
-- Generated via: yarn db:generate (after updating schema)

CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL, -- Normalized phone number (international format, no + or spaces)
	"code_hash" text NOT NULL, -- SHA-256 hash of OTP code (NEVER store plain codes)
	"type" text NOT NULL DEFAULT 'login', -- 'login', 'signup', 'verify'
	"expires_at" timestamp with time zone NOT NULL, -- Code expiration time (10 minutes)
	"used" boolean NOT NULL DEFAULT false, -- Whether code has been successfully verified
	"attempts_left" integer NOT NULL DEFAULT 3, -- Failed verification attempts remaining
	"user_id" uuid REFERENCES neon_auth."user"(id) ON DELETE SET NULL, -- Link to user if account exists

	-- Index for efficient phone lookups during verify
	CONSTRAINT "otp_codes_phone_check" CHECK (length(replace(replace(replace(phone, '+', ''), '-', ''), ' ', '')) BETWEEN 8 AND 15),
	
	created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "otp_codes_phone_idx" ON "otp_codes" ("phone");
CREATE INDEX "otp_codes_expires_idx" ON "otp_codes" ("expires_at", "used");

-- Optional: Add phone column to user_profiles if not present (for storing verified phone)
ALTER TABLE "user_profiles" 
ADD COLUMN IF NOT EXISTS "phone_verified" boolean DEFAULT false;

-- Note: Phone number itself in user_profiles already exists
