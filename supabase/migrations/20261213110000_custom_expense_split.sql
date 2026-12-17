-- Custom expense splits (US-5.4): besides the equal split, an expense can carry the exact share of every
-- participant. The shares are in cents and must add up to the amount of the expense.
drop function if exists public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[]);

-- Creates an expense (p_expense_id null) or edits one.
-- Without p_shares the expense is split equally between p_participants; cents that cannot be split evenly
-- go to the first participants. With p_shares (a JSON object of user id -> cents) every participant owes
-- exactly that share, and p_participants must list the same people.
create or replace function public.save_trip_expense(
    p_trip_id uuid,
    p_expense_id uuid,
    p_description text,
    p_amount_cents integer,
    p_paid_by uuid,
    p_participants uuid[],
    p_shares jsonb default null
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
        if jsonb_typeof(p_shares) <> 'object'
           or exists (select 1 from jsonb_each(p_shares) as s where jsonb_typeof(s.value) <> 'number')
           or exists (select 1 from jsonb_each_text(p_shares) as s where s.value !~ '^\d+$') then
            raise exception 'Every share must be a whole number of cents.';
        end if;

        if (select coalesce(array_agg(s.key::uuid order by s.key::uuid), '{}') from jsonb_each(p_shares) as s)
           is distinct from v_participants then
            raise exception 'The shares must be given for exactly the participants.';
        end if;

        if (select sum(s.value::text::bigint) from jsonb_each(p_shares) as s) <> p_amount_cents then
            raise exception 'The shares must add up to the amount of the expense.';
        end if;
    end if;

    if v_expense_id is null then
        insert into public.trip_expenses (trip_id, description, amount_cents, paid_by, created_by)
        values (p_trip_id, btrim(p_description), p_amount_cents, p_paid_by, v_caller)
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

revoke all on function public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[], jsonb) from public, anon;
grant execute on function public.save_trip_expense(uuid, uuid, text, integer, uuid, uuid[], jsonb) to authenticated;
