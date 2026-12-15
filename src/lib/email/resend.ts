/* Sends one email through Resend. Server code only: the key and sender come from the environment. */
export const EMAIL_FROM = process.env.EMAIL_FROM || "Sloe <noreply@sloe.my.id>"
export const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || "support@sloe.my.id"

export type SendInput = {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
  tag?: string
  idempotencyKey?: string
}

export async function sendEmail(input: SendInput): Promise<{ ok: true } | { ok: false; status: number }> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { ok: false, status: 0 }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [input.to],
      reply_to: input.replyTo || EMAIL_REPLY_TO,
      subject: input.subject,
      html: input.html,
      text: input.text,
      ...(input.tag ? { tags: [{ name: "kind", value: input.tag }] } : {}),
    }),
  })
  return res.ok ? { ok: true } : { ok: false, status: res.status }
}
