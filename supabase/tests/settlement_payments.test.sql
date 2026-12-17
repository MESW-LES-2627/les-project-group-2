begin;

create extension if not exists pgtap with schema extensions;
select plan(23);

-- Organizer (41), Ana (42) and Bruno (43) are members, 44 is an outsider.
insert into auth.users (id, email) values
    ('00000000-0000-4000-a000-000000000041', 'payment-organizer@example.test'),
    ('00000000-0000-4000-a000-000000000042', 'payment-ana@example.test'),
    ('00000000-0000-4000-a000-000000000043', 'payment-bruno@example.test'),
    ('00000000-0000-4000-a000-000000000044', 'payment-outsider@example.test');

insert into public.trips (id, name, organizer_id) values
    ('00000000-0000-4000-b000-000000000041', 'Payment test', '00000000-0000-4000-a000-000000000041');
insert into public.trip_members (trip_id, user_id) values
    ('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042'),
    ('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043');

-- Ana pays a 30.00 dinner for the three of them: she is owed 20.00 and the other two owe 10.00 each.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000042';

do $$
begin
    perform public.save_trip_expense(
        '00000000-0000-4000-b000-000000000041', null, 'Dinner', 3000,
        '00000000-0000-4000-a000-000000000042',
        array['00000000-0000-4000-a000-000000000041', '00000000-0000-4000-a000-000000000042',
              '00000000-0000-4000-a000-000000000043']::uuid[]);
end
$$;

-- Bruno says he paid Ana 10.00.
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000043';

select lives_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042', 1000)
$$, 'A debtor can mark a payment as paid');

select is(
    (select status from public.settlement_payments),
    'pending', 'The payment waits for the receiver as pending');

reset role;
select is(
    (select count(*) from public.trip_notifications
     where trip_id = '00000000-0000-4000-b000-000000000041'
       and recipient_id = '00000000-0000-4000-a000-000000000042'
       and kind = 'payment_received'),
    1::bigint, 'The receiver is notified when a payment is marked as paid');

select is(
    (select message from public.trip_notifications
     where trip_id = '00000000-0000-4000-b000-000000000041'
       and recipient_id = '00000000-0000-4000-a000-000000000042'
       and kind = 'payment_received'),
    'payment-bruno@example.test marked a payment of €10.00 as paid to you.',
    'The payment notification identifies the payer and amount');

select is(
    public.trip_member_balance('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043'),
    -1000::bigint, 'A pending payment does not change the balances');
set local role authenticated;

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042', 500)
$$, 'P0001', 'This payment is already waiting for confirmation.', 'Only one payment per pair can be pending');

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000041', 1001)
$$, 'P0001', 'This payment is larger than the debt it would settle.', 'A payment cannot be larger than the debt');

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043', 100)
$$, 'P0001', 'Choose another member to pay.', 'A member cannot pay themselves');

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000044', 100)
$$, 'P0001', 'The receiver must be a member of the trip.', 'The receiver must be a trip member');

select throws_ok($$
    select public.respond_to_settlement_payment((select id from public.settlement_payments), true)
$$, 'P0001', 'Only the receiver can confirm or reject this payment.', 'The payer cannot confirm their own payment');

-- Ana is owed money, so she cannot say she paid.
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000042';

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043', 100)
$$, 'P0001', 'This payment is larger than the debt it would settle.', 'Someone who owes nothing cannot mark a payment');

select lives_ok($$
    select public.respond_to_settlement_payment((select id from public.settlement_payments), true)
$$, 'The receiver can confirm a pending payment');

select is(
    (select status from public.settlement_payments),
    'confirmed', 'A confirmed payment is shown as paid');

select is(
    (select count(*)::integer from public.trip_notifications where kind = 'payment_received'),
    1, 'Confirming a settlement payment creates a payment_received notification for the receiver');

select is(
    (select message from public.trip_notifications where kind = 'payment_received'),
    'payment-bruno@example.test marked a payment of €10.00 as paid to you.',
    'The settlement payment notification identifies the payer and amount');

reset role;
select is(
    (select array[
        public.trip_member_balance('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042'),
        public.trip_member_balance('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043')]),
    array[1000::bigint, 0::bigint], 'Confirming the payment updates the balances');
set local role authenticated;

select throws_ok($$
    select public.respond_to_settlement_payment((select id from public.settlement_payments), false)
$$, 'P0001', 'This payment is not waiting for confirmation.', 'A confirmed payment cannot be rejected');

-- The organizer says they paid Ana 10.00 and Ana rejects it.
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000041';

select lives_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042', 1000)
$$, 'Another debtor can mark a payment to the same receiver');

set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000042';

select lives_ok($$
    select public.respond_to_settlement_payment(
        (select id from public.settlement_payments where from_user = '00000000-0000-4000-a000-000000000041'), false)
$$, 'The receiver can reject a pending payment');

select is(
    (select count(*)::integer from public.settlement_payments where from_user = '00000000-0000-4000-a000-000000000041'),
    0, 'A rejected payment goes back to unpaid');

select throws_ok($$
    insert into public.settlement_payments (trip_id, from_user, to_user, amount_cents, status)
    values ('00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000043',
            '00000000-0000-4000-a000-000000000042', 1, 'confirmed')
$$, '42501', 'permission denied for table settlement_payments', 'Payments cannot be written directly');

-- An outsider sees nothing and cannot mark payments.
set local request.jwt.claim.sub = '00000000-0000-4000-a000-000000000044';

select is(
    (select count(*)::integer from public.settlement_payments),
    0, 'Only trip members can see the payments');

select throws_ok($$
    select public.mark_settlement_paid(
        '00000000-0000-4000-b000-000000000041', '00000000-0000-4000-a000-000000000042', 100)
$$, 'P0001', 'Only trip members can mark payments.', 'An outsider cannot mark a payment');

select * from finish();
rollback;
