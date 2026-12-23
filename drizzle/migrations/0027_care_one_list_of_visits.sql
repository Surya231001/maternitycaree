-- A booking confirmed for today always appears on today's board, whoever made it. Today's board is the one truth for today.
create function public.cc_visit_to_board() returns trigger language plpgsql security definer set search_path=public as $$
declare v_doc text; v_time time; v_row public.cc_day_visits;
begin
 if new.child_id is not null then return null; end if;
 if new.status='confirmed' and (new.confirmed_for at time zone 'Asia/Kolkata')::date=public.cc_day_date() then
  v_time := (new.confirmed_for at time zone 'Asia/Kolkata')::time;
  v_doc := coalesce(new.doctor_id,(select 'doc-'||a.staff_id from public.cc_care_assignments a where a.sandbox_id=new.sandbox_id and a.patient_id=new.patient_id and a.assignment_role='owner' and a.active limit 1));
  if not exists(select 1 from public.cc_day_status d where d.sandbox_id=new.sandbox_id and d.id=v_doc) then return null; end if;
  select * into v_row from public.cc_day_visits where sandbox_id=new.sandbox_id and patient_id=new.patient_id order by at_time limit 1 for update;
  if not found then
   insert into public.cc_day_visits(sandbox_id,id,patient_id,name,phone_only,kind,doctor_id,at_time,state,first_time,handled_by,updated_at)
    select new.sandbox_id,'visit-'||new.id,p.id,p.full_name,not p.has_smartphone,upper(left(new.type,1))||substr(new.type,2),v_doc,v_time,'booked',v_time,new.handled_by,now()
     from public.cc_profiles p where p.sandbox_id=new.sandbox_id and p.id=new.patient_id;
  elsif v_row.state in ('booked','offered','moved','cancelled','other_day','later') and (v_row.doctor_id,v_row.at_time)<>(v_doc,v_time) then
   update public.cc_day_visits set doctor_id=v_doc,at_time=v_time,offers='[]',later_on=null,later_time=null,updated_at=now(),
    state=case when id='visit-'||new.id and state='booked' then 'booked' else 'moved' end where sandbox_id=new.sandbox_id and id=v_row.id;
  end if;
 elsif tg_op='UPDATE' and old.status='confirmed' and new.status in ('cancelled','declined') then
  update public.cc_day_visits set state='cancelled',offers='[]',reason=coalesce(nullif(new.status_reason,''),'She cancelled'),updated_at=now()
   where sandbox_id=new.sandbox_id and id='visit-'||new.id and state in ('booked','offered','moved');
 end if;
 return null;
end $$;
revoke all on function public.cc_visit_to_board() from public,anon,authenticated;
create trigger cc_visit_to_board after insert or update of status,confirmed_for,doctor_id on public.cc_appointments for each row execute function public.cc_visit_to_board();

-- Meenakshi's scan this morning was booked, but it was never on the board. Now it is, in every open demo.
insert into public.cc_day_visits(sandbox_id,id,patient_id,name,phone_only,kind,doctor_id,at_time,state,first_time,handled_by,updated_at)
 select a.sandbox_id,'visit-'||a.id,p.id,p.full_name,not p.has_smartphone,'Dating scan',d.id,(a.confirmed_for at time zone 'Asia/Kolkata')::time,'arrived',(a.confirmed_for at time zone 'Asia/Kolkata')::time,a.handled_by,now()
 from public.cc_appointments a join public.cc_profiles p on p.sandbox_id=a.sandbox_id and p.id=a.patient_id
  join public.cc_care_assignments c on c.sandbox_id=a.sandbox_id and c.patient_id=a.patient_id and c.assignment_role='owner' and c.active
  join public.cc_day_status d on d.sandbox_id=a.sandbox_id and d.id='doc-'||c.staff_id
 where a.id='meenakshi-scan' and a.status='confirmed' on conflict do nothing;
-- Sunita has a routine visit today. The one with scheduling is for her blood test, not a second routine visit.
update public.cc_appointments set type='repeat haemoglobin test' where id='sunita-visit' and type='routine visit';
-- A doctor sees today's visit of every mother in her care, even when another doctor is seeing her.
do $mig$
declare src text; a text := $a$(role_name='clinician' and (d.staff_id=pid or x.state='asked'))$a$;
begin
 src := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure);
 if (length(src)-length(replace(src,a,'')))/length(a)<>1 then raise exception 'Expected one line'; end if;
 execute replace(src,a,$b$(role_name='clinician' and (d.staff_id=pid or x.state='asked' or public.cc_assigned(sid,pid,x.patient_id)))$b$);
end $mig$;
