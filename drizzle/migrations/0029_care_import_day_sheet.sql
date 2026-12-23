-- Import today's visit sheet, so no visit is typed twice. Only the care coordinator imports.
-- The page reads the file; this matches each row to a mother, sorts it, and saves it. `src/domain/day-import.ts` holds the page's half.

-- The phone from the sheet, for matching and for Neha's call. Only the coordinator receives it.
-- A mother with no record is saved as phone only: she has no app, so Neha calls her.
alter table public.cc_day_visits add column phone text;
-- Each saved row's key (the file's id and its line), so a part sent twice adds nothing twice. A reset takes the keys with the visits.
create table public.cc_day_imports (
 sandbox_id uuid not null, key text not null, visit_id text not null, saved_at timestamptz not null default now(),
 -- Who saved it, and whether it changed a time. What happened today counts these, one line per sheet.
 actor_id text not null, changed boolean not null default false,
 primary key (sandbox_id,key),
 foreign key (sandbox_id,visit_id) references public.cc_day_visits(sandbox_id,id) on delete cascade);
alter table public.cc_day_imports enable row level security;
revoke all on table public.cc_day_imports from public,anon,authenticated;

-- Another visit already has this doctor at this time, or it is held for a mother choosing. Unlike cc_day_free, the doctor's own day doesn't count:
-- a visit with a doctor on leave is still added, and shows in Visits to sort out.
create function public.cc_day_taken(p_sid uuid, p_doctor text, p_time time, p_visit text) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.cc_day_visits v where v.sandbox_id=p_sid and v.id<>coalesce(p_visit,'')
  and ((v.doctor_id=p_doctor and v.at_time=p_time and v.state in ('booked','arrived','moved'))
   or (v.state='offered' and coalesce(v.offered_at,now())>now()-interval '30 minutes' and v.offers @> jsonb_build_array(jsonb_build_object('doctor_id',p_doctor,'time',to_char(p_time,'HH24:MI'))))))$$;
revoke all on function public.cc_day_taken(uuid,text,time,text) from public,anon,authenticated;

create function public.cc_norm_phone(p text) returns text language sql immutable set search_path=public as $$ select nullif(right(regexp_replace(coalesce(p,''),'\D','','g'),10),'') $$;
create function public.cc_norm_name(p text) returns text language sql immutable set search_path=public as $$
 select lower(btrim(regexp_replace(translate(coalesce(p,''),'’‘`',''''''''),'\s+',' ','g'))) $$;
revoke all on function public.cc_norm_phone(text), public.cc_norm_name(text) from public,anon,authenticated;

-- Where a row goes once Neha knows who she is: 'new', or one mother ('p:<record>' or 'v:<visit of a mother with no record>').
-- Groups: new, same (already on the board), different (time or doctor), cannot (time taken).
create function public.cc_day_import_place(p_sid uuid, r jsonb, p_who text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_time time := (r->>'time')::time; v_doc text := r->>'doctor_id'; v public.cc_day_visits; v_pid text; v_name text;
begin
 if p_who like 'p:%' then
  v_pid := substr(p_who,3);
  select p.full_name into v_name from public.cc_profiles p where p.sandbox_id=p_sid and p.id=v_pid;
  select * into v from public.cc_day_visits x where x.sandbox_id=p_sid and x.patient_id=v_pid order by x.at_time limit 1;
 elsif p_who like 'v:%' then
  select * into v from public.cc_day_visits x where x.sandbox_id=p_sid and x.id=substr(p_who,3) and x.patient_id is null;
  v_name := v.name;
 end if;
 if v.id is null then
  if public.cc_day_taken(p_sid,v_doc,v_time,null) then return jsonb_build_object('group','cannot','reason','That time is taken'); end if;
  return jsonb_build_object('group','new','patient_id',v_pid,'name',v_name);
 end if;
 if v.doctor_id=v_doc and v.at_time=v_time then
  return jsonb_build_object('group','same','patient_id',v.patient_id,'name',v_name,'visit',jsonb_build_object('id',v.id,'doctor_id',v.doctor_id,'time',to_char(v.at_time,'HH24:MI'))); end if;
 if public.cc_day_taken(p_sid,v_doc,v_time,v.id) then return jsonb_build_object('group','cannot','reason','That time is taken'); end if;
 -- Her visit is being sorted out on the board, or she is here: show the difference, but the import doesn't change it.
 return jsonb_build_object('group','different','patient_id',v.patient_id,'name',v_name,
  'visit',jsonb_build_object('id',v.id,'doctor_id',v.doctor_id,'time',to_char(v.at_time,'HH24:MI')),
  'locked',case when v.state='arrived' then 'She is here already' when v.state not in ('booked','moved') then 'Her visit today is being changed. Sort it out in Visits to sort out.' end);
end $$;
revoke all on function public.cc_day_import_place(uuid,jsonb,text) from public,anon,authenticated;

-- Where one row of the sheet goes. Never guesses: she is matched by herself only when the name matches and the phones are
-- the same or one is missing; exactly one such mother is her. Otherwise Neha picks: the same phone with another name,
-- the same name with another known phone, or two mothers who both match. Groups: new, same, different, pick, cannot (only: bad time, unknown doctor, time taken).
create function public.cc_day_import_row(p_sid uuid, r jsonb) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare v_time time; v_doc text := r->>'doctor_id'; v_phone text := public.cc_norm_phone(r->>'phone'); v_name text := public.cc_norm_name(r->>'name');
 v_batch text := split_part(r->>'key',':',1); c jsonb; v_who text := r->>'who'; e jsonb; out jsonb := '[]';
begin
 if coalesce(r->>'time','') !~ '^\d{2}:\d{2}$' then return jsonb_build_object('group','cannot','reason','Time must be between 9:00 and 4:30, on the hour or half hour'); end if;
 v_time := (r->>'time')::time;
 if v_time not between '09:00' and '16:30' or extract(minute from v_time) not in (0,30) then
  return jsonb_build_object('group','cannot','reason','Time must be between 9:00 and 4:30, on the hour or half hour'); end if;
 if not exists(select 1 from public.cc_day_status d where d.sandbox_id=p_sid and d.id=v_doc and d.kind='doctor') then
  return jsonb_build_object('group','cannot','reason','Unknown doctor'); end if;
 if v_name='' then return jsonb_build_object('group','cannot','reason','No mother’s name'); end if;
 -- Every mother this row could be, by phone or by name: registered mothers, and today's visits of mothers with no record.
 with m as (
  select 'p:'||p.id who,p.id patient_id,p.full_name name,public.cc_norm_phone(p.phone) phone,null::text visit_id
   from public.cc_profiles p join public.cc_user_roles u on u.sandbox_id=p.sandbox_id and u.profile_id=p.id and u.role='patient'
   where p.sandbox_id=p_sid and ((v_phone is not null and public.cc_norm_phone(p.phone)=v_phone) or public.cc_norm_name(p.full_name)=v_name)
  union all select 'v:'||x.id,null,x.name,public.cc_norm_phone(x.phone),x.id from public.cc_day_visits x
   where x.sandbox_id=p_sid and x.patient_id is null and ((v_phone is not null and public.cc_norm_phone(x.phone)=v_phone) or public.cc_norm_name(x.name)=v_name)),
 k as (select m.*, public.cc_norm_name(name)=v_name name_same, coalesce(phone=v_phone,false) phone_same, (phone is null or v_phone is null) phone_missing from m),
 s as (select k.*, name_same and (phone_same or phone_missing) sure from k)
 -- A mother added earlier from this same sheet counts only if she is surely the same: the page already lets two names share a phone.
 select coalesce(jsonb_agg(jsonb_build_object('who',who,'patient_id',patient_id,'name',name,'sure',sure,
   'why',case when sure then 'both' when name_same then 'name' else 'phone' end) order by name,who),'[]'::jsonb) into c
  from s where sure or visit_id is null or visit_id not like 'import-'||v_batch||'-%';
 if v_who is not null then
  if v_who<>'new' and not exists(select 1 from jsonb_array_elements(c) x where x->>'who'=v_who) then raise exception 'Pick one of the mothers shown'; end if;
  return public.cc_day_import_place(p_sid,r,v_who);
 end if;
 if jsonb_array_length(c)=0 then return public.cc_day_import_place(p_sid,r,'new'); end if;
 -- Exactly one mother with this name and phone is her, even if others share the phone or the name.
 if (select count(*) from jsonb_array_elements(c) x where (x->>'sure')::boolean)=1 then
  return public.cc_day_import_place(p_sid,r,(select x->>'who' from jsonb_array_elements(c) x where (x->>'sure')::boolean)); end if;
 -- Neha picks. For each mother, and for "she is new", what saving would do.
 for e in select value from jsonb_array_elements(c) loop
  out := out || jsonb_build_array((e - 'sure') || jsonb_build_object('place',public.cc_day_import_place(p_sid,r,e->>'who')));
 end loop;
 return jsonb_build_object('group','pick','candidates',out,'if_new',public.cc_day_import_place(p_sid,r,'new'));
end $$;
revoke all on function public.cc_day_import_row(uuid,jsonb) from public,anon,authenticated;

-- Check (nothing saved) or save. Rows are checked one after another, so two rows for one mother never make two visits.
create function public.cc_day_import(p_sid uuid, p_pid text, p_rows jsonb, p_save boolean) returns jsonb language plpgsql security definer set search_path=public as $$
declare r jsonb; g jsonb; out jsonb := '[]'; n_add int := 0; n_change int := 0; n_skip int := 0; n_refuse int := 0; v_id text; v_was boolean;
begin
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 80 then raise exception 'Send 1 to 80 rows at a time'; end if;
 for r in select value from jsonb_array_elements(p_rows) loop
  if coalesce(r->>'key','') !~ '^[0-9a-f-]{36}:\d{1,4}$' then raise exception 'Bad row key'; end if;
  if char_length(coalesce(r->>'name',''))>80 or char_length(coalesce(r->>'kind',''))>60 or char_length(coalesce(r->>'phone',''))>20 then raise exception 'Text is too long'; end if;
  -- Sent again after its answer was lost: count what this row saved the first time, so the total is right.
  if p_save then
   select i.changed into v_was from public.cc_day_imports i where i.sandbox_id=p_sid and i.key=r->>'key';
   if found then if v_was then n_change := n_change+1; else n_add := n_add+1; end if; continue; end if;
  end if;
  g := public.cc_day_import_row(p_sid,r);
  if not p_save then out := out || jsonb_build_array(g || jsonb_build_object('key',r->>'key')); continue; end if;
  if g->>'group'='pick' then raise exception 'Pick the mother for line %',split_part(r->>'key',':',2); end if;
  if g->>'group'='cannot' then n_refuse := n_refuse+1;
  elsif g->>'group'='new' then
   v_id := 'import-'||replace(r->>'key',':','-');
   insert into public.cc_day_visits(sandbox_id,id,patient_id,name,phone_only,kind,doctor_id,at_time,state,first_time,handled_by,updated_at,phone)
    select p_sid,v_id,g->>'patient_id',coalesce(p.full_name,btrim(r->>'name')),coalesce(not p.has_smartphone,p.id is null),coalesce(nullif(btrim(r->>'kind'),''),'Visit'),
     r->>'doctor_id',(r->>'time')::time,'booked',(r->>'time')::time,p_pid,now(),nullif(btrim(r->>'phone'),'')
    from (select 1) one left join public.cc_profiles p on p.sandbox_id=p_sid and p.id=g->>'patient_id';
   insert into public.cc_day_imports(sandbox_id,key,visit_id,actor_id) values(p_sid,r->>'key',v_id,p_pid);
   perform public.cc_log(p_sid,p_pid,'visit_imported','day_visits',v_id);
   n_add := n_add+1;
  elsif g->>'group'='different' and coalesce((r->>'change')::boolean,false) and g->>'locked' is null then
   v_id := g->'visit'->>'id';
   update public.cc_day_visits set doctor_id=r->>'doctor_id',at_time=(r->>'time')::time,state='moved',offers='[]',handled_by=p_pid,updated_at=now() where sandbox_id=p_sid and id=v_id;
   insert into public.cc_day_imports(sandbox_id,key,visit_id,actor_id,changed) values(p_sid,r->>'key',v_id,p_pid,true);
   perform public.cc_log(p_sid,p_pid,'visit_import_changed','day_visits',v_id);
   n_change := n_change+1;
  else n_skip := n_skip+1;
  end if;
 end loop;
 return case when p_save then jsonb_build_object('imported',jsonb_build_object('added',n_add,'changed',n_change,'skipped',n_skip,'refused',n_refuse))
  else jsonb_build_object('import',jsonb_build_object('rows',out)) end;
end $$;
revoke all on function public.cc_day_import(uuid,text,jsonb,boolean) from public,anon,authenticated;

-- The two actions in cc_ops, for the care coordinator only, and the phone on each visit for her only.
do $mig$
declare src text;
 a1 text := $a$ elsif p_action='stay_save' then$a$;
 a2 text := $a$'see_today',case when role_name='patient' then '' else public.cc_see_today(sid,x.id) end$a$;
 a3 text := $a$ return result;
end$a$;
 a4 text := $a$declare sid uuid;$a$;
 one constant text := 'Expected one line';
begin
 src := pg_get_functiondef('public.cc_ops(text,text,jsonb)'::regprocedure);
 if (length(src)-length(replace(src,a1,'')))/length(a1)<>1 or (length(src)-length(replace(src,a2,'')))/length(a2)<>1
  or (length(src)-length(replace(src,a3,'')))/length(a3)<>1 or (length(src)-length(replace(src,a4,'')))/length(a4)<>1 then raise exception '%',one; end if;
 src := replace(src,a4,$b$declare v_import jsonb; sid uuid;$b$);
 src := replace(src,a1,$b$ elsif p_action in ('day_import_check','day_import') then
  if role_name is distinct from 'coordinator' then raise exception 'Not allowed for this role'; end if;
  v_import := public.cc_day_import(sid,pid,p_payload->'rows',p_action='day_import');
 elsif p_action='stay_save' then$b$);
 src := replace(src,a2,a2||$b$,'phone',case when role_name='coordinator' then x.phone end$b$);
 src := replace(src,a3,$b$ return result||coalesce(v_import,'{}'::jsonb);
end$b$);
 execute src;
end $mig$;

-- What happened today: one line per sheet, however many parts it was sent in. Counts only, no names or phones. Staff only.
do $mig$
declare src text; a text := $a$else e.id end) q$a$;
begin
 src := pg_get_functiondef('public.cc_day_log(uuid,text,text)'::regprocedure);
 if (length(src)-length(replace(src,a,'')))/length(a)<>1 then raise exception 'Expected one line'; end if;
 execute replace(src,a,$b$else e.id end
  union all
  select jsonb_build_object('id','import-'||split_part(i.key,':',1),'at',min(i.saved_at),'actor',max(a.full_name),'role',max(r.role),'action','visits_imported','count',1,'about','',
    'detail',(count(*) filter (where not i.changed))||'|'||(count(*) filter (where i.changed)))
  from public.cc_day_imports i join public.cc_profiles a on a.sandbox_id=p_sid and a.id=i.actor_id join public.cc_user_roles r on r.sandbox_id=p_sid and r.profile_id=i.actor_id
  where i.sandbox_id=p_sid and p_role in ('admin','coordinator','clinician')
   and (i.saved_at at time zone 'Asia/Kolkata')::date=(now() at time zone 'Asia/Kolkata')::date
  group by split_part(i.key,':',1)) q$b$);
end $mig$;
