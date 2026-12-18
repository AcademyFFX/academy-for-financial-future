-- REVIEW ONLY: coordinate with confidential column grants and client integration.
create or replace function public.aff_admin_list_lessons()
returns setof public.lessons
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null or not coalesce(public.is_aff_admin(),false) then
   raise exception 'Administrator required' using errcode='42501';
 end if;
 return query select l.* from public.lessons l order by l.lesson_order,l.id;
end; $$;
revoke all on function public.aff_admin_list_lessons() from public,anon,authenticated;
-- Grant authenticated EXECUTE only during coordinated tested release.
