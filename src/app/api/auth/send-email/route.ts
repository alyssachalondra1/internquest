import { createHmac, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import * as T from "@/lib/email/templates"
import { sendEmail } from "@/lib/email/resend"

/* Supabase Auth "Send Email" hook. Supabase calls this instead of its own mailer for
   signup confirmation, login links, password reset, email change, invites and codes.
   Requests are signed (Standard Webhooks) with SEND_EMAIL_HOOK_SECRET, the
   "v1,whsec_..." value from Supabase > Authentication > Hooks. */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const TOLERANCE_SEC = 5 * 60

type Payload = {
  user: { id: string; email?: string; new_email?: string }
  email_data: {
    token: string
    token_hash: string
    redirect_to: string
    email_action_type: string
    site_url: string
    token_new?: string
    token_hash_new?: string
  }
}

function fail(status: number, message: string) {
  // Supabase shows this message as the auth error, so keep it free of personal data.
  return NextResponse.json({ error: { http_code: status, message } }, { status })
}

function verifySignature(body: string, headers: Headers, secret: string): boolean {
  const id = headers.get("webhook-id")
  const ts = headers.get("webhook-timestamp")
  const sigs = headers.get("webhook-signature")
  if (!id || !ts || !sigs) return false
  const t = Number(ts)
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > TOLERANCE_SEC) return false
  const key = Buffer.from(secret.replace(/^v1,/, "").replace(/^whsec_/, ""), "base64")
  const expected = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest()
  return sigs.split(" ").some((part) => {
    const [version, value] = part.split(",")
    if (version !== "v1" || !value) return false
    const got = Buffer.from(value, "base64")
    return got.length === expected.length && timingSafeEqual(got, expected)
  })
}

function verifyUrl(tokenHash: string, type: string, redirectTo: string): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "")
  const q = new URLSearchParams({ token: tokenHash, type })
  if (redirectTo) q.set("redirect_to", redirectTo)
  return `${base}/auth/v1/verify?${q.toString()}`
}

export async function POST(request: Request) {
  const secret = process.env.SEND_EMAIL_HOOK_SECRET
  if (!secret || !process.env.RESEND_API_KEY) return fail(500, "Email sending is not configured.")

  const body = await request.text()
  if (!verifySignature(body, request.headers, secret)) return fail(401, "Invalid signature.")

  let p: Payload
  try {
    p = JSON.parse(body) as Payload
  } catch {
    return fail(400, "Invalid payload.")
  }
  const d = p.email_data
  const email = p.user?.email
  if (!d || !email) return fail(400, "Invalid payload.")
  const type = d.email_action_type

  const messages: { to: string; mail: T.Email; key: string }[] = []
  const hookId = request.headers.get("webhook-id") || ""

  switch (type) {
    case "signup":
      messages.push({ to: email, mail: T.confirmSignup(verifyUrl(d.token_hash, "signup", d.redirect_to)), key: "a" })
      break
    case "magiclink":
      messages.push({ to: email, mail: T.loginLink(verifyUrl(d.token_hash, "magiclink", d.redirect_to)), key: "a" })
      break
    case "recovery":
      messages.push({ to: email, mail: T.resetPassword(verifyUrl(d.token_hash, "recovery", d.redirect_to)), key: "a" })
      break
    case "invite":
      messages.push({ to: email, mail: T.invite(verifyUrl(d.token_hash, "invite", d.redirect_to)), key: "a" })
      break
    case "email_change": {
      const newEmail = p.user.new_email || ""
      // Field names are swapped on purpose by Supabase: with Secure Email Change the
      // current address gets token_hash_new and the new address gets token_hash.
      if (d.token_hash_new && d.token_hash) {
        messages.push({ to: email, mail: T.changeEmail(verifyUrl(d.token_hash_new, "email_change", d.redirect_to), newEmail, true), key: "a" })
        if (newEmail) messages.push({ to: newEmail, mail: T.changeEmail(verifyUrl(d.token_hash, "email_change", d.redirect_to), newEmail, false), key: "b" })
      } else {
        const hash = d.token_hash || d.token_hash_new || ""
        messages.push({ to: newEmail || email, mail: T.changeEmail(verifyUrl(hash, "email_change", d.redirect_to), newEmail || email, false), key: "a" })
      }
      break
    }
    case "reauthentication":
    case "email":
      messages.push({ to: email, mail: T.code(d.token), key: "a" })
      break
    default: {
      const n = T.notice(type)
      if (!n) return NextResponse.json({})
      messages.push({ to: email, mail: n, key: "a" })
    }
  }

  for (const m of messages) {
    const r = await sendEmail({
      to: m.to,
      subject: m.mail.subject,
      html: m.mail.html,
      text: m.mail.text,
      tag: type,
      idempotencyKey: hookId ? `${hookId}-${m.key}` : undefined,
    })
    if (!r.ok) {
      console.error("send-email hook: Resend refused", { type, status: r.status })
      return fail(500, "Could not send the email. Please try again in a moment.")
    }
  }
  return NextResponse.json({})
}
