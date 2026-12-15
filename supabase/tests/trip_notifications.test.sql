begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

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

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000054';

select is(
    (select count(*) from public.trip_notifications),
    0::bigint,
    'Users outside the trip cannot read its notifications'
);

rollback;
