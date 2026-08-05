# WhatsApp OTP Authentication Guide

## Overview
JomRent now supports **phone-first authentication** using WhatsApp OTP codes, eliminating traditional email/password sign-ups. This aligns with Malaysian user preferences where WhatsApp is the dominant communication channel.

## Core Features ✅

- 📱 **Phone-only login**: No email required for sign-up or login  
- 🔐 **WhatsApp OTP delivery**: 6-digit codes sent instantly via WAHA  
- ⏱️ **Automatic expiration**: Codes expire after 10 minutes  
- 🔢 **Attempt limiting**: Max 3 verification attempts per code  
- 🔄 **Single-use codes**: Each code becomes invalid after first use  
- 🧹 **Auto-cleanup**: Expired codes automatically purged periodically  

## New Architecture

### Database Schema
**Table: `otp_codes`** (new)
```sql
CREATE TABLE otp_codes (
  id UUID PRIMARY KEY,
  phone TEXT NOT NULL,        -- Normalized international format
  code_hash TEXT NOT NULL,    -- SHA-256 hash (never plain text!)
  type TEXT DEFAULT 'login',  -- 'login' | 'signup' | 'verify'
  expires_at TIMESTAMP,       -- 10 minutes after generation
  used BOOLEAN DEFAULT false, -- Single-use only
  attempts_left INT DEFAULT 3,-- Failed attempt counter
  
  created_at TIMESTAMP DEFAULT now()
)
```

**Key Changes:**
- `user_profiles.phone` is now **required** field (was optional)  
- Added `user_profiles.phone_verified` flag  
- All auth flows now use phone + OTP instead of email + password  

### Server Utilities (`src/lib/server/otp.ts`)
| Function | Purpose | Use Case |
|----------|---------|----------|
| `generateOTP()` | Generates random 6-digit code | Internal (never exposed) |
| `createOTP(phone, type)` | Creates OTP record, sends via WhatsApp | Request OTP endpoint |
| `verifyOTP(phone, code)` | Validates code against hash, marks used | Verify OTP endpoint |
| `sendWhatsAppOTP(phone, code)` | Delivers message via WAHA | Internal use only |
| `cleanupExpiredOTPs()` | Deletes expired codes from DB | Cron job (run every 5min) |

### API Endpoints

#### 1. **POST `/api/auth/request-otp`**
Request new OTP delivery to phone

**Request:**
```json
{ "phone": "+60123456789", "type": "login" }
```

**Success Response (200):**
```json
{ 
  "success": true, 
  "message": "OTP sent successfully to your WhatsApp!",
  "testCode": "123456" // Only in dev mode for signup type
}
```

**Error Response (400):**
```json
{ "error": "Valid phone number is required (e.g., +60123456789 or 012-345-6789)" }
```

#### 2. **POST `/api/auth/verify-otp`**
Verify OTP code and complete authentication

**Request:**
```json
{ "phone": "+60123456789", "code": "123456", "type": "login" }
```

**Success Response (200):**
```json
{ 
  "success": true, 
  "message": "Phone verified successfully!",
  "userId": "uuid-of-user-or-null-for-new-signups"
}
```

**Error Response (400):**
```json
{ "error": "Invalid or expired code. Please request a new one." }
```

## Configuration

### Environment Variables Required
Copy from `.env.example`:
```bash
# WhatsApp delivery via WAHA:
WAHA_API_KEY=your-waha-api-key
WAHA_API_URL=https://whatsapp.jomcloud.com  # or your WAHA instance URL  
WAHA_SESSION=Renako                         # Session name in WAHA

# (Optional) If using Neon Auth phone support:
NEON_AUTH_PHONE_ENABLED=true
```

**Note:** Remove the test mode (`testCode` return value) before production!

## Usage Flow

### **Login Flow (Existing Users)**

1. User enters phone number: `012-345-6789`  
2. App calls `POST /api/auth/request-otp`:
   ```js
   await fetch('/api/auth/request-otp', {
     method: 'POST',
     body: JSON.stringify({ phone: '012-345-6789', type: 'login' })
   });
   ```

3. WAHA sends WhatsApp message:  
   > *Kod OTP JomRent anda: 123456*  
   > *Kod ini sah selama 10 minit. Jangan kongsi dengan sesiapa.*  

4. User enters code in app, triggers `POST /api/auth/verify-otp`:
   ```js
   const result = await fetch('/api/auth/verify-otp', {
     method: 'POST',
     body: JSON.stringify({ phone: '012-345-6789', code: '123456', type: 'login' })
   });
   ```

5. **On success:** App receives `userId` and creates auth session  
6. **On failure:** Show "Invalid or expired code" → Prompt to resend  

### **Signup Flow (New Users)**

Similar to login, but with additional step after verification:

1. Same steps 1-4 as above with `type: 'signup'`  
2. After successful verification:
   - App prompts for display name  
   - If phone exists in Neon Auth → link to existing account  
   - Create new user + organization if first time using JomRent  

## Security Features

| Feature | Implementation | Protection Against |
|---------|---------------|-------------------|
| **Hash-only storage** | SHA-256 (in DB) | Database leaks, insider threats |
| **Short expiration** | 10 minutes | Stolen codes from messages |
| **Single-use** | `used` flag + deletes unused copies | Replay attacks |
| **Attempt limit** | Max 3 failures per code | Brute-force guessing |
| **Rate limiting (not yet)** | Should add to API endpoints | SMS flooding, DoS |

### ⚠️ Security Warning  
- The `testCode` returned in dev mode **MUST be removed before production**  
- Add rate limiting on `/request-otp` endpoint to prevent spam attacks  
- Consider adding phone number verification for suspicious IPs  

## Migration Path (Email → Phone Auth)

Since JomRent currently uses email+password auth, here's how to migrate:

### Phase 1: Parallel Run
- Keep existing email/login flow operational  
- Add new WhatsApp OTP sign-up pages alongside old ones  
- Existing users can **opt-in** to phone by adding their number  

### Phase 2: Hybrid Auth
- Users can login with email **OR** phone (phone preferred)  
- New accounts created only via phone OTP  
- Email becomes optional for notifications only  

### Phase 3: Phone Only
- Deprecate email+password endpoint eventually  
- Require all users to verify WhatsApp number  
- Use email only for non-login notifications (optional)  

## Frontend Integration Example

Here's a simple Svelte component for sign-up/login forms:

```svelte
<script>
import { onMount } from 'svelte';

let phone = $state('');
let otpCode = $state('');
let step = $state(1); // 1 = enter phone, 2 = enter code  
let error = $state('');
let loading = $state(false);

async function requestOTP() {
  if (phone.length < 8) return;

  loading = true;
  try {
    const res = await fetch('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, type: 'login' })
    });
    
    const data = await res.json();
    
    if (data.success) {
      step = 2; // Move to OTP entry screen
    } else {
      error = data.error;
    }
  } catch (err) {
    error = 'Failed to send code. Please try again.';
  } finally {
    loading = false;
  }
}

async function verifyOTP() {
  if (otpCode.length !== 6) return;

  loading = true;
  try {
    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, code: otpCode, type: 'login' })
    });
    
    const data = await res.json();
    
    if (data.success) {
      // Success! Redirect to dashboard with userId=data.userId
      window.location.href = '/app/landlord';
    } else {
      error = data.error;
    }
  } catch (err) {
    error = 'Failed to verify code. Please try again.';
  } finally {
    loading = false;
  }
}

// Auto-resend after 1 minute (optional UX improvement)
$effect(() => {
  if (step === 2) {
    const timer = setTimeout(async () => {
      await requestOTP(); // Resend code automatically
    }, 60000); // 60 seconds
    
    onCleanup(timer.clear);
  }
});
</script>

<div class="auth-form">
  <h2>Login with WhatsApp 📱</h2>
  
  {#if error}
    <div class="error">{error}</div>
  {/if}
  
  {#if step === 1}
    <!-- Step 1: Enter phone -->
    <label>Phone Number</label>
    <input 
      type="tel" 
      bind:value={phone}
      placeholder="+60123456789 or 012-345-6789"
    />
    
    <button disabled={!phone || phone.length < 8} on:click={requestOTP}>
      {loading ? 'Sending...' : 'Send OTP Code'}
    </button>
  
  {:else if step === 2}
    <!-- Step 2: Enter code -->
    <label>Enter 6-digit code sent to your WhatsApp</label>
    <input 
      type="tel"
      bind:value={otpCode}
      maxlength="6"
      pattern="\d{6}"
      placeholder="123456"
    />
    
    <button disabled={!otpCode || otpCode.length !== 6} on:click={verifyOTP}>
      {loading ? 'Verifying...' : 'Verify & Login'}
    </button>
    
    <button on:click={() => step = 1}>Change phone number</button>
    {#if !error}
      <small>Resend code in 60s...</small>
    {/if}
  {/if}
</div>

<style>
.error { color: #D9381E; padding: 12px; background: #ffe5e5; border-radius: 4px; }
label { display: block; font-weight: 600; margin-bottom: 8px; }
input { 
  width: 100%;
  padding: 12px 16px;
  border: 1.5px solid #ddd;
  border-radius: 8px;
  font-size: 16px;
  margin-bottom: 16px;
  box-sizing: border-box;
}
button { 
  width: 100%;
  padding: 14px;
  background: #FF3E00;
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
}
button:disabled { opacity: 0.5; }
</style>
```

## Testing in Development

### Manual Testing Steps

1. **Setup:** Add phone number to `.env` for test accounts (optional):
   ```bash
   TEST_PHONE_NUMBER="+60123456789"
   ```

2. **Request OTP flow:**  
   - Visit sign-up page → Enter valid Malaysian number  
   - Click "Send Code" button  
   - Check console for `⚠️ DEV MODE: OTP test code: XXXXXX`  
   - **OR** receive actual WhatsApp message if WAHA is configured

3. **Verify flow:**
   - Use the test code (or received SMS) in verification form  
   - Should see success → login redirect  

### Common Testing Issues

| Problem | Solution |
|---------|----------|
| Code never arrives via WhatsApp | Check `WAHA_API_KEY` is set + session exists |
| "Invalid phone number" error | Ensure 8-15 digits after removing all spaces/+/-( ) |
| Database inserts failing | Verify `otp_codes` table exists (run migration) |
| "Too many attempts" loop | Delete OTP for that phone: `DELETE FROM otp_codes WHERE phone = 'X';` |

## Production Checklist 🚀

Before merging and deploying:

- [ ] Remove all `testCode` returns in `/api/auth/request-otp/+server.ts`  
- [ ] Add rate limiting to both OTP endpoints (e.g., 3 requests/hour per IP)  
- [ ] Configure WAHA with production credentials  
- [ ] Test actual WhatsApp delivery on multiple Malaysian numbers  
- [ ] Set up monitoring for failed OTP sends (increase alert if >5% failure rate)  
- [ ] Delete the `verifyToken` logic from old email-based flows  
- [ ] Document in-user help text: **"How do I receive codes? Save my number as JomRent and wait for WhatsApp message"**

## Troubleshooting

### Issue: Codes not sending to WhatsApp

**Check:**
1. Is WAHA running? `curl $WAHA_API_URL/api/health`  
2. Is session active? Check WAHA dashboard → Sessions list  
3. Is phone number formatted correctly? Must be international (e.g., 6012... NOT 012...)  

### Issue: OTP always fails verification

**Common causes:**
- Typing spaces in code field (should be exactly 6 digits)  
- Waited >10 minutes after SMS sent → Request new one  
- Used same code twice in a row → Each is single-use only  

**Debug:**  
```sql
-- Check recent OTP codes for phone:
SELECT * FROM otp_codes 
WHERE phone = '60123456789' 
ORDER BY created_at DESC 
LIMIT 5;
-- Note: code_hash is hashed, you cannot reverse to see plain text!

-- Delete all pending codes (for testing):
DELETE FROM otp_codes WHERE phone = '60123456789';
```

### Issue: Users getting "Account doesn't exist" after signup

This happens when trying to verify `login` type for non-existent accounts.  
**Solution:** Check if account exists AFTER successful OTP verification, then prompt for signup vs login continuation based on user flow.

---

## Next Steps (Future Enhancements)

- [ ] **SMS fallback**: Send SMS via Twilio/Vonage as backup when WhatsApp fails  
- [ ] **Biometric unlock**: After first phone login, enable Face ID/Touch ID option  
- [ ] **Session persistence**: Remember this device for 30 days (don't request OTP again)  
- [ ] **Multi-device sync**: Allow same number to login from mobile + desktop simultaneously  

---

**Questions?** See the full system design in `/docs/SYSTEM_DESIGN.md` or reach out on the dev WhatsApp group!
