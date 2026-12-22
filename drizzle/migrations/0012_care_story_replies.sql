-- The API answers a function without a result with an empty body, which the demo's server can't read.
drop function public.cc_story(text);
create function public.cc_story(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid; reports text[]; alerts text[];
begin
 -- Checks the visitor session and works only on that visitor's space.
 perform public.cc_demo(p_token,'reset');
 select s.sandbox_id into sid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now() and not b.is_template;
 if sid is null then raise exception 'Visitor session expired'; end if;
 select coalesce(array_agg(id),'{}') into reports from public.cc_symptom_reports where sandbox_id=sid and patient_id='farah';
 select coalesce(array_agg(id),'{}') into alerts from public.cc_alerts where sandbox_id=sid and report_id=any(reports);
 delete from public.cc_alert_events where sandbox_id=sid and alert_id=any(alerts);
 delete from public.cc_alerts where sandbox_id=sid and id=any(alerts);
 delete from public.cc_symptom_reports where sandbox_id=sid and id=any(reports);
 delete from public.cc_readings where sandbox_id=sid and patient_id='farah' and source='home';
 update public.cc_demo_sessions set active_profile_id='farah' where sandbox_id=sid;
 perform public.cc_log(sid,'farah','story_started','profiles','farah');
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.cc_story(text) from public;
grant execute on function public.cc_story(text) to anon, authenticated, service_role;
