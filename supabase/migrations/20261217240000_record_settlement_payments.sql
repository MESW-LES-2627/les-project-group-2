alter table public.trip_notifications
    drop constraint if exists trip_notifications_kind_check;

alter table public.trip_notifications
    add constraint trip_notifications_kind_check
    check (kind in ('pin_proposed', 'dates_locked', 'payment_received'));

drop policy if exists "Authenticated users can insert pins" on public.pins;
drop policy if exists "Trip members can insert pins" on public.pins;
create policy "Trip members can insert pins"
    on public.pins
    for insert
    to authenticated
    with check (public.is_trip_member(trip_id));

create or replace function public.notify_trip_pin_proposed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_actor_id uuid := (select auth.uid());
begin
    if v_actor_id is not null and not public.is_trip_member(new.trip_id) then
        raise exception 'Only trip members can propose pins.';
    end if;

    if v_actor_id is not null and not new.is_confirmed then
        insert into public.trip_notifications (trip_id, recipient_id, kind, message)
        select
            new.trip_id,
            membership.user_id,
            'pin_proposed',
            'A new pin was proposed: ' || new.name
        from public.trip_members as membership
        where membership.trip_id = new.trip_id
          and membership.user_id <> v_actor_id;
    end if;

    return new;
end;
$$;

create or replace function public.notify_trip_dates_locked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.trip_notifications (trip_id, recipient_id, kind, message)
    select
        new.id,
        membership.user_id,
        'dates_locked',
        'Dates for "' || new.name || '" have been locked.'
    from public.trip_members as membership
    where membership.trip_id = new.id
      and membership.user_id <> new.organizer_id;

    return new;
end;
$$;

create table if not exists public.trip_payments (
    id uuid primary key default gen_random_uuid(),
    trip_id uuid not null references public.trips(id) on delete cascade,
    from_user_id uuid not null references auth.users(id) on delete cascade,
    to_user_id uuid not null references auth.users(id) on delete cascade,
    amount_cents integer not null check (amount_cents > 0),
    created_at timestamptz not null default now(),
    constraint trip_payments_different_members check (from_user_id <> to_user_id)
);

create index if not exists trip_payments_trip_created_idx
    on public.trip_payments (trip_id, created_at desc);

alter table public.trip_payments enable row level security;

revoke all on public.trip_payments from public, anon, authenticated;
grant select on public.trip_payments to authenticated;
grant all on public.trip_payments to service_role;

drop policy if exists "Trip members can view payments" on public.trip_payments;
create policy "Trip members can view payments"
    on public.trip_payments
    for select
    to authenticated
    using (public.is_trip_member(trip_id));

create or replace function public.notify_trip_payment_recipient()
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
    where account.id = new.from_user_id;

    insert into public.trip_notifications (trip_id, recipient_id, kind, message)
    values (
        new.trip_id,
        new.to_user_id,
        'payment_received',
        v_payer_name || ' marked a payment of €' ||
            to_char(new.amount_cents / 100.0, 'FM9999999990.00') ||
            ' as paid to you.'
    );

    return new;
end;
$$;

revoke all on function public.notify_trip_payment_recipient() from public, anon, authenticated;

drop trigger if exists trip_payments_notify_recipient on public.trip_payments;
create trigger trip_payments_notify_recipient
    after insert on public.trip_payments
    for each row
    execute function public.notify_trip_payment_recipient();

create or replace function public.mark_trip_settlement_paid(
    p_trip_id uuid,
    p_to_user_id uuid,
    p_amount_cents integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_caller_id uuid := (select auth.uid());
    v_trip_id uuid;
    v_from_paid bigint;
    v_from_shares bigint;
    v_from_sent bigint;
    v_from_received bigint;
    v_to_paid bigint;
    v_to_shares bigint;
    v_to_sent bigint;
    v_to_received bigint;
    v_from_balance bigint;
    v_to_balance bigint;
    v_payment_id uuid;
begin
    if v_caller_id is null then
        raise exception 'Authentication required.';
    end if;
    if not public.is_trip_member(p_trip_id) then
        raise exception 'Only trip members can record payments.';
    end if;
    if p_to_user_id is null
       or not exists (
           select 1 from public.trip_members
           where trip_id = p_trip_id and user_id = p_to_user_id
       ) then
        raise exception 'The recipient must be a trip member.';
    end if;
    if p_to_user_id = v_caller_id then
        raise exception 'You cannot mark a payment to yourself.';
    end if;
    if p_amount_cents is null or p_amount_cents <= 0 then
        raise exception 'The payment amount must be greater than zero.';
    end if;

    select id into v_trip_id
    from public.trips
    where id = p_trip_id
    for update;

    if not found then
        raise exception 'Trip not found.';
    end if;

    select coalesce(sum(amount_cents), 0) into v_from_paid
    from public.trip_expenses
    where trip_id = p_trip_id and paid_by = v_caller_id;

    select coalesce(sum(participant.share_cents), 0) into v_from_shares
    from public.trip_expense_participants as participant
    join public.trip_expenses as expense on expense.id = participant.expense_id
    where expense.trip_id = p_trip_id and participant.user_id = v_caller_id;

    select coalesce(sum(amount_cents), 0) into v_from_sent
    from public.trip_payments
    where trip_id = p_trip_id and from_user_id = v_caller_id;

    select coalesce(sum(amount_cents), 0) into v_from_received
    from public.trip_payments
    where trip_id = p_trip_id and to_user_id = v_caller_id;

    select coalesce(sum(amount_cents), 0) into v_to_paid
    from public.trip_expenses
    where trip_id = p_trip_id and paid_by = p_to_user_id;

    select coalesce(sum(participant.share_cents), 0) into v_to_shares
    from public.trip_expense_participants as participant
    join public.trip_expenses as expense on expense.id = participant.expense_id
    where expense.trip_id = p_trip_id and participant.user_id = p_to_user_id;

    select coalesce(sum(amount_cents), 0) into v_to_sent
    from public.trip_payments
    where trip_id = p_trip_id and from_user_id = p_to_user_id;

    select coalesce(sum(amount_cents), 0) into v_to_received
    from public.trip_payments
    where trip_id = p_trip_id and to_user_id = p_to_user_id;

    v_from_balance := v_from_paid - v_from_shares + v_from_sent - v_from_received;
    v_to_balance := v_to_paid - v_to_shares + v_to_sent - v_to_received;

    if v_from_balance >= 0
       or v_to_balance <= 0
       or p_amount_cents > least(-v_from_balance, v_to_balance) then
        raise exception 'The payment exceeds the outstanding amount.';
    end if;

    insert into public.trip_payments (trip_id, from_user_id, to_user_id, amount_cents)
    values (p_trip_id, v_caller_id, p_to_user_id, p_amount_cents)
    returning id into v_payment_id;

    return v_payment_id;
end;
$$;

revoke all on function public.mark_trip_settlement_paid(uuid, uuid, integer) from public, anon;
grant execute on function public.mark_trip_settlement_paid(uuid, uuid, integer) to authenticated;
