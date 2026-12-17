-- Link an expense to an optional itinerary event (confirmed pin)
alter table public.trip_expenses
    add column if not exists pin_id uuid references public.pins(id) on delete set null;

create index if not exists trip_expenses_pin_id_idx
    on public.trip_expenses (pin_id)
    where pin_id is not null;

-- Replace save_trip_expense to accept optional p_pin_id and p_shares
drop function if exists public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[]);
drop function if exists public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[], jsonb);

create or replace function public.save_trip_expense(
    p_trip_id uuid,
    p_expense_id uuid,
    p_description text,
    p_amount_cents integer,
    p_paid_by uuid,
    p_participants uuid[],
    p_shares jsonb default null,
    p_pin_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_caller uuid := (select auth.uid());
    v_expense_id uuid := p_expense_id;
    v_participants uuid[];
    v_count integer;
    v_existing public.trip_expenses%rowtype;
begin
    if v_caller is null or not public.is_trip_member(p_trip_id) then
        raise exception 'Only trip members can manage expenses.';
    end if;

    if p_description is null or char_length(btrim(p_description)) not between 1 and 200 then
        raise exception 'The description must have between 1 and 200 characters.';
    end if;

    if p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 100000000 then
        raise exception 'The amount must be greater than zero.';
    end if;

    if p_pin_id is not null and not exists (
        select 1 from public.pins where id = p_pin_id and trip_id = p_trip_id
    ) then
        raise exception 'The selected itinerary event does not belong to this trip.';
    end if;

    select coalesce(array_agg(distinct participant order by participant), '{}')
    into v_participants
    from unnest(coalesce(p_participants, '{}')) as participant;

    v_count := cardinality(v_participants);
    if v_count = 0 then
        raise exception 'Choose at least one participant.';
    end if;

    if p_paid_by is null
       or not exists (select 1 from public.trip_members where trip_id = p_trip_id and user_id = p_paid_by) then
        raise exception 'The payer must be a member of the trip.';
    end if;

    if exists (
        select 1
        from unnest(v_participants) as participant
        where not exists (
            select 1 from public.trip_members where trip_id = p_trip_id and user_id = participant
        )
    ) then
        raise exception 'Every participant must be a member of the trip.';
    end if;

    if p_shares is not null then
        if jsonb_typeof(p_shares) <> 'object' then
            raise exception 'The shares must be a JSON object.';
        end if;

        if exists (
            select 1
            from jsonb_each(p_shares) as s
            where s.key !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
               or jsonb_typeof(s.value) <> 'number'
               or (s.value::text)::numeric <> floor((s.value::text)::numeric)
               or (s.value::text)::bigint <= 0
        ) then
            raise exception 'Every share must be a whole number of cents.';
        end if;

        if (select count(*) from jsonb_object_keys(p_shares)) <> v_count
           or exists (
               select 1
               from jsonb_object_keys(p_shares) as k
               where k::uuid <> all(v_participants)
           ) then
            raise exception 'The shares must be given for exactly the participants.';
        end if;

        if (select sum(s.value::text::bigint) from jsonb_each(p_shares) as s) <> p_amount_cents then
            raise exception 'The shares must add up to the amount of the expense.';
        end if;
    end if;

    if v_expense_id is null then
        insert into public.trip_expenses (trip_id, description, amount_cents, paid_by, created_by, pin_id)
        values (p_trip_id, btrim(p_description), p_amount_cents, p_paid_by, v_caller, p_pin_id)
        returning id into v_expense_id;
    else
        select * into v_existing
        from public.trip_expenses
        where id = v_expense_id and trip_id = p_trip_id
        for update;

        if not found then
            raise exception 'The expense does not exist.';
        end if;

        if v_existing.paid_by <> v_caller and not public.is_trip_organizer(p_trip_id) then
            raise exception 'Only the payer or the organizer can edit this expense.';
        end if;

        update public.trip_expenses
        set description = btrim(p_description),
            amount_cents = p_amount_cents,
            paid_by = p_paid_by,
            pin_id = p_pin_id,
            updated_at = now()
        where id = v_expense_id;

        delete from public.trip_expense_participants where expense_id = v_expense_id;
    end if;

    if p_shares is null then
        insert into public.trip_expense_participants (expense_id, user_id, share_cents)
        select
            v_expense_id,
            participant,
            p_amount_cents / v_count + case when idx <= p_amount_cents % v_count then 1 else 0 end
        from unnest(v_participants) with ordinality as t(participant, idx);
    else
        insert into public.trip_expense_participants (expense_id, user_id, share_cents)
        select v_expense_id, s.key::uuid, s.value::text::integer
        from jsonb_each(p_shares) as s;
    end if;

    return v_expense_id;
end;
$$;

revoke all on function public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[], jsonb, uuid) from public, anon;
grant execute on function public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[], jsonb, uuid) to authenticated;
