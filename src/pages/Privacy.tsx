import { Link } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import { SekhLogo } from '../components/SekhLogo';

const EFFECTIVE_DATE = 'December 25, 2026';
const CONTACT_EMAIL = 'usesekh.app@gmail.com';

export function Privacy() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-canvas/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-[760px] mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <Link to="/" aria-label="SEKH Home" className="inline-flex items-center">
            <SekhLogo size="md" />
          </Link>
          <div className="flex items-center gap-4 text-[13px]">
            <Link to="/terms" className="text-ink-secondary hover:text-ink transition-colors">
              Terms of Service
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to SEKH</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-[760px] mx-auto px-5 py-10 sm:py-14 space-y-10">
        <div className="space-y-3 border-b border-line pb-8">
          <p className="text-[12px] font-semibold tracking-[0.06em] uppercase text-accent">
            Legal &amp; Privacy
          </p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.03em] leading-[1.16] text-ink">
            Privacy Policy
          </h1>
          <p className="text-[14px] text-ink-secondary">
            Effective date: <strong className="font-medium text-ink">{EFFECTIVE_DATE}</strong> ·
            Applies to <span className="font-medium text-ink">https://sekh.app</span> and{' '}
            <span className="font-medium text-ink">https://api.sekh.app</span>
          </p>
        </div>

        <article className="space-y-8 text-[14.5px] leading-[1.7] text-ink-secondary">
          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              1. Who We Are &amp; Scope
            </h2>
            <p>
              <strong className="text-ink font-medium">SEKH</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) is a
              personal work journal, standup copilot, and career evidence platform operated from
              Nigeria and available globally. This Privacy Policy explains how we collect, use,
              store, transfer, and protect personal data when you visit{' '}
              <strong className="text-ink font-medium">sekh.app</strong>, use Guest mode, create an
              account, or connect optional workspace integrations.
            </p>
            <p>
              For privacy questions, data-subject requests, or complaints, contact us at{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent font-medium underline">
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              2. Information We Collect
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-ink font-medium">Account &amp; Authentication Data:</strong>{' '}
                When you sign in via Google, GitHub, or passwordless email link (Resend), we
                receive basic profile details such as your name, email address, and profile avatar
                URL, plus session tokens stored in PostgreSQL.
              </li>
              <li>
                <strong className="text-ink font-medium">Work Documentation Content:</strong> Notes,
                edited voice transcripts, compiled standups, extracted accomplishments, blockers,
                reminders, due dates, and generated performance reports you create in SEKH. In
                Guest mode, this data stays solely in your browser&apos;s{' '}
                <code className="text-[13px] px-1 py-0.5 rounded bg-surface-2 text-ink">
                  localStorage
                </code>
                .
              </li>
              <li>
                <strong className="text-ink font-medium">Voice &amp; Audio Recordings:</strong>{' '}
                When you explicitly grant microphone permission and record a voice note (up to 2
                minutes), audio is transmitted over HTTPS solely for real-time transcription into
                text. <strong className="text-ink font-medium">We do not permanently store raw
                audio files</strong> on our servers or database.
              </li>
              <li>
                <strong className="text-ink font-medium">Optional Workspace Integrations:</strong>{' '}
                If you connect Slack, Notion, Jira Cloud, or Google Calendar, we store encrypted
                OAuth tokens and minimal target metadata (for example, selected Slack channel ID,
                Notion database ID, Jira site/project key, or connected Google account email) to
                perform actions you explicitly trigger.
              </li>
              <li>
                <strong className="text-ink font-medium">Technical &amp; Security Data:</strong>{' '}
                We process IP addresses transiently in memory for abuse prevention and guest AI rate
                limiting (3 requests per 24 hours per feature), plus strictly necessary session
                cookies. <strong className="text-ink font-medium">We do not use advertising
                trackers or third-party ad cookies.</strong>
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              3. How We Use Information &amp; Lawful Bases
            </h2>
            <p>
              Under the <strong className="text-ink font-medium">Nigeria Data Protection Act (NDPA)
              2023</strong> (Sections 25 &amp; 27) and the{' '}
              <strong className="text-ink font-medium">EU/UK GDPR</strong> (Article 6), we process
              personal data only on lawful bases:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-ink font-medium">Contract Performance:</strong> To create
                your account, sync your work journal and reminders across devices, generate reports
                from your own entries, and export your documents.
              </li>
              <li>
                <strong className="text-ink font-medium">Explicit Consent:</strong> When you grant
                microphone access for voice transcription, connect optional third-party OAuth
                integrations, or request a passwordless email sign-in link. You may withdraw consent
                at any time by revoking browser microphone permissions or disconnecting integrations
                in Settings.
              </li>
              <li>
                <strong className="text-ink font-medium">Legitimate Interests:</strong> To secure
                our platform, enforce fair usage and rate limits, prevent fraud or abuse, and
                diagnose operational errors.
              </li>
            </ul>
          </section>

          {/* Mandatory Google OAuth Limited Use Disclosure */}
          <section className="rounded-[10px] border border-accent-border bg-accent-bg p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2 text-accent font-semibold text-[16px]">
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h2>4. Google User Data &amp; Limited Use Disclosure</h2>
            </div>
            <p className="text-ink">
              SEKH&apos;s use and transfer to any other app of information received from Google APIs
              will adhere to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="text-accent font-medium underline"
              >
                Google API Services User Data Policy
              </a>
              , including the <strong className="font-semibold">Limited Use</strong> requirements.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-ink">
              <li>
                <strong>Scopes requested:</strong> Google Sign-In (<code className="text-[12.5px]">openid email profile</code>)
                for authentication, and optional Google Calendar (
                <code className="text-[12.5px]">https://www.googleapis.com/auth/calendar.events</code>{' '}
                and <code className="text-[12.5px]">userinfo.email</code>) solely to create calendar
                events from reminders or next steps when you click push.
              </li>
              <li>
                <strong>No AI/ML model training:</strong> We <strong>do not</strong> use Google user
                data, calendar event details, or derived metadata to develop, improve, or train
                generalized or non-personalized AI/ML models.
              </li>
              <li>
                <strong>No sale, ads, or unauthorized human access:</strong> We do not sell Google
                user data or use it for advertising. Humans do not read Google user data except as
                necessary for security, legal compliance, or with your explicit consent.
              </li>
              <li>
                <strong>Revoking access:</strong> Disconnect Google Calendar anytime in{' '}
                <Link to="/settings" className="text-accent font-medium underline">
                  SEKH Settings
                </Link>{' '}
                or revoke SEKH&apos;s access in{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent font-medium underline"
                >
                  Google Account Permissions
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              5. AI Processing &amp; Workplace Confidentiality
            </h2>
            <p>
              When you explicitly choose to transcribe audio, compile a standup, or generate a
              report, the relevant text or short audio clip is sent over encrypted HTTPS to our
              configured AI provider (primarily <strong className="text-ink font-medium">Google
              Gemini API</strong>) to produce structured output exclusively for your request. Saving
              raw notes directly to your Journal and exporting documents do not invoke AI APIs.
            </p>
            <p>
              <strong className="text-ink font-medium">Confidentiality advice:</strong> Please avoid
              pasting passwords, API keys, regulated health/payment records, or employer trade
              secrets restricted by an NDA into SEKH.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              6. Sub-Processors &amp; Cross-Border Data Transfers
            </h2>
            <p>
              Because SEKH is operated from Nigeria and relies on global cloud infrastructure, your
              data may be transferred to and processed outside Nigeria and your home country
              (including the United States and the European Union). Under{' '}
              <strong className="text-ink font-medium">NDPA 2023 Part VIII (Sections 41–43)</strong>{' '}
              and <strong className="text-ink font-medium">GAID 2025 Schedule 5</strong>, we separate
              our lawful basis for processing from the safeguards governing international transfers:
              we rely on vendor data processing agreements (including Standard Contractual Clauses
              where applicable), performance of a contract requested by you, and your explicit
              consent when connecting third-party apps.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-ink font-medium">Vercel</strong> (USA / Global) — Frontend
                hosting &amp; delivery.
              </li>
              <li>
                <strong className="text-ink font-medium">Heroku / Salesforce</strong> (USA / EU) —
                Backend API hosting and PostgreSQL database storage.
              </li>
              <li>
                <strong className="text-ink font-medium">Google LLC</strong> (USA / Global) — Google
                Sign-In, optional Google Calendar sync, and Gemini API processing.
              </li>
              <li>
                <strong className="text-ink font-medium">Resend</strong> (USA) — Transactional
                passwordless magic-link emails.
              </li>
              <li>
                <strong className="text-ink font-medium">User-connected providers:</strong> GitHub
                (optional sign-in), Slack, Notion, and Atlassian Jira Cloud — only receive data when
                you connect them and trigger an action.
              </li>
            </ul>
            <p>We do not sell, rent, or trade your personal data to data brokers or advertisers.</p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              7. Security, Retention &amp; Breach Notification
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-ink font-medium">Technical Safeguards:</strong> All traffic
                uses HTTPS/TLS. Stored OAuth access and refresh tokens are encrypted at rest using{' '}
                <strong className="text-ink font-medium">AES-256-GCM</strong>. OAuth connect flows
                use HMAC-SHA256 signed state tokens to prevent CSRF attacks. OAuth secrets never
                reach your browser.
              </li>
              <li>
                <strong className="text-ink font-medium">Retention:</strong> Guest data stays in
                your browser until you clear it. Signed-in account data is retained while your
                account remains active. You can edit or delete individual entries and reminders at
                any time, disconnect integrations to delete stored tokens immediately, or email{' '}
                <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
                  {CONTACT_EMAIL}
                </a>{' '}
                for full account and data deletion (fulfilled within 30 days, subject to any legal
                retention duties).
              </li>
              <li>
                <strong className="text-ink font-medium">Breach Response (NDPA Section 40):</strong>{' '}
                If a personal data breach poses a risk to your rights and freedoms, we will notify
                the Nigeria Data Protection Commission (NDPC) within <strong className="text-ink font-medium">72
                hours</strong> of becoming aware (and relevant international regulators where
                required) and notify affected users without undue delay when there is high risk.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              8. Your Privacy Rights Worldwide
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong className="text-ink font-medium">Nigeria (NDPA 2023 Sections 34–38 &amp; GAID 2025):</strong>{' '}
                You have the right to confirm processing, access and receive a copy of your data in
                an electronic format (also available instantly via PDF, Word, Markdown, and JSON
                exports), correct inaccurate data, request erasure, object to processing, withdraw
                consent, and lodge a complaint with the{' '}
                <strong className="text-ink font-medium">Nigeria Data Protection Commission (NDPC)</strong>{' '}
                at{' '}
                <a
                  href="https://ndpc.gov.ng"
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline"
                >
                  ndpc.gov.ng
                </a>{' '}
                or <a href="mailto:info@ndpc.gov.ng" className="text-accent underline">info@ndpc.gov.ng</a>.
              </li>
              <li>
                <strong className="text-ink font-medium">European Union &amp; UK (GDPR / UK GDPR):</strong>{' '}
                You have rights of access, rectification, erasure, restriction, data portability,
                objection, and withdrawal of consent, plus the right to complain to your local Data
                Protection Authority or the UK Information Commissioner&apos;s Office (ICO).
              </li>
              <li>
                <strong className="text-ink font-medium">United States (CCPA/CPRA &amp; State Laws):</strong>{' '}
                We do not sell personal information or share it for cross-context behavioral
                advertising. You have the right to know, access, correct, and delete your personal
                information without discrimination.
              </li>
            </ul>
            <p>
              To exercise any right, email{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent font-medium underline">
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              9. Cookies &amp; Local Storage
            </h2>
            <p>
              SEKH uses strictly necessary authentication cookies (Auth.js session and CSRF cookies)
              so you can stay signed in securely, plus browser{' '}
              <code className="text-[13px] px-1 py-0.5 rounded bg-surface-2 text-ink">
                localStorage
              </code>{' '}
              and{' '}
              <code className="text-[13px] px-1 py-0.5 rounded bg-surface-2 text-ink">
                sessionStorage
              </code>{' '}
              for local-first drafts, Guest mode entries, theme preference, and sign-in prompt
              timing. We do not deploy behavioral advertising or cross-site tracking cookies.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              10. Children&apos;s Privacy
            </h2>
            <p>
              SEKH is designed for working professionals aged 18 and older and is not directed at
              children under 13 (or under 16 in jurisdictions with higher digital consent ages). We
              do not knowingly collect personal data from children.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              11. Changes &amp; Contact
            </h2>
            <p>
              We may update this Privacy Policy as SEKH evolves (for example, when adding new
              features or billing). Material changes will be reflected by an updated effective date
              on this page and, where appropriate, an in-app notice. Reach us anytime at{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent font-medium underline">
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>
        </article>
      </main>

      <footer className="border-t border-line py-6">
        <div className="max-w-[760px] mx-auto px-5 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-ink-muted">
          <span>SEKH · Your work. Documented.</span>
          <div className="flex items-center gap-4">
            <Link to="/terms" className="hover:text-ink underline">
              Terms of Service
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-ink">
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
