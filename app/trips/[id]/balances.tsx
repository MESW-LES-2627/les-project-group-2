/**
 * @file app/trips/[id]/balances.tsx
 * @brief Who is owed and who owes after the shared expenses, the fewest payments that settle everything (US-5.2)
 * and the payments the group has already made, which the receiver confirms or rejects (US-5.3).
 */

import { formatCents, type Expense } from '@/utils/expenses'
import { computeBalances, simplifyDebts, type Balance, type Settlement, type SettlementPayment } from '@/utils/settlements'
import { PaymentForm, PaymentResponseButtons, type PayableMember } from './payment-actions'

interface BalancesMember {
  user_id: string
  display_name: string
}

interface BalancesProps {
  tripId: string
  members: BalancesMember[]
  expenses: Expense[]
  payments?: SettlementPayment[]
  currentUserId: string
  tripId?: string
  payments?: RecordedPayment[]
  allowMarkPaid?: boolean
}

type NameOf = (userId: string, subject?: boolean) => string

const FORMER_MEMBER = 'A former member'

/**
 * @brief Describes a balance in words, e.g. "is owed €12.00", or "are owed €12.00" for the current user.
 */
function describeBalance(cents: number, isCurrentUser: boolean): string {
  if (cents > 0) return `${isCurrentUser ? 'are' : 'is'} owed ${formatCents(cents)}`
  if (cents < 0) return `${isCurrentUser ? 'owe' : 'owes'} ${formatCents(-cents)}`
  return `${isCurrentUser ? 'are' : 'is'} settled up`
}

/**
 * @brief Builds the net balance of every current member (zero when they have no expenses) plus anyone
 * who left the trip but still has an open balance.
 */
function balancesOfEveryone(
  members: BalancesMember[],
  expenses: Expense[],
  payments: SettlementPayment[]
): Balance[] {
  const computed = new Map(computeBalances(expenses, payments).map((balance) => [balance.userId, balance.cents]))
  const memberIds = new Set(members.map((member) => member.user_id))
  const former = [...computed.entries()].filter(([userId, cents]) => !memberIds.has(userId) && cents !== 0)

  return [
    ...members.map((member) => ({ userId: member.user_id, cents: computed.get(member.user_id) ?? 0 })),
    ...former.map(([userId, cents]) => ({ userId, cents })),
  ].sort((a, b) => b.cents - a.cents || a.userId.localeCompare(b.userId))
}

/**
 * @brief The members the current user can say they paid: they owe money, the other member is owed money and
 * no payment to them is waiting for confirmation. A payment cannot be larger than what either side has open.
 */
function membersYouCanPay(
  balances: Balance[],
  members: BalancesMember[],
  pendingPairs: Set<string>,
  currentUserId: string,
  nameOf: NameOf
): PayableMember[] {
  const debt = -(balances.find((balance) => balance.userId === currentUserId)?.cents ?? 0)
  if (debt <= 0) return []

  const memberIds = new Set(members.map((member) => member.user_id))
  return balances
    .filter(
      (balance) =>
        balance.cents > 0 &&
        memberIds.has(balance.userId) &&
        !pendingPairs.has(`${currentUserId}-${balance.userId}`)
    )
    .map((balance) => ({
      userId: balance.userId,
      name: nameOf(balance.userId, false),
      maxCents: Math.min(debt, balance.cents),
    }))
    .sort((a, b) => b.maxCents - a.maxCents || a.userId.localeCompare(b.userId))
}

/**
 * @brief The status of a payment: waiting for the receiver, or paid.
 */
function StatusBadge({
  status,
  testId,
  pendingLabel = 'Pending confirmation',
}: {
  status: SettlementPayment['status']
  testId: string
  pendingLabel?: string
}) {
  const pending = status === 'pending'

  return (
    <span
      data-testid={testId}
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        pending ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'
      }`}
    >
      {pending ? pendingLabel : 'Paid'}
    </span>
  )
}

interface SettlementRowProps {
  settlement: Settlement
  pendingCents: number
  currentUserId: string
  nameOf: NameOf
}

/**
 * @brief One suggested payment. It shows as pending once the debtor said they paid it, with the pending amount when that is only part of it.
 */
function SettlementRow({ settlement, pendingCents, currentUserId, nameOf }: SettlementRowProps) {
  const youPay = settlement.from === currentUserId

  return (
    <li
      data-testid="settlement"
      className="flex items-center justify-between gap-4 rounded-2xl bg-gray-50 px-4 py-3 text-sm"
    >
      <span className="text-gray-800">
        <strong>{nameOf(settlement.from)}</strong> {youPay ? 'pay' : 'pays'}{' '}
        <strong>{nameOf(settlement.to, false)}</strong>
      </span>
      <span className="flex items-center gap-4">
        <span className="font-bold text-gray-900">{formatCents(settlement.cents)}</span>
        {pendingCents > 0 && (
          <StatusBadge
            status="pending"
            testId="settlement-status"
            pendingLabel={
              pendingCents >= settlement.cents
                ? 'Pending confirmation'
                : `${formatCents(pendingCents)} pending confirmation`
            }
          />
        )}
      </span>
    </li>
  )
}

interface PaymentRowProps {
  tripId: string
  payment: SettlementPayment
  currentUserId: string
  nameOf: NameOf
}

/**
 * @brief One payment that was marked as paid. The receiver of a pending payment can confirm or reject it.
 */
function PaymentRow({ tripId, payment, currentUserId, nameOf }: PaymentRowProps) {
  const canRespond = payment.status === 'pending' && payment.to === currentUserId

  return (
    <li
      data-testid="payment"
      className="flex items-center justify-between gap-4 rounded-2xl bg-gray-50 px-4 py-3 text-sm"
    >
      <span className="text-gray-800">
        <strong>{nameOf(payment.from)}</strong> paid <strong>{nameOf(payment.to, false)}</strong>{' '}
        {formatCents(payment.cents)}
      </span>
      <span className="flex items-center gap-4">
        <StatusBadge status={payment.status} testId="payment-status" />
        {canRespond && <PaymentResponseButtons tripId={tripId} paymentId={payment.id} />}
      </span>
    </li>
  )
}

/**
 * @brief Balances section of the trip workspace: the net balance of every member, who pays whom and the
 * payments already made. Everything is recalculated from the expenses and the confirmed payments each time
 * the page is rendered, so it is always up to date.
 * @param props Component properties.
 */
export function Balances({ tripId, members, expenses, payments = [], currentUserId }: BalancesProps) {
  const names = new Map(members.map((member) => [member.user_id, member.display_name]))
  const nameOf: NameOf = (userId, subject = true) => {
    if (userId === currentUserId) return subject ? 'You' : 'you'
    return names.get(userId) ?? FORMER_MEMBER
  }
  const balances = balancesOfEveryone(members, expenses, payments)
  const settlements = simplifyDebts(balances)
  const pendingCents = new Map(
    payments
      .filter((payment) => payment.status === 'pending')
      .map((payment) => [`${payment.from}-${payment.to}`, payment.cents] as const)
  )
  const pendingPairs = new Set(pendingCents.keys())
  const payableMembers = membersYouCanPay(balances, members, pendingPairs, currentUserId, nameOf)

  return (
    <section data-testid="balances-section" className="mt-8 rounded-3xl bg-white p-7 shadow-sm sm:p-8">
      <h2 className="text-xl font-bold text-gray-900">Balances</h2>
      <p className="mt-1 text-sm text-gray-500">
        Who is owed and who owes after the shared expenses, and the fewest payments that settle everything.
      </p>

      {expenses.length === 0 && payments.length === 0 ? (
        <p data-testid="balances-empty" className="mt-6 text-sm text-gray-500">
          Add an expense to see who owes whom.
        </p>
      ) : (
        <>
          <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-400">Net balance</h3>
          <ul className="mt-2 divide-y divide-gray-100">
            {balances.map((balance) => (
              <li
                key={balance.userId}
                data-testid={`balance-${balance.userId}`}
                className="flex items-center justify-between gap-4 py-3"
              >
                <span className="font-medium text-gray-900">{nameOf(balance.userId)}</span>
                <span
                  className={`text-sm font-semibold ${
                    balance.cents > 0 ? 'text-green-700' : balance.cents < 0 ? 'text-red-700' : 'text-gray-500'
                  }`}
                >
                  {describeBalance(balance.cents, balance.userId === currentUserId)}
                </span>
              </li>
            ))}
          </ul>

          <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-400">Settle up</h3>
          {settlements.length === 0 ? (
            <p data-testid="settlements-empty" className="mt-2 text-sm text-gray-600">
              Everyone is settled up.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {settlements.map((settlement) => (
                <SettlementRow
                  key={`${settlement.from}-${settlement.to}`}
                  settlement={settlement}
                  pendingCents={pendingCents.get(`${settlement.from}-${settlement.to}`) ?? 0}
                  currentUserId={currentUserId}
                  nameOf={nameOf}
                />
              ))}
            </ul>
          )}

          {payableMembers.length > 0 && <PaymentForm tripId={tripId} options={payableMembers} />}

          {payments.length > 0 && (
            <>
              <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-gray-400">Payments</h3>
              <ul className="mt-2 space-y-2">
                {payments.map((payment) => (
                  <PaymentRow
                    key={payment.id}
                    tripId={tripId}
                    payment={payment}
                    currentUserId={currentUserId}
                    nameOf={nameOf}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}
