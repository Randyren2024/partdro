-- Add Arabic (ar) and Portuguese (pt) to content table locale check constraints.
-- The existing inline CHECK constraint `locale in ('en','de','es','fr')` is
-- replaced with `locale in ('en','de','es','fr','ar','pt')` on all three
-- content tables. The constraint name is auto-generated as
-- <table>_<column>_check (e.g. content_products_locale_check), so we drop it
-- explicitly by name before recreating with the expanded locale list.

DO $$
BEGIN
    EXECUTE 'ALTER TABLE public.content_products DROP CONSTRAINT content_products_locale_check';
EXCEPTION WHEN OTHERS THEN
    -- Constraint may not exist yet; ignore
END $$;

ALTER TABLE public.content_products
  ADD CONSTRAINT content_products_locale_check CHECK (locale IN ('en','de','es','fr','ar','pt'));

DO $$
BEGIN
    EXECUTE 'ALTER TABLE public.content_news DROP CONSTRAINT content_news_locale_check';
EXCEPTION WHEN OTHERS THEN
    -- Constraint may not exist yet; ignore
END $$;

ALTER TABLE public.content_news
  ADD CONSTRAINT content_news_locale_check CHECK (locale IN ('en','de','es','fr','ar','pt'));

DO $$
BEGIN
    EXECUTE 'ALTER TABLE public.content_landing_pages DROP CONSTRAINT content_landing_pages_locale_check';
EXCEPTION WHEN OTHERS THEN
    -- Constraint may not exist yet; ignore
END $$;

ALTER TABLE public.content_landing_pages
  ADD CONSTRAINT content_landing_pages_locale_check CHECK (locale IN ('en','de','es','fr','ar','pt'));
