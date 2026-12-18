create table public.trip_member_preferences (
    trip_id uuid not null,
    user_id uuid not null,
    budget_min_cents integer not null,
    budget_max_cents integer not null,
    activity_categories text[] not null,
    primary key (trip_id, user_id),
    foreign key (trip_id, user_id)
        references public.trip_members (trip_id, user_id) on delete cascade,
    constraint trip_member_preferences_budget check (
        budget_min_cents >= 0 and budget_max_cents >= budget_min_cents
    ),
    constraint trip_member_preferences_categories check (
        array_ndims(activity_categories) = 1
        and cardinality(activity_categories) > 0
        and activity_categories <@ array['visit', 'activity', 'food']
    )
);

alter table public.trip_member_preferences enable row level security;

revoke all on public.trip_member_preferences from public, anon, authenticated;
grant select, insert, update on public.trip_member_preferences to authenticated;
grant all on public.trip_member_preferences to service_role;

create policy "Trip members can view preferences"
    on public.trip_member_preferences for select to authenticated
    using (public.is_trip_member(trip_id));

create policy "Trip members can submit their own preferences"
    on public.trip_member_preferences for insert to authenticated
    with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));

create policy "Trip members can update their own preferences"
    on public.trip_member_preferences for update to authenticated
    using (user_id = (select auth.uid()) and public.is_trip_member(trip_id))
    with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
