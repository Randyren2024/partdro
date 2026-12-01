/**
 * Supabase Database Webhook 接收端（备用）：inquiries 表新增记录 → DirectMail 发信 + 飞书卡片通知。
 *
 * 生产环境的主链路已改为 Supabase Edge Function
 * `supabase/functions/inquiry-notify`：数据库触发器通过 pg_net 直接调用，
 * 不经过 Cloudflare Workers，因此不受 Workers CPU 时间限制。
 *
 * 本路由保留为本地/自托管 Nitro 或手动触发的兼容接收端。
 *
 * 链路（备用）：inquiries INSERT → Database Webhook POST /api/inquiry-webhook → 本路由
 */
import { timingSafeEqual } from 'node:crypto'
import { sendDirectMail } from '../utils/directmail'
import { sendFeishuInquiryCard } from '../utils/feishu'

interface SupabaseWebhookPayload {
  type?: string
  table?: string
  schema?: string
  record?: Record<string, unknown> | null
  old_record?: Record<string, unknown> | null
}

function assertWebhookSecret(event: any): void {
  const config = useRuntimeConfig(event)
  const expected = config.inquiryWebhookSecret
  if (!expected) throw createError({ statusCode: 503, statusMessage: 'INQUIRY_WEBHOOK_SECRET not configured' })
  const headers = event.headers || {}
  const got = headers['x-webhook-secret'] || headers['X-Webhook-Secret'] || ''
  const a = Buffer.from(expected), b = Buffer.from(String(got))
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid webhook secret' })
  }
}

function errorMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason)
}

export default defineEventHandler(async (event) => {
  assertMethod(event, ['POST'])
  assertWebhookSecret(event)

  const body = await readBody<SupabaseWebhookPayload>(event)
  if (!body?.record || body.type && body.type !== 'INSERT') {
    return { ok: true, skipped: body?.type || 'no record' }
  }

  const record = body.record
  const config = useRuntimeConfig(event)
  const subject = `[Partdro] New ${String(record.type || 'contact')} inquiry from ${String(record.name || 'Website visitor')}`

  const emailTask = async (): Promise<'directmail' | 'fc'> => {
    if (config.directmailAccessKeyId && config.directmailAccessKeySecret) {
      await sendDirectMail({
        accessKeyId: config.directmailAccessKeyId,
        accessKeySecret: config.directmailAccessKeySecret,
        account: config.directmailAccount,
        to: config.inquiryNotifyTo || 'info@droneworld.tech',
        region: config.directmailRegion,
      }, subject, record)
      return 'directmail'
    }

    // 未配置 DirectMail 时回退到原 FC 异步链路。
    if (config.inquiryAnalysisUrl) {
      const response = await fetch(config.inquiryAnalysisUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-secret': config.inquiryWebhookSecret || '',
          'x-fc-invocation-type': 'Async',
        },
        body: JSON.stringify({ type: 'INSERT', table: 'inquiries', record }),
        signal: AbortSignal.timeout(15_000),
      })
      if (!response.ok) throw new Error(`FC dispatch failed: ${response.status}`)
      return 'fc'
    }

    throw new Error('DirectMail is not configured')
  }

  const feishuTask = async (): Promise<void> => {
    if (!(config.feishuAppId && config.feishuAppSecret && config.feishuOpenId)) {
      throw new Error('Feishu is not configured')
    }
    await sendFeishuInquiryCard({
      appId: config.feishuAppId,
      appSecret: config.feishuAppSecret,
      openId: config.feishuOpenId,
    }, record, config.inquiryReplyUrl || '', config.inquiryWebhookSecret || '')
  }

  const [email, feishu] = await Promise.allSettled([emailTask(), feishuTask()])
  const emailOk = email.status === 'fulfilled'
  const feishuOk = feishu.status === 'fulfilled'
  const result = {
    ok: emailOk || feishuOk,
    id: record.id ?? null,
    email: emailOk ? email.value : errorMessage(email.reason),
    feishu: feishuOk ? 'sent' : errorMessage(feishu.reason),
  }

  console.log('[inquiry-webhook]', JSON.stringify(result))
  if (!result.ok) {
    throw createError({ statusCode: 502, statusMessage: 'Inquiry delivery failed' })
  }
  return result
})
