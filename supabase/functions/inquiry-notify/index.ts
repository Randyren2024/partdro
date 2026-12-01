/**
 * inquiries INSERT → DirectMail 邮件 + 飞书卡片通知。
 *
 * 由 Supabase 数据库触发器（pg_net）调用，不经过 Cloudflare Workers，
 * 因此不受 Workers CPU 时间限制。
 *
 * 必需的环境变量（Supabase Edge Function secrets）：
 *   INQUIRY_WEBHOOK_SECRET        与数据库触发器共享的请求密钥
 *   DIRECTMAIL_ACCESS_KEY_ID      阿里云 AccessKeyId
 *   DIRECTMAIL_ACCESS_KEY_SECRET  阿里云 AccessKeySecret
 *   DIRECTMAIL_ACCOUNT            已验证的发信地址，如 report@edm.droneworld.tech
 *   INQUIRY_NOTIFY_TO             收件人，默认 info@droneworld.tech
 *   FEISHU_APP_ID / FEISHU_APP_SECRET / FEISHU_OPEN_ID
 *
 * 可选：
 *   DIRECTMAIL_REGION             默认 cn-hangzhou
 *   DIRECTMAIL_ENDPOINT           默认 https://dm.aliyuncs.com/
 *   INQUIRY_REPLY_URL             设置后卡片显示“起草回复”按钮
 */

const FEISHU_API = 'https://open.feishu.cn/open-apis'
const DIRECTMAIL_API_VERSION = '2015-11-23'

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeMd(value: string): string {
  return value.replace(/([*_~`])/g, '\\$1')
}

async function safeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  const left = new Uint8Array(ha)
  const right = new Uint8Array(hb)
  let diff = 0
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i]
  return diff === 0
}

function percentEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(/\+/g, '%20')
    .replace(/\*/g, '%2A')
    .replace(/%7E/g, '~')
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
}

async function hmacBase64(secret: string, message: string, hash: 'SHA-1' | 'SHA-256'): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
}

async function rpcSignature(params: Record<string, string>, accessKeySecret: string): Promise<string> {
  const canonical = Object.keys(params)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join('&')
  const stringToSign = `POST&${percentEncode('/')}&${percentEncode(canonical)}`
  return hmacBase64(`${accessKeySecret}&`, stringToSign, 'SHA-1')
}

async function sendDirectMail(record: Record<string, unknown>, subject: string): Promise<void> {
  const accessKeyId = Deno.env.get('DIRECTMAIL_ACCESS_KEY_ID') ?? ''
  const accessKeySecret = Deno.env.get('DIRECTMAIL_ACCESS_KEY_SECRET') ?? ''
  const account = Deno.env.get('DIRECTMAIL_ACCOUNT') ?? ''
  if (!accessKeyId || !accessKeySecret || !account) {
    throw new Error('DirectMail credentials not configured')
  }

  const fields = Object.entries(record)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .map(([key, value]) => [key, String(value)] as [string, string])

  const visitorEmail = String(record.email || '')
  const rows = fields
    .map(
      ([key, value]) =>
        `<tr><td style="padding:6px 12px;font-weight:600;background:#f6f7f9;border:1px solid #e5e7eb;white-space:nowrap">${escapeHtml(key)}</td><td style="padding:6px 12px;border:1px solid #e5e7eb">${escapeHtml(value)}</td></tr>`,
    )
    .join('')
  const replyHint = visitorEmail
    ? `<p style="margin-top:12px">Reply directly to: <a href="mailto:${escapeHtml(visitorEmail)}">${escapeHtml(visitorEmail)}</a></p>`
    : ''
  const htmlBody =
    `<div style="font-family:system-ui,'Segoe UI',sans-serif;color:#111">` +
    `<h2 style="margin:0 0 12px">New inquiry received</h2>` +
    `<table style="border-collapse:collapse;font-size:14px">${rows}</table>${replyHint}` +
    `<p style="color:#6b7280;font-size:12px;margin-top:16px">Sent automatically from the Partdro website contact form.</p>` +
    `</div>`
  const textBody = fields.map(([key, value]) => `${key}: ${value}`).join('\n')

  const params: Record<string, string> = {
    AccessKeyId: accessKeyId,
    Action: 'SingleSendMail',
    Format: 'JSON',
    RegionId: Deno.env.get('DIRECTMAIL_REGION') || 'cn-hangzhou',
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: crypto.randomUUID(),
    SignatureVersion: '1.0',
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    Version: DIRECTMAIL_API_VERSION,
    AccountName: account,
    AddressType: '1',
    ReplyToAddress: 'true',
    ToAddress: Deno.env.get('INQUIRY_NOTIFY_TO') || 'info@droneworld.tech',
    Subject: subject,
    HtmlBody: htmlBody,
    TextBody: textBody,
  }
  params.Signature = await rpcSignature(params, accessKeySecret)

  const response = await fetch(Deno.env.get('DIRECTMAIL_ENDPOINT') || 'https://dm.aliyuncs.com/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  })
  const raw = await response.text()
  let parsed: Record<string, unknown> = {}
  try {
    parsed = JSON.parse(raw)
  } catch {
    // Non-JSON error body; keep raw text for the error message.
  }
  if (!response.ok || parsed.Code) {
    throw new Error(
      `DirectMail failed (${response.status}): ${String(parsed.Code || '')} ${String(parsed.Message || raw).slice(0, 300)}`,
    )
  }
}

async function replyToken(secret: string, id: string): Promise<string> {
  const token = await hmacBase64(secret, `reply:${id}`, 'SHA-256')
  return token.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32)
}

async function sendFeishuCard(record: Record<string, unknown>): Promise<void> {
  const appId = Deno.env.get('FEISHU_APP_ID') ?? ''
  const appSecret = Deno.env.get('FEISHU_APP_SECRET') ?? ''
  const openId = Deno.env.get('FEISHU_OPEN_ID') ?? ''
  if (!appId || !appSecret || !openId) {
    throw new Error('Feishu credentials not configured')
  }

  const fields = Object.entries(record)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
    .map(([key, value]) => [key, String(value)] as [string, string])

  const type = String(record.type || 'contact')
  const name = String(record.name || 'Website visitor')
  const subject = `[Partdro] New ${type} inquiry from ${name}`
  const md = (pairs: Array<[string, string]>): string =>
    pairs.map(([key, value]) => `**${escapeMd(key)}**\n${escapeMd(value)}`).join('\n')

  const elements: Array<Record<string, unknown>> = []
  if (fields.length > 4) {
    elements.push({
      tag: 'div',
      fields: fields.slice(0, 4).map(([key, value]) => ({
        is_short: true,
        text: { tag: 'lark_md', content: `**${escapeMd(key)}**\n${escapeMd(value)}` },
      })),
    })
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: md(fields.slice(4)) } })
  } else {
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: md(fields) } })
  }
  elements.push({ tag: 'hr' })

  const id = record.id === undefined || record.id === null ? '' : String(record.id)
  const replyUrl = Deno.env.get('INQUIRY_REPLY_URL') || ''
  const replySecret = Deno.env.get('INQUIRY_WEBHOOK_SECRET') || ''
  if (replyUrl && replySecret && id) {
    const url = new URL(replyUrl)
    url.searchParams.set('id', id)
    url.searchParams.set('t', await replyToken(replySecret, id))
    elements.push({
      tag: 'action',
      actions: [
        {
          tag: 'button',
          text: { tag: 'plain_text', content: '起草回复（需我批准后发送）' },
          type: 'primary',
          url: url.toString(),
        },
      ],
    })
  }
  elements.push({
    tag: 'note',
    elements: [{ tag: 'plain_text', content: 'Sent automatically from the Partdro website contact form.' }],
  })

  const card = {
    config: { wide_screen_mode: true },
    header: { template: 'blue', title: { tag: 'plain_text', content: subject } },
    elements,
  }

  const tokenResponse = await fetch(`${FEISHU_API}/auth/v3/tenant_access_token/internal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
  })
  const token = (await tokenResponse.json().catch(() => ({}))) as {
    code?: number
    msg?: string
    tenant_access_token?: string
  }
  if (token.code !== 0 || !token.tenant_access_token) {
    throw new Error(`Feishu auth failed: ${token.code} ${token.msg}`)
  }

  const messageResponse = await fetch(`${FEISHU_API}/im/v1/messages?receive_id_type=open_id`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      Authorization: `Bearer ${token.tenant_access_token}`,
    },
    body: JSON.stringify({ receive_id: openId, msg_type: 'interactive', content: JSON.stringify(card) }),
  })
  const message = (await messageResponse.json().catch(() => ({}))) as { code?: number; msg?: string }
  if (message.code !== 0) {
    throw new Error(`Feishu send failed: ${message.code} ${message.msg}`)
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const expected = Deno.env.get('INQUIRY_WEBHOOK_SECRET') ?? ''
  if (!expected) return json({ error: 'INQUIRY_WEBHOOK_SECRET not configured' }, 503)
  const received = request.headers.get('x-webhook-secret') || ''
  if (!(await safeEqual(expected, received))) {
    return json({ error: 'invalid webhook secret' }, 401)
  }

  let payload: {
    type?: string
    table?: string
    record?: Record<string, unknown> | null
  }
  try {
    payload = await request.json()
  } catch {
    return json({ error: 'invalid json' }, 400)
  }

  if (!payload?.record) return json({ ok: true, skipped: 'no record' })
  if (payload.type && payload.type !== 'INSERT') return json({ ok: true, skipped: payload.type })
  if (payload.table && payload.table !== 'inquiries') return json({ ok: true, skipped: payload.table })

  const record = payload.record
  const subject = `[Partdro] New ${String(record.type || 'contact')} inquiry from ${String(record.name || 'Website visitor')}`

  const [email, feishu] = await Promise.allSettled([
    sendDirectMail(record, subject),
    sendFeishuCard(record),
  ])

  const emailOk = email.status === 'fulfilled'
  const feishuOk = feishu.status === 'fulfilled'
  const result = {
    ok: emailOk || feishuOk,
    id: record.id ?? null,
    email: emailOk ? 'sent' : String((email as PromiseRejectedResult).reason?.message ?? email.reason),
    feishu: feishuOk ? 'sent' : String((feishu as PromiseRejectedResult).reason?.message ?? feishu.reason),
  }
  console.log('[inquiry-notify]', JSON.stringify(result))

  return json(result, result.ok ? 200 : 502)
})
