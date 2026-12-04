-- Restore the inquiry storage/rate-limit tables that were lost when the old
-- `partdro_strapi` project was deleted. The form posts to /api/inquiry, which
-- inserts here with the service-role key.

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  company text,
  country text,
  message text not null,
  type text not null default 'contact',
  product_slug text,
  gclid text,
  gbraid text,
  wbraid text,
  dclid text,
  fbclid text,
  gclid_captured_at timestamptz,
  first_visit_at timestamptz,
  first_referrer text,
  first_landing_page text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_term text,
  utm_content text,
  page_path text,
  landing_page text,
  referrer text,
  created_at timestamptz not null default now()
);

create index if not exists inquiries_created_at_idx on public.inquiries (created_at desc);
create index if not exists inquiries_email_idx on public.inquiries (email);

-- Fixed-window rate limiting for /api/inquiry (ip + email buckets).
create table if not exists public.inquiry_rate_limits (
  key_hash text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Server-only tables: the Nitro route uses the service-role key, which bypasses RLS.
alter table public.inquiries enable row level security;
alter table public.inquiry_rate_limits enable row level security;

-- notify_inquiry_insert() already exists and reads inquiry_webhook_secret from Vault.
drop trigger if exists trg_inquiry_notify on public.inquiries;
create trigger trg_inquiry_notify
after insert on public.inquiries
for each row
execute function public.notify_inquiry_insert();
