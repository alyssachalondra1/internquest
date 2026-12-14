import Link from "next/link"
import { csx } from "@/lib/csx"

export const metadata = { title: "Terms of Service" }

export default function TermsPage() {
  return (
    <main style={csx("max-width:780px;margin:0 auto;padding:48px 20px;line-height:1.7")}>
      <p><Link href="/">Back to Sloe</Link></p>
      <h1>Terms of Service</h1>
      <p className="muted">Last updated: December 14, 2026</p>

      <p>Welcome to Sloe. These Terms of Service (“Terms”) govern your use of the Sloe website and app (the “Service”). By creating an account or using the Service, you agree to these Terms. If you do not agree, please do not use the Service.</p>

      <h2>1. Who can use Sloe</h2>
      <p>You must be old enough to consent to use online services in your country. You confirm that the information you provide is accurate and that you use Sloe for your own job search.</p>

      <h2>2. The service</h2>
      <p>Sloe is a tool that helps you discover, organize, and apply to jobs and roles, including optional AI-assisted writing, deadline tracking, checklists, peer groups, and a gamified progress system. The Service is provided for personal, non-commercial use.</p>

      <h2>3. Your account</h2>
      <ul>
        <li>You are responsible for the information you provide and for keeping your login credentials secure.</li>
        <li>You are responsible for activity that happens under your account.</li>
        <li>Notify us promptly if you believe your account has been compromised.</li>
      </ul>

      <h2>4. Acceptable use</h2>
      <ul>
        <li>Do not misuse the Service, attempt to break its security, or disrupt its operation.</li>
        <li>Do not use the Service for unlawful purposes or to upload content you do not have the right to share.</li>
        <li>Do not upload harmful, offensive, or infringing content, including into groups.</li>
      </ul>

      <h2>5. AI-generated content</h2>
      <p>AI features produce draft text to assist you. You are responsible for reviewing, editing, and verifying any AI output before you rely on or submit it. Sloe does not guarantee the accuracy, suitability, or originality of generated content and is not responsible for how you use it.</p>

      <h2>6. Your content</h2>
      <p>You keep ownership of the content you upload (such as your CV, notes, and posts). You grant us a limited license to store and process it solely to provide the Service to you and, for group posts, to display them to other members of that group.</p>

      <h2>7. Job listing information</h2>
      <p>Job details read from posters, links, or text may be incomplete or inaccurate. Always confirm deadlines and requirements with the official source before applying. Sloe is not affiliated with the companies or programs you save.</p>

      <h2>8. Virtual items</h2>
      <p>XP, levels, streaks, and achievements exist for motivation and engagement only. They have no monetary value, cannot be exchanged for cash, and may be adjusted or reset as we improve the Service.</p>

      <h2>9. Third-party services and links</h2>
      <p>The Service relies on third-party providers and may link to external sites. We are not responsible for the content or practices of those third parties.</p>

      <h2>10. Availability and changes</h2>
      <p>The Service is offered “as is” and “as available”. We may add, change, suspend, or discontinue features at any time, and we do not guarantee uninterrupted or error-free access.</p>

      <h2>11. Disclaimers and limitation of liability</h2>
      <p>To the fullest extent permitted by law, Sloe is provided without warranties of any kind, and we are not liable for any indirect, incidental, or consequential damages, or for the outcomes of your job applications.</p>

      <h2>12. Termination</h2>
      <p>You may delete your account at any time from Settings. We may suspend or terminate accounts that violate these Terms or misuse the Service.</p>

      <h2>13. Changes to these Terms</h2>
      <p>We may update these Terms from time to time. We will revise the “Last updated” date above, and continued use after changes means you accept the updated Terms.</p>

      <h2>14. Paid plans, payments and merchant of record</h2>
      <p>Paid plans (Plus and Pro) are prepaid access passes for one month, and they do not renew automatically. Top-up packs add AI actions to your balance without changing your plan.</p>
      <ul>
        <li>Orders paid in Indonesian rupiah are processed by our payment gateway in Indonesia. We are the seller for those orders.</li>
        <li>Orders paid in US dollars are processed by <b>Polar</b>, who acts as the <b>Merchant of Record</b>. For those orders Polar is the seller of record: Polar calculates and collects any applicable sales tax or VAT, issues the receipt, and handles refunds and chargebacks. Our agreement for those orders is with Polar as seller, alongside these Terms.</li>
        <li>Prices are shown in the currency of the checkout page. International prices may be stated tax-inclusive, and the tax shown on the Polar receipt depends on your country.</li>
      </ul>
      <p>Refunds and cancellation are described in our <Link href="/refund">Refund &amp; Cancellation Policy</Link>.</p>

      <h2>15. Creator campaign and Group Creator Program</h2>
      <p>Two programs reward people who help Sloe grow. Both are reviewed by hand, and we may change or end them for future claims at any time.</p>
      <ul>
        <li><b>Creator campaign.</b> Post honestly about Sloe and claim free Plus or Pro time by the views of a public post. One post can be claimed once.</li>
        <li><b>Group Creator Program.</b> The owner of a group with 50, 150 or 500 active members can claim Rp25.000, Rp75.000 or Rp250.000 in total for that group, paid in rupiah by bank transfer or e-wallet after review. Moving up a tier pays the difference. An active member has been in the group at least 3 days, has a verified email and has saved at least one job to their own tracker. The owner and Sloe&apos;s own groups do not count.</li>
        <li>Members and views must be real. Fake, bought or duplicate accounts, or a group made only to collect rewards, void the claim, and we may remove the group or close the accounts involved.</li>
        <li>We ask for payment details by email after a claim is approved and do not store them in the app. You are responsible for any tax on what you receive.</li>
      </ul>

      <h2>16. Contact</h2>
      <p>Questions about these Terms, an order, or a refund? Email <a href="mailto:support@sloe.my.id">support@sloe.my.id</a>. We answer within 2 business days.</p>

      <p style={csx("margin-top:32px")}>
        <Link href="/privacy">Read our Privacy Policy</Link> · <Link href="/refund">Refund &amp; Cancellation Policy</Link> ·{" "}
        <Link href="/pricing">Pricing</Link>
      </p>
    </main>
  )
}
