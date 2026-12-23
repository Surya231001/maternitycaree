-- Opening an urgent report is not answering it. If nobody replies in time, it moves to the backup doctor, opened or not.
do $mig$
declare src text;
 a text := $a$a.urgency='urgent' and a.status='saved' and a.due_at<now() and a.owner_id<>a.backup_id loop
  update public.cc_alerts set owner_id=backup_id where$a$;
begin
 src := pg_get_functiondef('public.cc_care(text,text,jsonb)'::regprocedure);
 if (length(src)-length(replace(src,a,'')))/length(a)<>1 then raise exception 'Expected one line'; end if;
 execute replace(src,a,$b$a.urgency='urgent' and a.status in ('saved','seen') and a.due_at<now() and a.owner_id<>a.backup_id loop
  update public.cc_alerts set owner_id=backup_id,status='saved' where$b$);
end $mig$;

-- The sample same-day report was opened, unanswered and past its 4 hours. Start it at 3 hours, so a new demo shows one late report.
update public.cc_symptom_reports r set created_at=r.created_at+interval '2 hours',started_at=r.started_at+interval '2 hours'
 from public.cc_sandboxes b where b.id=r.sandbox_id and b.is_template and r.id='report-lakshmi';
update public.cc_alerts a set created_at=a.created_at+interval '2 hours',due_at=a.due_at+interval '2 hours',acknowledged_at=a.acknowledged_at+interval '2 hours'
 from public.cc_sandboxes b where b.id=a.sandbox_id and b.is_template and a.id='alert-lakshmi';
update public.cc_alert_events e set occurred_at=e.occurred_at+interval '2 hours'
 from public.cc_sandboxes b where b.id=e.sandbox_id and b.is_template and e.alert_id='alert-lakshmi';

-- Least privilege. The site calls cc_ops, cc_demo, cc_story and cc_results only; the inner functions and the tables are closed to visitors.
revoke execute on function public.cc_care(text,text,jsonb), public.cc_more(text,text,jsonb), public.cc_health(text,text,jsonb), public.cc_impact(text) from public,anon,authenticated;
revoke execute on function public.handle_new_user() from public,anon,authenticated;
do $mig$
declare t text;
begin
 for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'cc\_%' loop
  execute format('revoke all on table public.%I from public,anon,authenticated',t);
 end loop;
end $mig$;
alter function public.cc_urgency_rank(text) set search_path=public;
create index if not exists cc_day_visits_doctor_idx on public.cc_day_visits(sandbox_id,doctor_id);
