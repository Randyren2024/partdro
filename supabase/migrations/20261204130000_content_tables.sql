-- Content tables: Supabase is the source of truth after removing Strapi.
-- The Nuxt build exports published rows to content/*.json (see scripts/export-supabase-content.mjs).
-- `data` keeps the exact Strapi row shape so the existing composables render unchanged.

create table if not exists public.content_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  locale text not null check (locale in ('en', 'de', 'es', 'fr')),
  status text not null default 'published' check (status in ('draft', 'published', 'hidden')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (slug, locale)
);

create table if not exists public.content_news (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  locale text not null check (locale in ('en', 'de', 'es', 'fr')),
  status text not null default 'published' check (status in ('draft', 'published', 'hidden')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (slug, locale)
);

create table if not exists public.content_landing_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  locale text not null check (locale in ('en', 'de', 'es', 'fr')),
  status text not null default 'published' check (status in ('draft', 'published', 'hidden')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (slug, locale)
);

create index if not exists content_products_status_idx on public.content_products (status, locale);
create index if not exists content_news_status_idx on public.content_news (status, locale, published_at desc);
create index if not exists content_landing_pages_status_idx on public.content_landing_pages (status, locale);

-- Keep updated_at fresh for sitemap lastmod and change detection.
create or replace function public.touch_content_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_content_products_touch on public.content_products;
create trigger trg_content_products_touch before update on public.content_products
for each row execute function public.touch_content_updated_at();

drop trigger if exists trg_content_news_touch on public.content_news;
create trigger trg_content_news_touch before update on public.content_news
for each row execute function public.touch_content_updated_at();

drop trigger if exists trg_content_landing_pages_touch on public.content_landing_pages;
create trigger trg_content_landing_pages_touch before update on public.content_landing_pages
for each row execute function public.touch_content_updated_at();

-- Published content is public (the storefront is public). Drafts stay private;
-- the service role used by Supabase Studio and the admin bypasses RLS.
alter table public.content_products enable row level security;
alter table public.content_news enable row level security;
alter table public.content_landing_pages enable row level security;

drop policy if exists "public read published products" on public.content_products;
create policy "public read published products" on public.content_products
  for select using (status = 'published');

drop policy if exists "public read published news" on public.content_news;
create policy "public read published news" on public.content_news
  for select using (status = 'published');

drop policy if exists "public read published landing pages" on public.content_landing_pages;
create policy "public read published landing pages" on public.content_landing_pages
  for select using (status = 'published');
