begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
    ('00000000-0000-4000-a000-000000000044', 'schedule-org@example.test'),
    ('00000000-0000-4000-a000-000000000045', 'schedule-member@example.test');

insert into public.trips (id, name, organizer_id, state, locked_start_date, locked_end_date) values
    ('00000000-0000-4000-b000-000000000044', 'Schedule test', '00000000-0000-4000-a000-000000000044',
     'Dates locked', '2028-09-01', '2028-09-02');

insert into public.trip_members (trip_id, user_id, role) values
    ('00000000-0000-4000-b000-000000000044', '00000000-0000-4000-a000-000000000045', 'member');

insert into public.trip_itinerary_days (id, trip_id, day) values
    ('00000000-0000-4000-c000-000000000044', '00000000-0000-4000-b000-000000000044', '2028-09-01');

insert into public.pins (id, trip_id, name, lat, lng, proposed_by, is_confirmed, itinerary_day_id) values
    ('00000000-0000-4000-d000-000000000044', '00000000-0000-4000-b000-000000000044',
     'Belem Tower', 38.69, -9.21, 'schedule-org@example.test', true, '00000000-0000-4000-c000-000000000044');

select lives_ok($$
    update public.pins
    set start_time = '09:30', itinerary_order = 0
    where id = '00000000-0000-4000-d000-000000000044'
$$, 'Valid HH:MM start_time and non-negative itinerary_order are accepted');

select is(
    (select start_time from public.pins where id = '00000000-0000-4000-d000-000000000044'),
    '09:30',
    'Start time is stored accurately'
);

select throws_ok($$
    update public.pins
    set start_time = '25:99'
    where id = '00000000-0000-4000-d000-000000000044'
$$, '23514', null, 'Invalid start_time format is rejected');

select throws_ok($$
    update public.pins
    set itinerary_order = -1
    where id = '00000000-0000-4000-d000-000000000044'
$$, '23514', null, 'Negative itinerary_order is rejected');

select lives_ok($$
    update public.pins
    set itinerary_day_id = null
    where id = '00000000-0000-4000-d000-000000000044'
$$, 'Unassigning a pin from a day succeeds');

select is(
    (select start_time is null and itinerary_order is null
     from public.pins where id = '00000000-0000-4000-d000-000000000044'),
    true,
    'Trigger clears start_time and itinerary_order when itinerary_day_id is null'
);

update public.pins
set itinerary_day_id = '00000000-0000-4000-c000-000000000044'
where id = '00000000-0000-4000-d000-000000000044';

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000045', true);

update public.pins
set start_time = '11:00', itinerary_order = 2
where id = '00000000-0000-4000-d000-000000000044';

reset role;

select is(
    (select start_time from public.pins where id = '00000000-0000-4000-d000-000000000044'),
    null,
    'Non-organizer member cannot update pin schedule'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000044', true);

update public.pins
set start_time = '10:15', itinerary_order = 1
where id = '00000000-0000-4000-d000-000000000044';

reset role;

select is(
    (select start_time from public.pins where id = '00000000-0000-4000-d000-000000000044'),
    '10:15',
    'Trip organizer can update pin schedule under RLS'
);

select * from finish();
rollback;
