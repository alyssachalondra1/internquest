/* Auth emails (confirm signup, login link, password reset, email change, invite, code),
   styled like the public landing page: pastel pink to lavender, white rounded card,
   Momo, one purple accent. Email clients ignore most CSS, so everything is inline,
   laid out with tables, and every gradient has a solid colour behind it. */

const SITE = "https://sloe.my.id"
const C = {
  bg: "#fff7fd",
  heroA: "#ffd3f3",
  heroC: "#e6dcff",
  ink: "#241238",
  muted: "#5f4f74",
  line: "#f1dffb",
  accent: "#5a3df0",
  tint: "#efe6ff",
  tintInk: "#4a2fd0",
}
const HD = "'Baloo 2','Arial Rounded MT Bold',Arial,sans-serif"
const BD = "'Plus Jakarta Sans',-apple-system,'Segoe UI',Roboto,Arial,sans-serif"

export type Email = { subject: string; html: string; text: string }

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

type Layout = {
  preview: string
  title: string
  intro: string
  button?: { label: string; url: string }
  code?: string
  after?: string
  footnote: string
  mascot?: "wave" | "cool"
}

function layout(o: Layout): string {
  const momo = SITE + "/email/momo-" + (o.mascot ?? "wave") + ".png"
  const button = o.button
    ? `<tr><td align="center" style="padding:8px 0 6px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td align="center" bgcolor="${C.accent}" style="border-radius:999px;background:${C.accent};background-image:linear-gradient(180deg,#7259ff 0%,${C.accent} 100%);box-shadow:0 10px 24px -10px rgba(90,61,240,.7)">
            <a href="${esc(o.button.url)}" target="_blank" style="display:inline-block;padding:15px 34px;font-family:${BD};font-size:16px;font-weight:700;line-height:20px;color:#ffffff;text-decoration:none;border-radius:999px">${esc(o.button.label)}</a>
          </td>
        </tr></table>
      </td></tr>`
    : ""
  const code = o.code
    ? `<tr><td align="center" style="padding:6px 0 4px">
        <div style="display:inline-block;padding:14px 26px;border-radius:18px;background:${C.tint};font-family:${HD};font-size:34px;font-weight:700;letter-spacing:8px;color:${C.tintInk}">${esc(o.code)}</div>
      </td></tr>`
    : ""
  const after = o.after
    ? `<tr><td style="padding:18px 0 0;font-family:${BD};font-size:13px;line-height:20px;color:${C.muted}">${o.after}</td></tr>`
    : ""
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(o.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preview)}&#8203;&#8199;&#65279;&#8203;&#8199;&#65279;&#8203;&#8199;&#65279;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};background-image:linear-gradient(180deg,${C.heroA} 0%,${C.heroC} 260px,${C.bg} 520px)">
<tr><td align="center" style="padding:34px 16px 40px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
    <tr><td align="center" style="padding:0 0 18px">
      <a href="${SITE}" target="_blank" style="font-family:${HD};font-size:30px;font-weight:700;color:${C.ink};text-decoration:none;letter-spacing:-.5px">sloe<span style="color:${C.accent}">.</span></a>
    </td></tr>
    <tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:32px;box-shadow:0 1px 2px rgba(36,18,56,.05),0 18px 40px -16px rgba(36,18,56,.22)">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td align="center" style="padding:30px 28px 0">
          <img src="${momo}" width="150" alt="Momo the sloth" style="display:block;width:150px;max-width:150px;height:auto;border:0">
        </td></tr>
        <tr><td style="padding:14px 32px 34px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr><td align="center" style="font-family:${HD};font-size:28px;line-height:34px;font-weight:700;color:${C.ink};padding:0 0 10px">${esc(o.title)}</td></tr>
            <tr><td align="center" style="font-family:${BD};font-size:15px;line-height:24px;color:${C.muted};padding:0 0 22px">${o.intro}</td></tr>
            ${button}${code}${after}
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:22px 18px 0;font-family:${BD};font-size:12px;line-height:19px;color:${C.muted}">
      ${o.footnote}<br><br>
      <a href="${SITE}" target="_blank" style="color:${C.tintInk};text-decoration:none;font-weight:600">sloe.my.id</a>
      &nbsp;·&nbsp; Beat the job game, lazily.<br>
      Questions? Reply to this email or write to <a href="mailto:support@sloe.my.id" style="color:${C.tintInk};text-decoration:none">support@sloe.my.id</a>.
    </td></tr>
  </table>
</td></tr>
</table>
</body></html>`
}

function linkFallback(url: string): string {
  return `Button not working? Copy this link into your browser:<br><a href="${esc(url)}" target="_blank" style="color:${C.tintInk};word-break:break-all">${esc(url)}</a>`
}

const NOT_YOU = "Didn't ask for this? You can ignore this email. Nothing changes until the link is used."

export function confirmSignup(url: string): Email {
  return {
    subject: "Confirm your email for Sloe",
    html: layout({
      preview: "One tap and your job hunt tracker is ready.",
      title: "Welcome to Sloe!",
      intro: "Momo is ready to keep track of your applications. Confirm your email and you're in.",
      button: { label: "Confirm my email", url },
      after: linkFallback(url),
      footnote: "You're getting this because this address was used to sign up at Sloe. " + NOT_YOU,
    }),
    text: `Welcome to Sloe!\n\nConfirm your email to start tracking your job applications:\n${url}\n\n${NOT_YOU}\n\nSloe · sloe.my.id`,
  }
}

export function loginLink(url: string): Email {
  return {
    subject: "Your Sloe login link",
    html: layout({
      preview: "Tap to log in. No password needed.",
      title: "Your login link",
      intro: "Tap the button to log in to Sloe. The link works once and expires soon.",
      button: { label: "Log in to Sloe", url },
      after: linkFallback(url),
      footnote: "Someone (hopefully you) asked to log in to Sloe with this address. " + NOT_YOU,
      mascot: "cool",
    }),
    text: `Log in to Sloe:\n${url}\n\nThe link works once and expires soon.\n\n${NOT_YOU}\n\nSloe · sloe.my.id`,
  }
}

export function resetPassword(url: string): Email {
  return {
    subject: "Reset your Sloe password",
    html: layout({
      preview: "Choose a new password for your Sloe account.",
      title: "Reset your password",
      intro: "Happens to the best of us. Tap the button to choose a new password.",
      button: { label: "Choose a new password", url },
      after: linkFallback(url),
      footnote: "Someone asked to reset the password for this Sloe account. " + NOT_YOU,
    }),
    text: `Reset your Sloe password:\n${url}\n\n${NOT_YOU}\n\nSloe · sloe.my.id`,
  }
}

export function invite(url: string): Email {
  return {
    subject: "You're invited to Sloe",
    html: layout({
      preview: "Track every application in one place, with Momo's help.",
      title: "You're invited!",
      intro: "Someone invited you to Sloe, the easy way to track job applications. Accept to set up your account.",
      button: { label: "Accept invite", url },
      after: linkFallback(url),
      footnote: "Not expecting this? You can ignore this email.",
    }),
    text: `You're invited to Sloe:\n${url}\n\nSloe · sloe.my.id`,
  }
}

export function changeEmail(url: string, newEmail: string, toCurrent: boolean): Email {
  const who = toCurrent ? "this is still your account" : "this new address is yours"
  return {
    subject: "Confirm your new email for Sloe",
    html: layout({
      preview: "Confirm the change to your Sloe email address.",
      title: "Confirm the change",
      intro: `Your Sloe account is moving to <b style="color:${C.ink}">${esc(newEmail)}</b>. Tap the button to confirm ${who}.`,
      button: { label: "Confirm email change", url },
      after: linkFallback(url),
      footnote: "Didn't ask for this? Ignore this email and your address stays the same. Then change your password to be safe.",
    }),
    text: `Confirm your Sloe email change to ${newEmail}:\n${url}\n\nDidn't ask for this? Ignore this email.\n\nSloe · sloe.my.id`,
  }
}

export function code(token: string): Email {
  return {
    subject: "Your Sloe verification code",
    html: layout({
      preview: "Your code: " + token,
      title: "Your verification code",
      intro: "Enter this code in Sloe to continue.",
      code: token,
      footnote: "Didn't ask for a code? You can ignore this email.",
      mascot: "cool",
    }),
    text: `Your Sloe verification code: ${token}\n\nSloe · sloe.my.id`,
  }
}

const NOTICES: Record<string, { subject: string; title: string; body: string }> = {
  password_changed_notification: {
    subject: "Your Sloe password was changed",
    title: "Password changed",
    body: "The password for your Sloe account was just changed.",
  },
  email_changed_notification: {
    subject: "Your Sloe email was changed",
    title: "Email changed",
    body: "The email address for your Sloe account was just changed.",
  },
  phone_changed_notification: {
    subject: "Your Sloe phone number was changed",
    title: "Phone number changed",
    body: "The phone number on your Sloe account was just changed.",
  },
  identity_linked_notification: {
    subject: "A login method was added to Sloe",
    title: "New login method",
    body: "A new way to log in was connected to your Sloe account.",
  },
  identity_unlinked_notification: {
    subject: "A login method was removed from Sloe",
    title: "Login method removed",
    body: "A way to log in was removed from your Sloe account.",
  },
  mfa_factor_enrolled_notification: {
    subject: "Two-step login turned on for Sloe",
    title: "Two-step login added",
    body: "A two-step login method was added to your Sloe account.",
  },
  mfa_factor_unenrolled_notification: {
    subject: "Two-step login removed from Sloe",
    title: "Two-step login removed",
    body: "A two-step login method was removed from your Sloe account.",
  },
}

/* Security notices Supabase sends when they are switched on. Unknown kinds get null. */
export function notice(kind: string): Email | null {
  const n = NOTICES[kind]
  if (!n) return null
  const help = `If this was you, there's nothing to do. If not, <a href="${SITE}/login" style="color:${C.tintInk}">reset your password</a> and write to support@sloe.my.id.`
  return {
    subject: n.subject,
    html: layout({
      preview: n.body,
      title: n.title,
      intro: n.body,
      after: help,
      footnote: "This is a security notice about your Sloe account.",
      mascot: "cool",
    }),
    text: `${n.body}\n\nIf this wasn't you, reset your password at ${SITE}/login and write to support@sloe.my.id.\n\nSloe · sloe.my.id`,
  }
}
