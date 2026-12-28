-- Learned terminology now stays on each device, so the shared library is retired.
-- Deploy the edge function first: older versions still read and write this table.
drop function if exists public.upsert_shared_terminology(text, text, text, uuid);
drop table if exists public.shared_terminology;
drop function if exists public.update_shared_terminology_updated_at();
