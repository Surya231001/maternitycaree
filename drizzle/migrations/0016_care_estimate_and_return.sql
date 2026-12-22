-- Two things to settle with each mother before the birth: a written cost estimate, and the baby's checks afterwards.
-- Why: cost is a common reason to change hospital, and many mothers go to their parents' home but come back months later.
alter table public.cc_stays
 add column estimate_given boolean not null default false,
 add column after_birth text not null default 'not_asked' check (after_birth in ('not_asked','here','elsewhere'));
update public.cc_stays set estimate_given=true, after_birth='here' where patient_id in ('asha','farah');

-- Each new space copies the two answers, the care team can save them, and only the care team reads them.
-- The rest of both functions stays exactly as it was; the migration stops if the expected lines are missing.
do $$
declare f record; src text; a text[]; begin
 for f in select * from (values
  ('public.cc_clone_day(uuid)'::regprocedure, array[
   'insert into public.cc_stays select p_sid,patient_id,plan,reason,asked_by,asked_at from', 'insert into public.cc_stays select p_sid,patient_id,plan,reason,asked_by,asked_at,estimate_given,after_birth from']),
  ('public.cc_ops(text,text,jsonb)'::regprocedure, array[
   'asked_by=pid,asked_at=now()', 'asked_by=pid,asked_at=now(),
   estimate_given=coalesce((p_payload->>''estimate_given'')::boolean,estimate_given),after_birth=coalesce(p_payload->>''after_birth'',after_birth)',
   '''plan'',x.plan,''reason'',x.reason,''asked_at'',x.asked_at', '''plan'',x.plan,''reason'',x.reason,''asked_at'',x.asked_at,''estimate_given'',x.estimate_given,''after_birth'',x.after_birth'])) v(fn,pairs)
 loop
  src := pg_get_functiondef(f.fn); a := f.pairs;
  for i in 1..array_length(a,1)/2 loop
   if position(a[2*i-1] in src)=0 then raise exception 'Expected line not found in %', f.fn; end if;
   src := replace(src,a[2*i-1],a[2*i]);
  end loop;
  execute src;
 end loop;
end $$;
