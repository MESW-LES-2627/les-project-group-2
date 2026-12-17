create table if not exists public.trip_notifications (
    id uuid primary key default gen_random_uuid(),
    trip_id uuid not null references public.trips(id) on delete cascade,
    recipient_id uuid not null references auth.users(id) on delete cascade,
    kind text not null check (kind in ('pin_proposed', 'dates_locked')),
    message text not null,
    created_at timestamptz not null default now(),
    read_at timestamptz
);

create index if not exists trip_notifications_recipient_unread_idx
    on public.trip_notifications (recipient_id, created_at desc)
    where read_at is null;

create index if not exists trip_notifications_recipient_created_idx
    on public.trip_notifications (recipient_id, created_at desc);

alter table public.trip_notifications enable row level security;

revoke all on public.trip_notifications from public, anon, authenticated;
grant select on public.trip_notifications to authenticated;
grant update (read_at) on public.trip_notifications to authenticated;
grant all on public.trip_notifications to service_role;

drop policy if exists "Users can view their own trip notifications" on public.trip_notifications;
create policy "Users can view their own trip notifications"
    on public.trip_notifications
    for select
    to authenticated
    using (recipient_id = (select auth.uid()));

drop policy if exists "Users can mark their own trip notifications as read" on public.trip_notifications;
create policy "Users can mark their own trip notifications as read"
    on public.trip_notifications
    for update
    to authenticated
    using (recipient_id = (select auth.uid()))
    with check (recipient_id = (select auth.uid()));

create or replace function public.notify_trip_pin_proposed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not new.is_confirmed then
        insert into public.trip_notifications (trip_id, recipient_id, kind, message)
        select
            new.trip_id,
            membership.user_id,
            'pin_proposed',
            'A new pin was proposed: ' || new.name
        from public.trip_members as membership
        where membership.trip_id = new.trip_id
          and membership.user_id <> (select auth.uid());
    end if;

    return new;
end;
$$;

revoke all on function public.notify_trip_pin_proposed() from public, anon, authenticated;

drop trigger if exists pins_notify_trip_members_of_proposal on public.pins;
create trigger pins_notify_trip_members_of_proposal
    after insert on public.pins
    for each row
    execute function public.notify_trip_pin_proposed();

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
        'The trip dates have been locked.'
    from public.trip_members as membership
    where membership.trip_id = new.id
      and membership.user_id <> new.organizer_id;

    return new;
end;
$$;

revoke all on function public.notify_trip_dates_locked() from public, anon, authenticated;

drop trigger if exists trips_notify_members_when_dates_locked on public.trips;
create trigger trips_notify_members_when_dates_locked
    after update of locked_start_date on public.trips
    for each row
    when (old.locked_start_date is null and new.locked_start_date is not null)
    execute function public.notify_trip_dates_locked();
