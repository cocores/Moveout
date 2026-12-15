// Splitting a returned deposit among roommates.
// Each roommate gets back what they put in, minus charges assigned to them, minus their share of shared charges.
// Charges not explained by an itemized line (deposit − received − itemized) are treated as shared, so the payouts
// always add up to exactly what the landlord returned.

const cents = (n) => Math.round(n * 100);

/**
 * people: [{id, name, paid}]  received: total the landlord returned (including any interest)
 * charges: [{amount, who: personId | 'shared'}]  sharedBy: 'paid' (in proportion to what each paid) | 'equal'
 * Returns {deposit, totalCharges, shared, unexplained, rows: [{id, name, paid, own, sharedPart, gets}]}; all amounts in dollars.
 */
export function splitDeposit({ people, received, charges = [], sharedBy = 'paid' }) {
  const paid = people.map((p) => cents(Number(p.paid) || 0));
  const deposit = paid.reduce((a, b) => a + b, 0);
  const got = cents(Number(received) || 0);
  const own = people.map((p) => charges.filter((c) => c.who === p.id).reduce((s, c) => s + cents(Number(c.amount) || 0), 0));
  const itemizedShared = charges.filter((c) => c.who === 'shared' || !people.some((p) => p.id === c.who)).reduce((s, c) => s + cents(Number(c.amount) || 0), 0);
  const totalCharges = deposit - got;
  const unexplained = totalCharges - itemizedShared - own.reduce((a, b) => a + b, 0);
  const shared = itemizedShared + unexplained;

  // Divide the shared amount by weight, handing leftover cents out one at a time so the total is exact.
  const weights = sharedBy === 'equal' || !deposit ? people.map(() => 1) : paid;
  const wsum = weights.reduce((a, b) => a + b, 0) || 1;
  const parts = weights.map((w) => Math.trunc((shared * w) / wsum));
  let left = shared - parts.reduce((a, b) => a + b, 0);
  for (let i = 0; left !== 0 && people.length; i = (i + 1) % people.length) {
    parts[i] += Math.sign(left);
    left -= Math.sign(left);
  }

  const d = (c) => c / 100;
  return {
    deposit: d(deposit),
    totalCharges: d(totalCharges),
    shared: d(shared),
    unexplained: d(unexplained),
    rows: people.map((p, i) => ({ id: p.id, name: p.name, paid: d(paid[i]), own: d(own[i]), sharedPart: d(parts[i]), gets: d(paid[i] - own[i] - parts[i]) })),
  };
}

/** Who pays whom when one person received the whole refund. */
export function settleUp(rows, receiverId) {
  const receiver = rows.find((r) => r.id === receiverId);
  if (!receiver) return [];
  return rows
    .filter((r) => r.id !== receiverId && r.gets !== 0)
    .map((r) => (r.gets > 0 ? { from: receiver.name, to: r.name, amount: r.gets } : { from: r.name, to: receiver.name, amount: -r.gets }));
}
