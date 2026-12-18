begin;

create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
    ('00000000-0000-4000-a000-000000000046', 'preferences-organizer@example.test'),
    ('00000000-0000-4000-a000-000000000047', 'preferences-member@example.test'),
    ('00000000-0000-4000-a000-000000000048', 'preferences-outsider@example.test');

insert into public.trips (id, name, organizer_id) values
    ('00000000-0000-4000-b000-000000000046', 'Trip with preferences', '00000000-0000-4000-a000-000000000046');
insert into public.trip_members (trip_id, user_id) values
    ('00000000-0000-4000-b000-000000000046', '00000000-0000-4000-a000-000000000047');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000047';

select lives_ok($$
    insert into public.trip_member_preferences values
        ('00000000-0000-4000-b000-000000000046', '00000000-0000-4000-a000-000000000047', 0, 10000, array['visit', 'food'])
$$, 'A member can save their own budget and activities');

select lives_ok($$
    insert into public.trip_member_preferences values
        ('00000000-0000-4000-b000-000000000046', '00000000-0000-4000-a000-000000000047', 5000, 15000, array['activity'])
    on conflict (trip_id, user_id) do update
        set budget_min_cents = excluded.budget_min_cents, budget_max_cents = excluded.budget_max_cents,
            activity_categories = excluded.activity_categories
$$, 'Saving again updates the same preference row');

select is((select budget_max_cents from public.trip_member_preferences), 15000, 'The changed budget is stored');

select throws_ok($$ update public.trip_member_preferences set budget_min_cents = -1 $$,
    '23514', null, 'A negative budget is rejected');
select throws_ok($$ update public.trip_member_preferences set budget_max_cents = 1 $$,
    '23514', null, 'A maximum below the minimum is rejected');
select throws_ok($$ update public.trip_member_preferences set activity_categories = array['unknown'] $$,
    '23514', null, 'An unsupported category is rejected');
select throws_ok($$ update public.trip_member_preferences set activity_categories = '{}' $$,
    '23514', null, 'An empty activity selection is rejected');

select throws_ok($$
    insert into public.trip_member_preferences values
        ('00000000-0000-4000-b000-000000000046', '00000000-0000-4000-a000-000000000046', 0, 10000, array['food'])
$$, '42501', null, 'A member cannot submit preferences as somebody else');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000046';
select is((select count(*) from public.trip_member_preferences), 1::bigint, 'A fellow trip member can read preferences');

with changed as (
    update public.trip_member_preferences set budget_max_cents = 99999 returning user_id
)
select is((select count(*) from changed), 0::bigint, 'Even the organizer cannot edit another member’s preferences');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000048';
select is((select count(*) from public.trip_member_preferences), 0::bigint, 'A non-member cannot read preferences');
select throws_ok($$
    insert into public.trip_member_preferences values
        ('00000000-0000-4000-b000-000000000046', '00000000-0000-4000-a000-000000000048', 0, 10000, array['food'])
$$, '42501', null, 'A non-member cannot submit preferences');

set local role anon;
select throws_ok('select * from public.trip_member_preferences', '42501', null, 'Anonymous users cannot read preferences');

reset role;
delete from public.trip_members
where trip_id = '00000000-0000-4000-b000-000000000046'
  and user_id = '00000000-0000-4000-a000-000000000047';
select is((select count(*) from public.trip_member_preferences), 0::bigint, 'Leaving the trip removes the member’s preferences');

select * from finish();
rollback;
