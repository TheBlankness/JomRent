<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import './phone-signup.css'; // Custom styles for OTP flow

	// Two-step form state
	let step = $state(1); // 1: Enter phone → 2: Enter OTP → 3: Display verification success
	let role = $state<'landlord' | 'tenant'>('landlord');
	let name = $state('');
	let phone = $state('');
	let otpCodeInput = $state('');
	let referralCode = $state('');
	
	// UI state
	let pending = $state(false);
	let message = $state('');
	let errorMessage = $state('');
	let resendTimer = $state(0);

	// Auto-fill referral code from URL param: /auth/sign-up?ref=JOM-ABC123
	const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
	if (searchParams?.has('ref')) {
		referralCode = searchParams.get('ref') || '';
	}

	// Countdown timer for resend OTP button
	function startResendTimer() {
		resendTimer = 60; // 60 seconds before allow resend
		const interval = setInterval(() => {
			if (resendTimer > 0) {
				resendTimer--;
			} else {
				clearInterval(interval);
			}
		}, 1000);
	}

	async function requestOTP() {
		message = '';
		errorMessage = '';

		if (!name || name.trim().length < 2) {
			errorMessage = 'Please enter your full name.';
			return;
		}

		// Validate phone: strip all non-digits, ensure 8-15 digits
		const normalizedPhone = phone.replace(/[^\d]/g, '');
		if (normalizedPhone.length < 8 || normalizedPhone.length > 15) {
			errorMessage = 'Please enter a valid phone number (8-15 digits). Example: +60123456789';
			return;
		}

		if (!referralCode || referralCode.trim().length < 6) {
			errorMessage = 'Referral code is required. Enter your landlord\'s invite code (e.g., JOM-ABC123).';
			return;
		}

		pending = true;

		try {
			const res = await fetch('/api/auth/request-otp', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ 
					phone: normalizedPhone, 
					type: 'signup',
					referralCode: referralCode.trim() // Send for validation
				})
			});

			const data = await res.json();

			if (!res.ok || !data.success) {
				errorMessage = data.error || 'Failed to send OTP. Please try again.';
				pending = false;
				return;
			}

			// Success: Move to step 2 (OTP entry)
			step = 2;
			startResendTimer();
			
			// Show test code in dev console (remove this line before production!)
			if (data.testCode && import.meta.env.DEV) {
				console.log(`✅ DEV MODE - Your OTP: ${data.testCode}`);
			}

		} catch (err) {
			errorMessage = 'Network error. Please check your connection and try again.';
		} finally {
			pending = false;
		}
	}

	async function verifyOTP() {
		message = '';
		errorMessage = '';

		if (!otpCodeInput || !/^\d{6}$/.test(otpCodeInput)) {
			errorMessage = 'Please enter the 6-digit code sent to your WhatsApp.';
			return;
		}

		const normalizedPhone = phone.replace(/[^\d]/g, '');
		pending = true;

		try {
			const res = await fetch('/api/auth/verify-otp', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ 
					phone: normalizedPhone, 
					code: otpCodeInput,
					type: 'signup'
				})
			});

			const data = await res.json();

			if (!res.ok || !data.success) {
				errorMessage = data.error || 'Invalid or expired code. Please request a new one.';
				pending = false;
				
				// Allow resend if error is "invalid or expired"
				if (errorMessage.includes('expired') || errorMessage.includes('Invalid')) {
					resendTimer = 0; // Reset timer so user can resend immediately
				}
				return;
			}

			// OTP Verified! Now complete account creation
			step = 3; // Show success message
			message = 'Phone verified! Completing your account setup...';

			// Store verified data for next step (will be passed to onboarding)
			sessionStorage.setItem('verified_phone', normalizedPhone);
			sessionStorage.setItem('user_name', name.trim());
			
			// Redirect to onboarding with role and phone verification context
			await goto(
				`/onboarding?role=${role}&method=phone-otp${searchParams?.get('next') ? `&next=` + searchParams.get('next') : ''}`
			);

		} catch (err) {
			errorMessage = 'Verification failed. Please try again.';
		} finally {
			pending = false;
		}
	}

	async function resendOTP() {
		if (resendTimer > 0 || pending) return;
		
		message = '';
		errorMessage = ''; // Clear previous error
		resendTimer = 60; // Reset timer
		
		pending = true;
		try {
			const normalizedPhone = phone.replace(/[^\d]/g, '');
			const res = await fetch('/api/auth/request-otp', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ 
					phone: normalizedPhone, 
					type: 'signup',
					referralCode: referralCode.trim()
				})
			});

			const data = await res.json();
			
			if (!data.success) {
				errorMessage = data.error || 'Failed to resend code.';
				return;
			}

			message = 'New code sent! Check your WhatsApp.';
			startResendTimer();
			
		} catch (err) {
			errorMessage = 'Network error. Please try again.';
		} finally {
			pending = false;
		}
	}

	function changeRole(newRole: 'landlord' | 'tenant') {
		if (!pending) role = newRole;
	}
</script>

<svelte:head><title>Create account - JomRent</title></svelte:head>

<div class="auth-heading">
	<p class="eyebrow">Get started</p>
	<h1>Create your account</h1>
	{#if step === 1}
		<p>Tell us about yourself to get your referral code.</p>
	{:else if step === 2}
		<p>Your WhatsApp should receive a 6-digit verification code in 30 seconds.</p>
	{:else}
		<p>Phone verified! Setting up your account...</p>
	{/if}
</div>

{#if step === 1}
	<!-- STEP 1: Enter name, phone, referral code -->
	<div class="role-picker" aria-label="Account type">
		<button 
			class:active={role === 'landlord'} 
			disabled={pending && !message.startsWith('Phone verified')}
			onclick={() => changeRole('landlord')}
		>
			<strong>Landlord</strong><span>Manage properties and collections</span>
		</button>
		<button 
			class:active={role === 'tenant'} 
			disabled={pending && !message.startsWith('Phone verified')}
			onclick={() => changeRole('tenant')}
		>
			<strong>Tenant</strong><span>Track rent and report issues</span>
		</button>
	</div>

	<div class="input-group">
		<label for="name-full">Full name</label>
		<input 
			id="name-full"
			type="text" 
			name="name" 
			value={name}
			bind:value={name}
			required 
			minlength="2" 
			placeholder="Your full name"
			disabled={pending || step > 1}
		/>
	</div>

	<div class="input-group">
		<label for="phone-input">Mobile number <span class="required">*</span></label>
		<input 
			id="phone-input"
			type="tel" 
			name="phone" 
			bind:value={phone}
			required 
			inputmode="tel" 
			pattern="[0-9]{8,15}"
			placeholder="+6012 345 6789 or 012-345-6789"
			maxlength="20"
			disabled={pending || step > 1}
		/>
		<small>For OTP verification via WhatsApp</small>
	</div>

	<div class="input-group referral-box">
		<label for="referral-code">
			Referral invite code <span class="required">*</span>
			<span class="tooltip">Where do I find this? (hover)</span>
		</label>
		<input 
			id="referral-code"
			type="text" 
			name="referralCode" 
			bind:value={referralCode}
			required 
			placeholder="JOM-XXXXXX (ask your landlord)"
			maxlength="20"
			class={referralCode.length > 5 ? 'valid' : ''}
			disabled={pending || step > 1}
		/>
		{#if referralCode && referralCode.length >= 6 && !pending}
			<div class="verify-badge">✓ Format looks good!</div>
		{:else if !referralCode && step === 1}
			<p class="note">This is required for invite-only access. Contact your landlord or property manager.</p>
		{/if}
	</div>

	{#if errorMessage}<p class="form-message error" role="alert">{errorMessage}</p>{/if}
	{#if message}<p class="form-message success" role="status">{message}</p>{/if}

	<button 
		class="button primary full" 
		type="submit" 
		onclick={requestOTP}
		disabled={pending || !name || name.length < 2 || phone.replace(/[^\d]/g, '').length < 8 || referralCode.trim().length < 6}
	>
		{pending ? 'Sending verification code...' : 'Send OTP to WhatsApp 📱'}
	</button>

	<p class="secure-note">
		🔒 Secure: Your phone will receive a one-time OTP message via<br />
		WhatsApp. No password needed!
	</p>

{:if step === 2}
	<!-- STEP 2: Enter 6-digit code -->
	<div class="otp-container">
		<p class="section-heading">Verify your WhatsApp</p>
		
		<p>We sent a 6-digit verification code to:<br />
		<strong>+{phone.replace(/[^\d]/g, '')}</strong></p>

		<label for="otp-input">Enter code here:</label>
		<input 
			id="otp-input"
			type="tel"
			bind:value={otpCodeInput}
			inputmode="numeric"
			pattern="[0-9]*"
			maxlength="6"
			placeholder="••••••"
			disabled={pending || resendTimer > 0 && !message.includes('resent')}
		/>

		{#if errorMessage}<p class="form-message error">{errorMessage}</p>{/if}
		{#if message}<p class="form-message success">{message}</p>{/if}

		<button 
			class="button primary full" 
			type="button" 
			onclick={verifyOTP}
			disabled={pending || otpCodeInput.length !== 6}
		>
			{pending ? 'Verifying...' : 'Verify & Create Account'}
		</button>

		<div class="resend-section">
			{#if resendTimer > 0}
				<p>Resend code in <strong>{Math.floor(resendTimer / 60)}:{(resendTimer % 60).toString().padStart(2, '0')}</strong></p>
			{:else}
				<button 
					class="text-link" 
					type="button" 
					onclick={resendOTP}
					disabled={pending || error}
				>
					{pending ? 'Sending...' : "Didn't receive code? Resend"}
				</button>
			{/if}
		</div>
	</div>

{:elseif step === 3}
	<!-- STEP 3: Loading / Redirecting -->
	<div class="success-container">
		<h2>🎉 Phone verified!</h2>
		<p>Completing your account setup and redirecting...</p>
		
		<div class="spinner"></div>
	</div>

{/if}

<hr />

{#if step === 1 && !pending}
	<p class="auth-switch">Already have a phone registered? <a href="/auth/sign-in" style="display:block; text-align:center;">Login with WhatsApp instead</a></p>
:{/if}

<style>
	/* Inline styles for simplicity - move to CSS file if needed */
	:global(.required) { color: #D9381E; }
	
	input, .input-group { 
		width: 100%; 
		box-sizing: border-box; 
		margin-bottom: 16px; 
	}

	label { 
		display: block; 
		font-weight: 600; 
		margin-bottom: 8px; 
		font-size: 14px;
	}

	input[type="text"], input[type="tel"] {
		padding: 12px 16px;
		border: 1.5px solid #ddd;
		border-radius: 8px;
		font-size: 16px;
		transition: border-color 0.2s, background-color 0.2s;
	}

	input:focus {
		outline: none;
		border-color: #FF3E00;
		background-color: #fff9f5;
	}

	input.valid {
		border-color: #4CAF50;
		background-color: #e8f5e9;
	}

	.input-group .note {
		font-size: 12px;
		color: #666;
		margin-top: -8px;
		margin-bottom: 12px;
		display: block;
	}

	input small, input + small {
		font-size: 12px;
		color: #666;
		display: block;
		margin-top: 4px;
	}

	.role-picker {
		display: flex;
		gap: 12px;
		margin-bottom: 24px;
	}

	.role-picker button {
		flex: 1;
		padding: 16px;
		border: 2px solid #ddd;
		border-radius: 8px;
		background: white;
		cursor: pointer;
		text-align: left;
		transition: all 0.2s;
	}

	.role-picker button strong {
		display: block;
		font-size: 16px;
		margin-bottom: 4px;
	}

	.role-picker {
		color: #666;
	}

	.role-picker button.active {
		border-color: #FF3E00;
		background: #fff5f3;
		color: #1a1a1a;
	}

	.referral-box {
		border: 1px solid #ffd9b3;
		padding: 12px 16px;
		border-radius: 8px;
		background: #fffaf5;
		position: relative;
	}

	.referral-box .verify-badge {
		position: absolute;
		right: 12px;
		top: 36px;
		font-size: 12px;
		color: #4CAF50;
		display: flex;
		align-items: center;
		gap: 4px;
	}

	input[type="text"]:focus { 
		border-color: #FF3E00 !important; 
		background-color: #fff9f5 !important; 
	}

	.form-message.error, .form-message.success {
		padding: 12px;
		border-radius: 6px;
		margin: 16px 0;
		font-size: 14px;
	}

	.form-message.error { background: #ffe5e5; color: #c41e3a; }
	.form-message.success { background: #e8f5e9; color: #2e7d32; }

	.button.primary.full {
		width: 100%;
		padding: 14px;
		background: #FF3E00;
		color: white;
		border: none;
		border-radius: 8px;
		font-size: 16px;
		font-weight: 600;
		cursor: pointer;
		margin-top: 24px;
	}

	.button.primary.full:disabled {
		background: #ccc;
		cursor: not-allowed;
	}

	.otp-container input {
		font-size: 32px;
		text-align: center;
		padding: 16px;
		letter-spacing: 8px;
		margin-bottom: 20px;
		background: #fafafa !important;
	}

	.resend-section {
		margin-top: 24px;
		text-align: center;
		font-size: 14px;
		color: #666;
	}

	.text-link {
		background: none;
		border: none;
		color: #FF3E00;
		cursor: pointer;
		font-weight: 600;
		text-decoration: underline;
		padding: 8px;
	}

	.success-container {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 400px;
		text-align: center;
	}

	.spinner {
		width: 50px;
		height: 50px;
		border: 4px solid #f3f3f3;
		border-top: 4px solid #FF3E00;
		border-radius: 50%;
		animation: spin 1s linear infinite;
		margin-top: 40px;
	}

	@keyframes spin {
		0% { transform: rotate(0deg); }
		100% { transform: rotate(360deg); }
	}

	.secure-note {
		color: #666;
		font-size: 12px;
		margin-top: 16px;
		text-align: center;
		line-height: 1.5;
		padding: 8px;
		border-radius: 4px;
		background: #f9fafb;
	}
</style>
