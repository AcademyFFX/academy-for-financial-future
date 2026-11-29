-- REVIEW ONLY; isolated staging after trigger and policy review. Never run in production.
begin;
create unique index aff_students_auth_unique on public.students(auth_user_id) where auth_user_id is not null;
create unique index aff_students_identifier_unique on public.students(student_id) where student_id is not null;
create unique index aff_applications_auth_unique on public.student_applications(auth_user_id) where auth_user_id is not null;
-- Service-role only, invoker privileges; server must derive p_user from verified session.
create function public.aff_provision_student(p_user uuid,p_first text,p_last text,p_phone text,p_country text,p_plan text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_email text;
  v_id text;
  v_name text;
  v_trial boolean;
begin
  if p_user is null or p_plan is null or p_plan not in ('Free Trial','Monthly Membership','Annual Membership','Premium Mentorship','Certification Fee') then
    raise exception 'Invalid registration';
  end if;
  if p_first is null or p_last is null or p_phone is null or p_country is null
    or length(trim(p_first)) not between 1 and 100 or length(trim(p_last)) not between 1 and 100
    or length(trim(p_phone)) not between 1 and 40 or length(trim(p_country)) not between 1 and 100 then
    raise exception 'Invalid registration';
  end if;
  select lower(email) into v_email from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is false for update;
  if v_email is null then raise exception 'Verified identity required'; end if;
  -- Existing or partial accounts are routed to reconciliation, never overwritten.
  if exists(select 1 from public.students where auth_user_id=p_user or lower(email)=v_email)
    or exists(select 1 from public.student_applications where auth_user_id=p_user or lower(email)=v_email)
    or exists(select 1 from public.student_memberships where student_id=p_user or lower(student_email)=v_email) then
    raise exception 'Existing registration requires review';
  end if;
  v_id := 'AFF-' || to_char(current_date,'YYYY') || '-' || gen_random_uuid()::text;
  v_name := trim(p_first) || ' ' || trim(p_last);
  v_trial := p_plan='Free Trial';
  insert into public.student_applications(auth_user_id,student_id,first_name,last_name,full_name,email,phone,country,membership_plan,application_status)
  values(p_user,v_id,trim(p_first),trim(p_last),v_name,v_email,trim(p_phone),trim(p_country),p_plan,'Pending Review');
  insert into public.students(auth_user_id,student_id,full_name,email,phone,country,membership_plan,certification_level,status)
  values(p_user,v_id,v_name,v_email,trim(p_phone),trim(p_country),'Free Trial','Academy for Financial Future','Pending Review');
  insert into public.student_memberships(student_id,student_email,selected_membership_plan,active_membership_plan,membership_plan,payment_status,membership_status,account_status,trial_ends_at)
  values(p_user,v_email,p_plan,'Free Trial','Free Trial',case when v_trial then 'Not Required' else 'Pending' end,case when v_trial then 'Free Trial' else 'Pending Payment' end,case when v_trial then 'Trial' else 'Restricted' end,case when v_trial then now()+interval '7 days' else null end);
  return v_id;
end;
$$;
revoke all on function public.aff_provision_student(uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.aff_provision_student(uuid,text,text,text,text,text) to service_role;
-- Verify service_role auth.users privileges; do not broaden grants blindly.
-- Release gates: remove direct browser writes, test triggers and constraints, verify ID format consumers,
-- durable trial history across account deletion, confirmed-session API, rate limiting, replay response,
-- case-insensitive email collision handling, existing-account reconciliation and rollback.
rollback;
