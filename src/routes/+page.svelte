<script lang="ts">
	let { data } = $props();
</script>

<svelte:head><title>JomRent - Rental management for Malaysia</title></svelte:head>

<main>
	<section class="hero">
		<div class="hero-copy">
			<div class="announcement"><span></span> Built for the way Malaysians rent</div>
			<h1>Renting, without the <em>runaround.</em></h1>
			<p class="hero-lede">
				One shared place for rent, receipts, property costs and repairs, so landlords stay on top of
				cash flow and tenants always know what comes next.
			</p>
			<div class="hero-actions">
				<a class="button primary large" href={data.user ? '/app' : '/auth/sign-in'}>
					{data.user ? 'Open your dashboard' : 'Sign in with WhatsApp'}
					<span aria-hidden="true">+</span>
				</a>
				<a class="text-link" href="#how-it-works"
					>See how it works <span aria-hidden="true">+</span></a
				>
			</div>
			<div class="trust-row">
				<span>Neon-secured accounts</span><span>MYR-first</span><span>No card required</span>
			</div>
		</div>
		<div class="hero-visual" aria-label="JomRent dashboard preview">
			<div class="visual-glow"></div>
			<div class="dashboard-preview">
				<div class="preview-sidebar">
					<div class="preview-logo">J</div>
					<i></i><i></i><i></i><i></i><i></i>
				</div>
				<div class="preview-main">
					<div class="preview-top">
						<div><small>Good morning</small><strong>Your rental overview</strong></div>
						<span>AR</span>
					</div>
					<div class="preview-cards">
						<div>
							<small>Collected this month</small><strong>RM 8,450</strong><span class="positive"
								>+12.4%</span
							>
						</div>
						<div><small>Outstanding</small><strong>RM 1,200</strong><span>2 tenants</span></div>
					</div>
					<div class="preview-chart">
						<div class="chart-label"><strong>Cash flow</strong><small>Jan-Jun</small></div>
						<div class="bars">
							<b style="height: 42%"></b><b style="height: 58%"></b><b style="height: 48%"></b><b
								style="height: 72%"
							></b><b style="height: 65%"></b><b style="height: 88%"></b>
						</div>
					</div>
					<div class="preview-list">
						<div>
							<span class="avatar terracotta">NA</span>
							<p><strong>Nur Aina</strong><small>May rent / Sri Hartamas</small></p>
							<b>RM 2,100</b>
						</div>
						<div>
							<span class="avatar green">DL</span>
							<p><strong>Daniel Lee</strong><small>May rent / Bangsar</small></p>
							<b>RM 1,850</b>
						</div>
					</div>
				</div>
			</div>
			<div class="floating-note">
				<span aria-hidden="true">+</span>
				<div><strong>Payment confirmed</strong><small>Receipt sent to tenant</small></div>
			</div>
		</div>
	</section>

	<section class="logo-strip">
		<p>One source of truth from rent due to receipt issued</p>
		<div>
			<span>PROPERTIES</span><span>PAYMENTS</span><span>EXPENSES</span><span>MAINTENANCE</span><span
				>REPORTS</span
			>
		</div>
	</section>

	<section class="section" id="features">
		<div class="section-heading">
			<p class="eyebrow">Everything connected</p>
			<h2>Less chasing. More clarity.</h2>
			<p>
				JomRent turns scattered chats, bank screenshots and spreadsheets into a record both sides
				can trust.
			</p>
		</div>
		<div class="feature-grid">
			<article class="feature-card featured">
				<div class="feature-icon">JR</div>
				<h3>Know what was paid</h3>
				<p>
					Tenants declare payments with references and receipts. Landlords confirm them, including
					partial payments, in one timeline.
				</p>
				<div class="mini-payment">
					<div>
						<span class="avatar terracotta">SN</span>
						<p><strong>Syafiq N.</strong><small>Payment declaration</small></p>
						<b>RM 1,650</b>
					</div>
					<div class="status-line">
						<span>Receipt attached</span><strong>Pending review</strong>
					</div>
				</div>
			</article>
			<article class="feature-card">
				<div class="feature-icon">JR</div>
				<h3>Every unit, organised</h3>
				<p>Properties, units, tenancies and tenant invitations stay linked from day one.</p>
				<div class="unit-pills">
					<span>12 units</span><span>10 occupied</span><span>2 vacant</span>
				</div>
			</article>
			<article class="feature-card">
				<div class="feature-icon">JR</div>
				<h3>See true cash flow</h3>
				<p>
					Track assessment tax, quit rent, maintenance, repairs and other costs against collections.
				</p>
				<div class="metric-line">
					<span><small>Income</small><b>RM 12.4k</b></span><span
						><small>Costs</small><b>RM 3.1k</b></span
					><span><small>Net</small><b class="positive">RM 9.3k</b></span>
				</div>
			</article>
			<article class="feature-card">
				<div class="feature-icon">JR</div>
				<h3>Repairs without guesswork</h3>
				<p>
					Tenants report issues with photos; landlords track priority, cost and status through
					resolution.
				</p>
				<div class="issue-line">
					<i></i>
					<p><strong>Leaking kitchen tap</strong><small>In progress / Unit B-12</small></p>
					<span>Normal</span>
				</div>
			</article>
		</div>
	</section>

	<section class="how-section" id="how-it-works">
		<div class="how-copy">
			<p class="eyebrow light">A shared rhythm</p>
			<h2>From rent due to settled in four clear steps.</h2>
			<p>
				Everyone sees the same status. No more searching old messages to work out what happened.
			</p>
		</div>
		<ol class="steps">
			<li>
				<span>01</span>
				<div>
					<strong>Rent is generated</strong>
					<p>Monthly charges follow the tenancy and due date.</p>
				</div>
			</li>
			<li>
				<span>02</span>
				<div>
					<strong>Tenant pays & declares</strong>
					<p>Bank reference and receipt stay attached.</p>
				</div>
			</li>
			<li>
				<span>03</span>
				<div>
					<strong>Landlord confirms</strong>
					<p>Full or partial amounts update the ledger.</p>
				</div>
			</li>
			<li>
				<span>04</span>
				<div>
					<strong>Both sides stay informed</strong>
					<p>Receipts, reminders and status changes are visible.</p>
				</div>
			</li>
		</ol>
	</section>

	<section class="cta-section">
		<div>
			<p class="eyebrow">Ready when you are</p>
			<h2>Give every rental a clearer record.</h2>
			<p>Set up your first property or tenant workspace in a few minutes.</p>
		</div>
		<a class="button cream large" href={data.user ? '/app' : '/auth/sign-up'}
			>{data.user ? 'Go to dashboard' : 'Create account with referral code'}
			<span aria-hidden="true">+</span></a
		>
	</section>
</main>

<footer class="site-footer">
	<a class="brand" href="/"><span class="brand-mark">J</span><span>JomRent</span></a>
	<p>Rental management, made for Malaysia.</p>
	<span>(c) {new Date().getFullYear()} JomRent</span>
</footer>
