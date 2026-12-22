create index cc_session_active_profile_idx on public.cc_demo_sessions(sandbox_id,active_profile_id);
create trigger cc_sandboxes_updated before update on public.cc_sandboxes for each row execute function public.touch_updated_at();
create extension if not exists pg_cron;
select cron.schedule('care-companion-expired-spaces','0 * * * *', $$delete from public.cc_sandboxes where not is_template and expires_at <= now()$$);