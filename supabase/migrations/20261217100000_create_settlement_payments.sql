-- Payments that settle the debts between trip members, confirmed by the receiver (US-5.3)
--
-- The debtor marks a payment as paid and it waits for the receiver as 'pending'. When the receiver confirms
-- it, it becomes 'confirmed' and counts towards the balances. When the receiver rejects it, the row is
-- deleted, so the debt goes back to unpaid.
create table if not exists public.settlement_payments (
    id uuid primary key default gen_random_uuid(),
    trip_id uuid not null references public.trips(id) on delete cascade,
    from_user uuid not null references auth.users(id) on delete cascade,
    to_user uuid not null references auth.users(id) on delete cascade,
    amount_cents integer not null,
    status text not null default 'pending',
    created_at timestamptz not null default now(),
    confirmed_at timestamptz,
    constraint settlement_payments_amount_range check (amount_cents between 1 and 100000000),
    constraint settlement_payments_status check (status in ('pending', 'confirmed')),
    constraint settlement_payments_different_users check (from_user <> to_user)
);

create index if not exists settlement_payments_trip_id_idx
    on public.settlement_payments (trip_id, created_at desc);

-- A debtor can have only one payment to the same member waiting for confirmation.
create unique index if not exists settlement_payments_one_pending_idx
    on public.settlement_payments (trip_id, from_user, to_user)
    where status = 'pending';

alter table public.settlement_payments enable row level security;

-- Payments are written only through the functions below, so only the receiver can confirm them.
revoke all on public.settlement_payments from public, anon, authenticated;
grant select on public.settlement_payments to authenticated;
grant all on public.settlement_payments to service_role;

drop policy if exists "Trip members can view settlement payments" on public.settlement_payments;
create policy "Trip members can view settlement payments"
    on public.settlement_payments
    for select
    to authenticated
    using (public.is_trip_member(trip_id));

create or replace function public.notify_settlement_payment_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_payer_name text;
begin
    select coalesce(
        nullif(profile.username, ''),
        nullif(account.raw_user_meta_data ->> 'full_name', ''),
        nullif(account.raw_user_meta_data ->> 'name', ''),
        account.email,
        'A trip member'
    )
    into v_payer_name
    from auth.users as account
    left join public.profiles as profile on profile.id = account.id
    where account.id = new.from_user;

    insert into public.trip_notifications (trip_id, recipient_id, kind, message)
    values (
        new.trip_id,
        new.to_user,
        'payment_received',
        v_payer_name || ' marked a payment of €' ||
            to_char(new.amount_cents / 100.0, 'FM9999999990.00') ||
            ' as paid to you.'
    );

    return new;
end;
$$;

revoke all on function public.notify_settlement_payment_recipient() from public, anon, authenticated;

create trigger settlement_payments_notify_recipient
    after insert on public.settlement_payments
    for each row
    execute function public.notify_settlement_payment_recipient();

-- The net balance of a member in cents: positive when they are owed money, negative when they owe it.
-- Expenses count in full, but only the confirmed payments count, so a pending payment changes nothing.
create or replace function public.trip_member_balance(p_trip_id uuid, p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
    select
        coalesce((
            select sum(e.amount_cents)
            from public.trip_expenses e
            where e.trip_id = p_trip_id and e.paid_by = p_user_id
        ), 0)
        - coalesce((
            select sum(p.share_cents)
            from public.trip_expense_participants p
            join public.trip_expenses e on e.id = p.expense_id
            where e.trip_id = p_trip_id and p.user_id = p_user_id
        ), 0)
        + coalesce((
            select sum(s.amount_cents)
            from public.settlement_payments s
            where s.trip_id = p_trip_id and s.status = 'confirmed' and s.from_user = p_user_id
        ), 0)
        - coalesce((
            select sum(s.amount_cents)
            from public.settlement_payments s
            where s.trip_id = p_trip_id and s.status = 'confirmed' and s.to_user = p_user_id
        ), 0);
$$;

revoke all on function public.trip_member_balance(uuid, uuid) from public, anon, authenticated;

-- The caller says they paid another member. The payment waits as 'pending' for the receiver to confirm it.
-- It cannot be larger than what the caller owes or than what the receiver is owed.
create or replace function public.mark_settlement_paid(
    p_trip_id uuid,
    p_to_user uuid,
    p_amount_cents integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_caller uuid := (select auth.uid());
    v_payment_id uuid;
begin
    if v_caller is null or not public.is_trip_member(p_trip_id) then
        raise exception 'Only trip members can mark payments.';
    end if;

    if p_to_user is null or p_to_user = v_caller then
        raise exception 'Choose another member to pay.';
    end if;

    if not exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_to_user) then
        raise exception 'The receiver must be a member of the trip.';
    end if;

    if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 100000000 then
        raise exception 'The amount must be greater than zero.';
    end if;

    if public.trip_member_balance(p_trip_id, v_caller) > -p_amount_cents
       or public.trip_member_balance(p_trip_id, p_to_user) < p_amount_cents then
        raise exception 'This payment is larger than the debt it would settle.';
    end if;

    if exists (
        select 1
        from public.settlement_payments
        where trip_id = p_trip_id and from_user = v_caller and to_user = p_to_user and status = 'pending'
    ) then
        raise exception 'This payment is already waiting for confirmation.';
    end if;

    insert into public.settlement_payments (trip_id, from_user, to_user, amount_cents)
    values (p_trip_id, v_caller, p_to_user, p_amount_cents)
    returning id into v_payment_id;

    return v_payment_id;
end;
$$;

-- The receiver confirms a pending payment (it becomes 'confirmed' and the balances are updated)
-- or rejects it (it is deleted and the debt goes back to unpaid).
create or replace function public.respond_to_settlement_payment(p_payment_id uuid, p_confirm boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_payment public.settlement_payments%rowtype;
begin
    select * into v_payment from public.settlement_payments where id = p_payment_id for update;

    if not found or not public.is_trip_member(v_payment.trip_id) then
        raise exception 'The payment does not exist.';
    end if;

    if v_payment.to_user <> (select auth.uid()) then
        raise exception 'Only the receiver can confirm or reject this payment.';
    end if;

    if v_payment.status <> 'pending' then
        raise exception 'This payment is not waiting for confirmation.';
    end if;

    if p_confirm is null then
        raise exception 'Choose whether to confirm or reject the payment.';
    end if;

    if p_confirm then
        update public.settlement_payments
        set status = 'confirmed', confirmed_at = now()
        where id = p_payment_id;
    else
        delete from public.settlement_payments where id = p_payment_id;
    end if;
end;
$$;

revoke all on function public.mark_settlement_paid(uuid, uuid, integer) from public, anon;
revoke all on function public.respond_to_settlement_payment(uuid, boolean) from public, anon;
grant execute on function public.mark_settlement_paid(uuid, uuid, integer) to authenticated;
grant execute on function public.respond_to_settlement_payment(uuid, boolean) to authenticated;
