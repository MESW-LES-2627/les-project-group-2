begin;

create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
    ('00000000-0000-4000-a000-000000000051', 'notification-organizer@example.test'),
    ('00000000-0000-4000-a000-000000000052', 'notification-member-one@example.test'),
    ('00000000-0000-4000-a000-000000000053', 'notification-member-two@example.test'),
    ('00000000-0000-4000-a000-000000000054', 'notification-outsider@example.test');

insert into public.trips (id, name, organizer_id)
values (
    '00000000-0000-4000-b000-000000000051',
    'Notification test',
    '00000000-0000-4000-a000-000000000051'
);

insert into public.trip_members (trip_id, user_id) values
    ('00000000-0000-4000-b000-000000000051', '00000000-0000-4000-a000-000000000052'),
    ('00000000-0000-4000-b000-000000000051', '00000000-0000-4000-a000-000000000053');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000052';

insert into public.pins (trip_id, name, category, lat, lng, proposed_by)
values (
    '00000000-0000-4000-b000-000000000051',
    'City park',
    'visit',
    41.15,
    -8.61,
    'notification-member-one@example.test'
);

select is(
    (select count(*) from public.trip_notifications),
    0::bigint,
    'The member who proposed a pin does not receive their own notification'
);

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000053';

select is(
    (select count(*) from public.trip_notifications where kind = 'pin_proposed'),
    1::bigint,
    'Other trip members receive a notification for a proposed pin'
);

select is(
    (select message from public.trip_notifications where kind = 'pin_proposed'),
    'A new pin was proposed: City park',
    'The pin notification identifies the proposal'
);

select lives_ok($$
    update public.trip_notifications
    set read_at = now()
    where kind = 'pin_proposed'
$$, 'A recipient can mark their own notification as read');

select ok(
    (select read_at is not null from public.trip_notifications where kind = 'pin_proposed'),
    'Marking a notification as read records its read timestamp'
);

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000051';

select lives_ok($$
    update public.trips
    set locked_start_date = '2099-07-02',
        locked_end_date = '2099-07-05'
    where id = '00000000-0000-4000-b000-000000000051'
$$, 'Locking trip dates succeeds for the organizer');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000053';

select is(
    (select count(*) from public.trip_notifications where kind = 'dates_locked'),
    1::bigint,
    'Trip members receive a notification when the organizer locks dates'
);

select is(
    (select message from public.trip_notifications where kind = 'dates_locked'),
    'Dates for "Notification test" have been locked.',
    'The date-lock notification includes the trip name'
);

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000054';

select is(
    (select count(*) from public.trip_notifications),
    0::bigint,
    'Users outside the trip cannot read its notifications'
);

select throws_ok($$
    insert into public.pins (trip_id, name, category, lat, lng, proposed_by)
    values (
        '00000000-0000-4000-b000-000000000051',
        'Unauthorized pin',
        'visit',
        41.15,
        -8.61,
        'notification-outsider@example.test'
    )
$$, '42501', null, 'A non-member cannot propose a pin or trigger notifications');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000052';

select lives_ok($$
    select public.save_trip_expense(
        '00000000-0000-4000-b000-000000000051',
        null,
        'Dinner',
        2000,
        '00000000-0000-4000-a000-000000000052',
        array[
            '00000000-0000-4000-a000-000000000052',
            '00000000-0000-4000-a000-000000000053'
        ]::uuid[]
    )
$$, 'A member can create an expense used to calculate outstanding payments');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000053';

select lives_ok($$
    select public.mark_trip_settlement_paid(
        '00000000-0000-4000-b000-000000000051',
        '00000000-0000-4000-a000-000000000052',
        1000
    )
$$, 'A debtor can mark an outstanding payment as paid');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000052';

select is(
    (select count(*) from public.trip_notifications where kind = 'payment_received'),
    1::bigint,
    'The recipient is notified when a payment is marked as paid'
);

select is(
    (select message from public.trip_notifications where kind = 'payment_received'),
    'notification-member-two@example.test marked a payment of €10.00 as paid to you.',
    'The payment notification identifies the payer and amount'
);

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000053';

select throws_ok($$
    select public.mark_trip_settlement_paid(
        '00000000-0000-4000-b000-000000000051',
        '00000000-0000-4000-a000-000000000052',
        1
    )
$$, 'P0001', 'The payment exceeds the outstanding amount.', 'A settled debt cannot be paid twice');

select throws_ok($$
    insert into public.trip_payments (trip_id, from_user_id, to_user_id, amount_cents)
    values (
        '00000000-0000-4000-b000-000000000051',
        '00000000-0000-4000-a000-000000000053',
        '00000000-0000-4000-a000-000000000052',
        1
    )
$$, '42501', null, 'Payments cannot be inserted without the validated payment function');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000054';

select throws_ok($$
    select public.mark_trip_settlement_paid(
        '00000000-0000-4000-b000-000000000051',
        '00000000-0000-4000-a000-000000000052',
        1
    )
$$, 'P0001', 'Only trip members can record payments.', 'A non-member cannot record a trip payment');

select is(
    (select count(*) from public.trip_payments),
    0::bigint,
    'Users outside the trip cannot read its payments'
);

rollback;
