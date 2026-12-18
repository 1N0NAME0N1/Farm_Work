-- Ensure anon role has zero table-level privileges on private customer/payment details.
begin;

revoke all on public.farm_job_private from anon;

notify pgrst, 'reload schema';
commit;
