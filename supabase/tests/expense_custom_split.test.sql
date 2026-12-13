begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
    ('00000000-0000-4000-a000-000000000051', 'split-organizer@example.test'),
    ('00000000-0000-4000-a000-000000000052', 'split-ana@example.test'),
    ('00000000-0000-4000-a000-000000000053', 'split-bruno@example.test');

insert into public.trips (id, name, organizer_id) values
    ('00000000-0000-4000-b000-000000000051', 'Split test', '00000000-0000-4000-a000-000000000051');
insert into public.trip_members (trip_id, user_id) values
    ('00000000-0000-4000-b000-000000000051', '00000000-0000-4000-a000-000000000051'),
    ('00000000-0000-4000-b000-000000000051', '00000000-0000-4000-a000-000000000052'),
    ('00000000-0000-4000-b000-000000000051', '00000000-0000-4000-a000-000000000053');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000052';

select lives_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', null, 'Dinner', 1000,
        '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052', '00000000-0000-4000-a000-000000000053']::uuid[],
        '{"00000000-0000-4000-a000-000000000052": 700, "00000000-0000-4000-a000-000000000053": 300}'::jsonb)
$$, 'A member can log an expense with custom shares');

select is(
    (select array_agg(share_cents order by share_cents desc) from public.trip_expense_participants),
    array[700, 300], 'Every participant owes exactly the share that was given'
);

select throws_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', null, 'Short', 1000,
        '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052', '00000000-0000-4000-a000-000000000053']::uuid[],
        '{"00000000-0000-4000-a000-000000000052": 700, "00000000-0000-4000-a000-000000000053": 200}'::jsonb)
$$, 'P0001', 'The shares must add up to the amount of the expense.', 'Shares that do not add up to the amount are rejected');

select throws_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', null, 'Extra', 1000,
        '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052']::uuid[],
        '{"00000000-0000-4000-a000-000000000052": 500, "00000000-0000-4000-a000-000000000053": 500}'::jsonb)
$$, 'P0001', 'The shares must be given for exactly the participants.', 'Shares for people who are not participants are rejected');

select throws_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', null, 'Negative', 1000,
        '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052', '00000000-0000-4000-a000-000000000053']::uuid[],
        '{"00000000-0000-4000-a000-000000000052": 1500, "00000000-0000-4000-a000-000000000053": -500}'::jsonb)
$$, 'P0001', 'Every share must be a whole number of cents.', 'Negative shares are rejected');

select throws_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', null, 'Decimal', 1000,
        '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052', '00000000-0000-4000-a000-000000000053']::uuid[],
        '{"00000000-0000-4000-a000-000000000052": 500.5, "00000000-0000-4000-a000-000000000053": 499.5}'::jsonb)
$$, 'P0001', 'Every share must be a whole number of cents.', 'Fractions of a cent are rejected');

select lives_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051', (select id from public.trip_expenses limit 1),
        'Dinner (equal)', 1001, '00000000-0000-4000-a000-000000000052',
        array['00000000-0000-4000-a000-000000000052', '00000000-0000-4000-a000-000000000053']::uuid[])
$$, 'An expense with custom shares can be edited back to an equal split');

select is(
    (select array_agg(share_cents order by share_cents desc) from public.trip_expense_participants),
    array[501, 500], 'Without shares the expense is split equally again'
);

select is(
    (select count(*) from public.trip_expenses),
    1::bigint, 'Rejected expenses are not stored'
);

select * from finish();
rollback;
