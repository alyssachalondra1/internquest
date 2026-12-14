# Midtrans setup (paid plans)

Checkout is scaffolded but switched off until the keys below exist. Nothing in
the app grants a paid plan without them.

## 1. Environment variables

| Variable | Required | Notes |
|---|---|---|
| `MIDTRANS_SERVER_KEY` | yes | Production key (`Mid-server-...`) for live money; a `SB-Mid-server-...` key means sandbox. Server-only — never `NEXT_PUBLIC_*`. |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Already used by delete-account. Needed to write `passes`. |
| `NEXT_PUBLIC_APP_URL` | yes | Used for the Midtrans `finish` callback. |

The environment is read from the key itself: a key starting with `Mid-` sends
Snap to `app.midtrans.com`, a `SB-Mid-` key sends it to the sandbox. There is no
separate production flag.

Snap is opened with `enabled_payments` from `ENABLED_PAYMENTS` in
`src/lib/midtrans.ts`. Default: the six channels the account has activated
(`gopay`, `echannel` (Mandiri), `bni_va`, `bri_va`, `permata_va`, `cimb_va`).

To add QRIS or ShopeePay (14 Dec 2026):
1. Activate the channel in the Midtrans dashboard (Settings → Payment, request
   activation, wait for approval).
2. Set `MIDTRANS_ENABLED_PAYMENTS=other_qris,gopay,shopeepay,echannel,bni_va,bri_va,permata_va,cimb_va`
   in Vercel (Production) and redeploy.
3. Nothing else: the "how to pay" sentences on /pricing and /refund are built
   from the same list, so they change with it.

Do not list a channel before it is active: the copy would promise a method the
checkout cannot show.

## 2. Database

Apply `supabase/migrations/0005_passes.sql`. It creates the `passes` table, RLS,
and the `apply_paid_pass` function that grants the plan.

`passes` has **no insert/update policy** on purpose: only the service role writes
it. A signed-in client cannot create or edit a pass.

## 3. Webhook

Point the Midtrans notification URL at:

```
https://<your-domain>/api/midtrans/webhook
```

The route checks, in order:

1. `signature_key` = `sha512(order_id + status_code + gross_amount + server_key)`.
2. The stored `amount` equals the notified `gross_amount`.
3. The pass is still `pending` (paid rows are acknowledged and skipped).

Only then does it mark the pass paid and call `apply_paid_pass`, which sets the
plan and tops up `ai_credits`. Replays are safe.

## 4. What the UI does today

- `/pricing` shows the quota meter when signed in.
- Plus / Pro buttons call `createCheckout` only when `isConfigured()` is true.
- With no key, the buttons stay as links to signup and the page says checkout
  opens soon.

## 5. Still to do before taking real money

- Expiry sweep for abandoned `pending` passes (Midtrans sends `expire`, but a
  cron guard is safer).
- Receipt email on `paid`.
- Refund path: `refund` status is recognised in the table but not handled yet.
