-- Notify the receiver when a settlement payment request is created (pending) in settlement_payments.
drop trigger if exists settlement_payments_notify_recipient on public.settlement_payments;
drop function if exists public.notify_settlement_payment_recipient();

create or replace function public.notify_settlement_payment_confirmed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_payer_name text;
begin
    if new.status <> 'pending' then
        return new;
    end if;

    if tg_op = 'UPDATE' and old.status = 'pending' then
        return new;
    end if;

    select coalesce(
        nullif(profile.username, ''),
        nullif(account.raw_user_meta_data ->> 'full_name', ''),
        nullif(account.raw_user_meta_data ->> 'name', ''),
        account.email,
        'A trip member'
    )
    into v_payer_name
    from auth.users as account
    left join public.profiles as profile on profile.id = account.id
    where account.id = new.from_user;

    insert into public.trip_notifications (trip_id, recipient_id, kind, message)
    values (
        new.trip_id,
        new.to_user,
        'payment_received',
        v_payer_name || ' marked a payment of €' ||
            to_char(new.amount_cents / 100.0, 'FM9999999990.00') ||
            ' as paid to you.'
    );

    return new;
end;
$$;

revoke all on function public.notify_settlement_payment_confirmed() from public, anon, authenticated;

drop trigger if exists settlement_payments_notify_confirmed on public.settlement_payments;
create trigger settlement_payments_notify_confirmed
    after insert or update of status on public.settlement_payments
    for each row
    execute function public.notify_settlement_payment_confirmed();
