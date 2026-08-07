UPDATE "user_profiles"
SET "phone" = CASE
	WHEN "phone" ~ '^0[0-9]{8,14}$' THEN '+60' || substring("phone" FROM 2)
	WHEN "phone" ~ '^[1-9][0-9]{7,14}$' THEN '+' || "phone"
	ELSE "phone"
END
WHERE "phone" IS NOT NULL;
--> statement-breakpoint
UPDATE neon_auth."user" AS auth_user
SET "email" = substring(profile."phone" FROM 2) || '@phone.jomrent.invalid'
FROM "user_profiles" AS profile
WHERE profile."user_id" = auth_user."id"
	AND profile."phone" ~ '^\\+[1-9][0-9]{7,14}$'
	AND NOT EXISTS (
		SELECT 1
		FROM neon_auth."user" AS other_user
		WHERE other_user."id" <> auth_user."id"
			AND lower(other_user."email") = lower(substring(profile."phone" FROM 2) || '@phone.jomrent.invalid')
	);
