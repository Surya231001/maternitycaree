-- The guided story now follows one saved visit, so it starts with the care coordinator and a clean day.
create or replace function public.cc_story(p_token text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare sid uuid;
begin
 -- Checks the visitor session and works only on that visitor's space.
 perform public.cc_demo(p_token,'reset');
 select s.sandbox_id into sid from public.cc_demo_sessions s join public.cc_sandboxes b on b.id=s.sandbox_id
  where s.token_hash=encode(digest(p_token,'sha256'),'hex') and b.expires_at>now() and not b.is_template;
 if sid is null then raise exception 'Visitor session expired'; end if;
 update public.cc_demo_sessions set active_profile_id='neha' where sandbox_id=sid;
 perform public.cc_log(sid,'neha','story_started','profiles','neha');
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.cc_story(text) from public;
grant execute on function public.cc_story(text) to anon, authenticated, service_role;
