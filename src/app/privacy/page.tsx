import Link from "next/link"
import { csx } from "@/lib/csx"

export const metadata = { title: "Privacy Policy" }

export default function PrivacyPage() {
  return (
    <main style={csx("max-width:780px;margin:0 auto;padding:48px 20px;line-height:1.7")}>
      <p><Link href="/">Back to Sloe</Link></p>
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: December 17, 2026</p>

      <p>This Privacy Policy explains how Sloe (“Sloe”, “we”, “us”, or “our”) collects, uses, and protects your information when you use our website and app (the “Service”). Sloe helps you find, track, and apply to jobs and roles. By using the Service, you agree to the practices described here.</p>

      <h2>1. Information we collect</h2>
      <ul>
        <li><b>Account information:</b> your name and email address, provided when you sign up with email or Google.</li>
        <li><b>Profile content:</b> details you add such as interests, your uploaded CV/resume file and its extracted text, and portfolio information.</li>
        <li><b>Job data:</b> the jobs, links, posters, deadlines, checklists, notes, and application status you save.</li>
        <li><b>Groups content:</b> the groups you create or join and the opportunities you share within them.</li>
        <li><b>AI inputs and outputs:</b> the prompts, details, and CV content you submit for AI writing, and the text the AI returns.</li>
        <li><b>Gamification data:</b> your XP, level, streaks, and achievements.</li>
        <li><b>Technical data:</b> basic log and device information needed to operate and secure the Service.</li>
        <li><b>Email preference:</b> whether you agreed to receive check-in and update emails, and when you chose.</li>
        <li><b>Signup source:</b> if you arrive through a link that carries campaign tags (for example utm_source=tiktok), we save those tags on your profile once, so we know which channel brought you in.</li>
      </ul>

      <h2>2. How we use your information</h2>
      <ul>
        <li>To provide and maintain the Service, including your account and saved data.</li>
        <li>To read job postings you upload or paste and pre-fill their details for you.</li>
        <li>To generate AI writing tailored to the details and CV you provide.</li>
        <li>To operate gamification features such as levels, streaks, and achievements.</li>
        <li>To send emails about your account, such as sign-in links and password resets.</li>
        <li>If you agree, to email you now and then with check-ins about how Sloe works for you and news about new features. We only send these when you have said yes in the app, and every one of them has an unsubscribe link. You can also turn them off in Settings at any time. Saying no never affects your account.</li>
        <li>To secure the Service, prevent abuse, and comply with legal obligations.</li>
      </ul>

      <h2>3. AI processing</h2>
      <p>When you use an AI feature, the information you submit (such as the company, role, additional context, and relevant CV content) is sent to our AI provider to generate the requested text. AI output is a draft and may contain errors; you are responsible for reviewing it before use. We do not use your content to train third-party foundation models.</p>

      <h2>4. Third-party services</h2>
      <p>We rely on trusted providers to run Sloe, and share data with them only as needed to deliver the features you use:</p>
      <ul>
        <li><b>Supabase</b> - authentication, database, and file storage.</li>
        <li><b>OpenRouter</b> - routes AI requests to the model that serves them (Google Gemini on paid plans, DeepSeek on the Free plan). It receives the prompt, posting image, and CV content you submit for that request.</li>
        <li><b>Vercel</b> - application hosting and delivery.</li>
        <li><b>Resend</b> - sending account-related emails (such as sign-in links) and, only if you agreed, check-in and update emails. For those, Resend receives your name and email address and records if you unsubscribe.</li>
        <li><b>Polar</b> - merchant of record for orders paid in US dollars (cards, Apple Pay and Google Pay). Polar collects and stores the payment details and the billing information needed for tax; those details never reach our servers.</li>
        <li><b>Midtrans (Indonesia)</b> - processes orders paid in Indonesian rupiah through the e-wallet and bank virtual account channels shown at checkout. We only receive the order result, never your payment credentials.</li>
        <li><b>Vercel Web Analytics</b> - counts page views without cookies and without identifying you.</li>
      </ul>

      <h2>5. Payments and billing data</h2>
      <p>When you buy a paid plan or a top-up, the payment provider handles your payment details. For international orders, Polar acts as merchant of record and is the party you buy from, so it also handles tax and refunds. We store only what we need to give you access: which plan was bought, the order reference, the amount, and the status of the payment.</p>

      <h2>6. Data sharing</h2>
      <p>We do not sell your personal information. We share data only with the providers above, when required by law, or to protect the rights and safety of our users and the Service. Content you post into a group is visible to other members of that group.</p>

      <h2>7. Data retention and deletion</h2>
      <p>We keep your data while your account is active. You can delete your account at any time from Settings; this permanently removes your profile, saved jobs, uploads, AI history, and related data, except where we must retain limited records to meet legal obligations.</p>

      <h2>8. Security</h2>
      <p>We use reputable infrastructure providers and reasonable technical measures to protect your data, including encrypted connections and access controls. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.</p>

      <h2>9. Children’s privacy</h2>
      <p>Sloe is intended for students who are old enough to consent to use online services in their country. It is not directed to children under 13, and we do not knowingly collect their data. If you believe a child has provided us data, please contact us so we can remove it.</p>

      <h2>10. Your rights</h2>
      <p>Depending on where you live, you may have the right to access, correct, export, or delete your personal data. You can manage most of this directly in the app, or contact us for help.</p>

      <h2>11. International transfers</h2>
      <p>Our providers may process and store data in countries other than yours. Where required, we rely on appropriate safeguards for such transfers.</p>

      <h2>12. Cookies</h2>
      <p>We use essential cookies to keep you signed in, and one first-party cookie (sloe_attr) that remembers the campaign tags of the link you arrived through until you sign up. It is never shared with third parties. We do not use advertising or third-party tracking cookies.</p>

      <h2>13. Changes to this policy</h2>
      <p>We may update this policy from time to time. We will revise the “Last updated” date above, and significant changes may be highlighted in the app.</p>

      <h2>14. Contact</h2>
      <p>Questions about this policy? Email <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>.</p>

      <p style={csx("margin-top:32px")}>
        <Link href="/terms">Read our Terms of Service</Link> · <Link href="/refund">Refund &amp; Cancellation Policy</Link> ·{" "}
        <Link href="/pricing">Pricing</Link>
      </p>
    </main>
  )
}
