-- A call nobody answers must leave a trace, so the front desk can expect her and the team can try again.
-- The results also need numbers that move within days, because births take months to show.
alter table public.cc_day_visits add column calls integer not null default 0;

-- Only the listed lines change; the migration stops if one of them is missing.
do $$
declare f record; src text; a text[]; begin
 for f in select * from (values
  ('public.cc_ops(text,text,jsonb)'::regprocedure, array[
   'elsif p_action in (''day_offer'',''day_settle'',''day_cancel'') then', 'elsif p_action in (''day_offer'',''day_settle'',''day_cancel'',''day_no_answer'') then',
   '  if p_action=''day_offer'' then', '  if p_action=''day_no_answer'' then
   if role_name<>''coordinator'' then raise exception ''Not allowed for this role''; end if;
   update public.cc_day_visits set calls=calls+1,handled_by=pid,updated_at=now() where sandbox_id=sid and id=v_visit.id;
   perform public.cc_log(sid,pid,''visit_call_no_answer'',''day_visits'',v_visit.id);
  elsif p_action=''day_offer'' then',
   '''offers'',x.offers,''reason'',x.reason)', '''offers'',x.offers,''reason'',x.reason,''calls'',x.calls)']),
  ('public.cc_results(text)'::regprocedure, array[
   '''urgent_minutes'',', '''day_affected'',(select count(*) from public.cc_day_visits v where v.sandbox_id=sid and (v.state in (''moved'',''offered'',''cancelled'') or (v.state=''booked'' and not public.cc_day_free(sid,v.doctor_id,v.at_time,v.id)))),
   ''plans_known'',(select count(*) from public.cc_stays where sandbox_id=sid and plan<>''not_asked''),
   ''plans_total'',(select count(*) from public.cc_stays where sandbox_id=sid),
   ''urgent_minutes'','])) v(fn,pairs)
 loop
  src := pg_get_functiondef(f.fn); a := f.pairs;
  for i in 1..array_length(a,1)/2 loop
   if position(a[2*i-1] in src)=0 then raise exception 'Expected line not found in %', f.fn; end if;
   src := replace(src,a[2*i-1],a[2*i]);
  end loop;
  execute src;
 end loop;
end $$;
