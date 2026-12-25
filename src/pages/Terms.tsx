import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SekhLogo } from '../components/SekhLogo';

const EFFECTIVE_DATE = 'December 25, 2026';
const CONTACT_EMAIL = 'usesekh.app@gmail.com';

export function Terms() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-line bg-canvas/95 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-[760px] mx-auto px-5 h-14 flex items-center justify-between gap-4">
          <Link to="/" aria-label="SEKH Home" className="inline-flex items-center">
            <SekhLogo size="md" />
          </Link>
          <div className="flex items-center gap-4 text-[13px]">
            <Link to="/privacy" className="text-ink-secondary hover:text-ink transition-colors">
              Privacy Policy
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
            Legal
          </p>
          <h1 className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.03em] leading-[1.16] text-ink">
            Terms of Service
          </h1>
          <p className="text-[14px] text-ink-secondary">
            Effective date: <strong className="font-medium text-ink">{EFFECTIVE_DATE}</strong> ·
            Applies to <span className="font-medium text-ink">https://sekh.app</span>
          </p>
        </div>

        <article className="space-y-8 text-[14.5px] leading-[1.7] text-ink-secondary">
          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              1. Acceptance &amp; Eligibility
            </h2>
            <p>
              By accessing or using <strong className="text-ink font-medium">SEKH</strong> (
              <strong className="text-ink font-medium">sekh.app</strong>), you agree to these Terms
              of Service and our{' '}
              <Link to="/privacy" className="text-accent font-medium underline">
                Privacy Policy
              </Link>
              . You must be at least 18 years old and legally able to enter a binding agreement to
              use SEKH.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              2. Guest Mode &amp; User Accounts
            </h2>
            <p>
              You may try SEKH in local-first Guest mode subject to reasonable usage limits. To sync
              entries across devices, connect third-party workspace integrations, or unlock higher
              AI limits, you must sign in using Google, GitHub, or a verified email link. You are
              responsible for maintaining the security of the third-party accounts and email inbox
              linked to your SEKH profile.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              3. Your Content &amp; Ownership
            </h2>
            <p>
              <strong className="text-ink font-medium">You own 100% of the notes, transcripts,
              journal entries, reminders, and reports you create in SEKH.</strong> You grant us only
              a limited, non-exclusive license to store, process, transmit, and display your content
              as strictly necessary to operate SEKH and fulfill actions you trigger (such as
              transcribing audio, generating reports, or pushing updates to tools you connect).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              4. AI-Generated Outputs
            </h2>
            <p>
              SEKH uses AI models to transcribe voice notes, compile standups, extract action items,
              and draft performance reports from your logged entries. Although we design prompts to
              stay grounded in your notes, AI outputs may occasionally contain inaccuracies or
              omissions.{' '}
              <strong className="text-ink font-medium">
                Always review and edit compiled standups and reports before sharing them with
                managers, clients, or employers.
              </strong>
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              5. Acceptable Use &amp; Fair Limits
            </h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Use SEKH for unlawful, harassing, infringing, or harmful activity.</li>
              <li>
                Upload passwords, API keys, payment card numbers, or confidential employer secrets
                you are prohibited from sharing with third-party tools.
              </li>
              <li>
                Bypass rate limits, probe or attack our servers/API, scrape the service, or abuse
                free Guest AI quotas through automated scripts.
              </li>
              <li>Attempt to access another user&apos;s data or OAuth tokens.</li>
            </ul>
            <p>
              We enforce technical usage limits (for example, 2-minute voice caps and daily/hourly
              AI request limits) and may update limits or introduce paid tiers in the future with
              clear advance notice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              6. Third-Party Integrations
            </h2>
            <p>
              Optional integrations with Slack, Notion, Jira Cloud, Google Calendar, and GitHub are
              governed by those providers&apos; own terms and privacy policies. You may disconnect
              any integration at any time in{' '}
              <Link to="/settings" className="text-accent underline">
                Settings
              </Link>
              . We are not responsible for outages, changes, or data handling inside third-party
              services after you choose to push content to them.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              7. Data Portability &amp; Termination
            </h2>
            <p>
              You may export your Work Journal and reports anytime as PDF, Word (`.doc`), Markdown,
              or JSON. You may stop using SEKH or request account deletion anytime by emailing{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
                {CONTACT_EMAIL}
              </a>
              . We may suspend accounts that violate these Terms or threaten platform security.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              8. Disclaimers &amp; Limitation of Liability
            </h2>
            <p>
              SEKH is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis
              without warranties of uninterrupted uptime or fitness for a specific purpose. To the
              maximum extent permitted by applicable law, SEKH and its founder shall not be liable
              for indirect, incidental, or consequential damages (including lost profits, career
              outcomes, or loss of browser-only Guest data) arising from your use of the service.
              Our total liability for any direct claim shall not exceed the amount you paid to SEKH
              in the 12 months preceding the claim (or USD $50 if you use the free tier).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              9. Governing Law
            </h2>
            <p>
              These Terms are governed by the laws of the{' '}
              <strong className="text-ink font-medium">Federal Republic of Nigeria</strong>, without
              depriving international users of mandatory consumer or data-protection rights granted
              under the laws of their country of residence.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-ink">
              10. Changes &amp; Contact
            </h2>
            <p>
              We may revise these Terms periodically by updating the effective date on this page.
              Continued use of SEKH after updates take effect means you accept the revised Terms.
              Questions? Contact{' '}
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
            <Link to="/privacy" className="hover:text-ink underline">
              Privacy Policy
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
