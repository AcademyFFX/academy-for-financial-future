-- REVIEW ONLY. Test checkout, registration, admin and trusted payment flows first.
begin;
create function public.aff_guard_membership_authority()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  -- Trusted backend service and authorized administrators only.
  if current_user = 'service_role' or public.is_aff_admin() then
    return new;
  end if;
  if TG_OP = 'INSERT' then
    if coalesce(new.active_membership_plan,'Free Trial') <> 'Free Trial'
      or coalesce(new.membership_plan,'Free Trial') <> 'Free Trial'
      or coalesce(new.payment_status,'Not Required') not in ('Not Required','Pending')
      or coalesce(new.membership_status,'Free Trial') not in ('Free Trial','Pending Payment')
      or coalesce(new.account_status,'Trial') not in ('Trial','Restricted')
      or new.current_period_end is not null or new.paid_at is not null
      or new.activated_at is not null then
      raise exception 'Payment authorization requires a trusted administrator or backend';
    end if;
  else
    if row(new.student_id,new.active_membership_plan,new.membership_plan,new.payment_status,
      new.membership_status,new.account_status,new.current_period_end,new.paid_at,new.activated_at,new.trial_ends_at)
      is distinct from row(old.student_id,old.active_membership_plan,old.membership_plan,old.payment_status,
      old.membership_status,old.account_status,old.current_period_end,old.paid_at,old.activated_at,old.trial_ends_at) then
      raise exception 'Payment authorization fields are protected';
    end if;
    if old.account_status in ('Suspended','Cancelled') or old.membership_status in ('Suspended','Cancelled') then
      raise exception 'Restricted membership cannot be changed by student';
    end if;
  end if;
  return new;
end;
$$;
-- PostgreSQL runs same-kind triggers alphabetically: guard before normalizer.
create trigger aff_guard_membership_authority_before_write
before insert or update on public.student_memberships
for each row execute function public.aff_guard_membership_authority();
-- Existing normalization trigger can change protected fields indirectly.
-- Must verify post-normalization invariants, initial trial expiry, and checkout
-- payload compatibility before this draft is promoted to a migration.
rollback;
