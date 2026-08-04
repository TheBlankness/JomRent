# JomRent Referral System Guide

## Overview

The referral system enables invite-only sign-ups for JomRent, ensuring quality user onboarding while maintaining a growth loop where existing landlords can invite others.

## Core Features

✅ **Invite-Only Registration** - New users must provide a valid referral code  
✅ **Code Generation** - Each landlord gets a unique 8-character code (e.g., `JOM-ABC123`)  
✅ **Automatic Linking** - Referred users automatically linked to referrer  
✅ **Statistics Dashboard** - Landlords can see how many people they've invited  

## Files Modified/Created

### Database Layer
- `/src/lib/server/db/schema.ts` - Added `referralCodes` and `referrals` tables
- `/drizzle/0002_referral_tables.sql` - Migration SQL (run after schema update)

### Server Business Logic
- `/src/lib/server/referrals.ts` - Core referral utilities:
  - `createUserReferralCode()` - Generate code for user
  - `validateReferralCode()` - Check if code exists and is valid
  - `recordReferralUse()` - Log new referral at sign-up
  - `getUserReferralStats()` - Get invitation statistics

### API Routes
- `/src/routes/api/referral/+server.ts` - Main referral endpoints:
  - `POST /api/referral?action=validate` - Validate a code during sign-up
  - `POST /api/referral?action=generate` - Generate or retrieve user's code
  - `GET /api/referral?action=my-code` - Get your own code + share link
  - `GET /api/referral?action=stats` - Get referral statistics

## Implementation Steps

### 1. Prerequisites

Ensure you have:
- Access to Neon database credentials (CONNECTION_STRING)
- Local development environment running (`yarn dev`)
- Database already migrated with initial schema (0000 and 0001 migrations applied)

### 2. Apply the Migration

```bash
# First, generate migration from schema changes
cd /path/to/JomRent
yarn db:generate

# Review generated SQL in drizzle/ directory
cat drizzle/0002_referral_tables.sql  # or review if auto-generated

# Apply migration to Neon database
yarn db:migrate
```

**Important:** Always review the migration before applying! Check that column names, types, and constraints match your needs.

### 3. Modify Sign-Up Flow (TODO - See below)

The referral validation is now in place API-side, but you need to integrate it into your sign-up page:

#### File to Edit:
`src/routes/(auth)/sign-up/+page.svelte` or similar

#### Changes Required:
1. Add referral code input field (required)
2. Auto-fill from URL params: `/auth/sign-up?ref=JOM-ABC123`
3. Validate on blur via `POST /api/referval?action=validate&code=<code>`
4. Reject form submission if invalid/expired
5. Include validated code in sign-up payload

**Example snippet to integrate:**

```svelte
<!-- In signup page script -->
<script>
  import { page } from '$app/stores';
  
  let referralCode = $state('');
  let validationStatus: 'idle' | 'validating' | 'valid' | 'invalid' = 'idle';
  
  // Auto-validate if provided in URL
  $page.url.searchParams.get('ref') && validateReferral();
  
  async function validateReferral() {
    if (!referralCode) return;
    
    const res = await fetch('/api/referral', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        action: 'validate',
        code: referralCode 
      })
    });
    
    const data = await res.json();
    validationStatus = data.valid ? 'valid' : 'invalid';
  }
  
  // In your form submit handler
  function handleSubmit() {
    if (validationStatus !== 'valid' || !referralCode) {
      return fail({ error: 'Valid referral code required' });
    }
    
    // Your existing sign-up logic...
    await signUpAction(email, password, { referralCode });
  }
</script>

<!-- In your form JSX -->
<div class="form-group">
  <label for="referral">Referral Code *</label>
  <input
    id="referral"
    type="text"
    bind:value={referralCode}
    placeholder="Enter code from landlord (e.g., JOM-ABC123)"
    required={true}
    on:blur={validateReferral}
    disabled={validationStatus === 'valid'}
  />
  
  {#if validationStatus === 'invalid'}
    <p class="error">Invalid referral code. Please check your spelling or ask your landlord for their code.</p>
  {:else if validationStatus === 'valid'}
    <p class="success">✓ Code verified!</p>
  {/if}
</div>
```

### 4. Add Referral Dashboard Section (TODO)

Create a section in the landlord dashboard showing:
- Their referral code
- Share link (`https://jomrent.jomcloud.com/auth/sign-up?ref=JOM-XYZ`)  
- Statistics: total referred, pending claims, active sign-ups

**Suggested location:** `src/routes/app/landlord/+page.svelte` or new route `/app/referrals`

### 5. Enable Code Auto-Generation for Existing Users (Optional)

For existing landlords before the referral system was added, you'll need to generate codes on-demand:

```typescript
// Run this once when a landlord first logs in after deploying this feature:
if (!await getUserReferralCode(currentUser.id)) {
  await createUserReferralCode(currentUser.id); // Auto-generates random code like JOM-ABC123
}
```

Or do it via an API call when they first visit the referral section.

## API Usage Examples

### Validate a Code (During Sign-Up)

**Request:**
```http
POST /api/referral
Content-Type: application/json

{ "action": "validate", "code": "JOM-ABC123" }
```

**Success Response (200):**
```json
{
  "valid": true,
  "referrerId": "uuid-of-owner",
  "code": "JOM-ABC123",
  "message": "Referral code verified successfully!"
}
```

**Error Response (400):**
```json
{ 
  "valid": false,
  "error": "Invalid referral code. Please check and try again."
}
```

### Get Your Own Code (For Landlord Dashboard)

**Request:**
```http
GET /api/referral?action=my-code
Authorization: Bearer <logged-in-users-auth>
```

**Response:**
```json
{
  "success": true,
  "code": "JOM-XYZ789",
  "signupUrl": "https://jomrent.jomcloud.com/auth/sign-up?ref=JOM-XYZ789"
}
```

### Get Referral Statistics

**Request:**
```http
GET /api/referral/stats
Authorization: Bearer <logged-in-users-auth>
```

**Response:**
```json
{
  "totalReferred": 3,
  "activeReferred": 2
}
```

## Database Schema Reference

### `referral_codes` Table

| Column | Type | Description |
|--------|------|-------------|
| id | UUID (PK) | Internal ID |
| code | TEXT | User-facing code like "JOM-ABC123" |
| owner_user_id | UUID (FK → neon_auth.user.id) | The landlord who owns this code |
| created_at | TIMESTAMP | When generated |

### `referrals` Table

| Column | Type | Description |
|--------|------|-------------|
| id | UUID (PK) | Internal ID |
| referrer_id | UUID (FK → neon_auth.user.id) | The landlord who shared the code |
| referred_email | TEXT | Email of invited person |
| referred_user_id | UUID (FK, nullable) | Filled after they sign up |
| created_at | TIMESTAMP | When invitation was sent |
| claimed_at | TIMESTAMP (nullable) | When user completed signup |

## Next Steps

1. ✅ Database schema & migration applied  
2. ⏳ Sign-up flow modified to require referral code  
3. ⏳ Landlord dashboard section showing referral code & stats  
4. ⏳ Email/WhatsApp invite templates for sharing codes  
5. ⏳ Testing: Validate edge cases (expired, already used, invalid format)  

## Security Notes

- **Code Uniqueness:** Enforced at DB level via UNIQUE constraint on `code`
- **Cascade Deletes:** If a landlord account is deleted, their referral codes are also removed
- **Server-Side Validation:** Even if frontend is bypassed, API enforces valid code requirement
- **Idempotency:** Can't double-register the same email for same referrer

## Fallback: Emergency Admin Override (For Testing)

During development/testing, you may want to allow sign-ups without a referral. Add temporary bypass:

```typescript
// In signup handler temporarily...
if (process.env.NODE_ENV !== 'production' && !referralCode) {
  console.warn('⚠️ DEV MODE: Signing up without referral code');
  // Proceed with signup
} else if (!referralCode) {
  return fail(400, { error: 'Referral code required' });
}
```

**REMEMBER to remove this before production!**

---

## Troubleshooting

### "Invalid Referral Code" Error (But Code Exists!)
- ✓ Ensure uppercase letters and correct format: `JOM-XXXXXX`  
- ✓ Check database - run `SELECT * FROM referral_codes WHERE code = 'ABC';` via psql  
- ✓ Verify neon_auth.user ID is valid foreign key relation

### Migration Fails with "Relation Already Exists"
- You may have already applied this migration. Run: `SELECT 1 FROM referral_codes LIMIT 1;` to check

### Cannot See Referral Code in Dashboard
- Make sure code was generated: `SELECT * FROM referral_codes WHERE owner_user_id = '<user-id>';`  
- If empty, run `createOrGetReferralCode(user.id)` via API or manually insert
