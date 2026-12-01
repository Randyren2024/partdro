-- inquiries INSERT -> Supabase Edge Function `inquiry-notify`
-- (DirectMail 邮件 + 飞书卡片), called asynchronously through pg_net.
--
-- The shared secret is stored in Supabase Vault under `inquiry_webhook_secret`.
-- Create or rotate it out-of-band (never commit the value):
--
--   select vault.create_secret('<secret>', 'inquiry_webhook_secret',
--     'Shared secret for the inquiries INSERT webhook');
--
-- This migration is idempotent.

create or replace function public.notify_inquiry_insert()
returns trigger
language plpgsql
security definer
set search_path = public, net, vault
as $$
declare
  v_secret text;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'inquiry_webhook_secret'
   limit 1;

  if v_secret is null then
    raise warning 'inquiry_webhook_secret is missing from vault; skipping inquiry notification';
    return new;
  end if;

  perform net.http_post(
    url := 'https://npxpxlosubxgkgsbyfnv.supabase.co/functions/v1/inquiry-notify',
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', 'inquiries',
      'schema', 'public',
      'record', to_jsonb(new)
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', v_secret
    ),
    timeout_milliseconds := 15000
  );

  return new;
end;
$$;

drop trigger if exists trg_inquiry_notify on public.inquiries;
create trigger trg_inquiry_notify
after insert on public.inquiries
for each row
execute function public.notify_inquiry_insert();
