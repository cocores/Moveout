// Plain-language guides for the Resources screen. General information, not legal advice;
// state-specific numbers come from stateLaws.js and stateResources.js.
import { t } from './i18n';

export const WEAR_VS_DAMAGE = {
  wear: [
    'Paint faded or slightly scuffed from normal living',
    'A few small nail or pushpin holes',
    'Carpet worn thin along walking paths',
    'Light scratches on floors from furniture',
    'Blinds or curtains faded by sunlight',
    'Loose door handles or worn cabinet hinges',
    'Grout or caulk discolored with age',
    'Minor marks where furniture touched the walls',
  ],
  damage: [
    'Large holes, or many holes, in walls or doors',
    'Paint colors the landlord didn’t approve',
    'Pet urine stains, odors or scratched doors',
    'Burns, deep gouges or water damage from spills',
    'Broken or bent blinds, torn screens, cracked glass',
    'Cracked tiles, chipped countertops or broken fixtures',
    'Missing items: keys, remotes, oven racks, shelves',
    'Trash or belongings left behind',
  ],
};

/** Each guide: {id, title, summary, steps?: string[], points?: string[]}. `law` lets text reference the state rule. */
export function renterGuides(law) {
  const days = law ? (law.business ? t('{n} business days', { n: law.days }) : t('{n} days', { n: law.days })) : t('the time your state allows (usually 14–30 days)');
  return [
    {
      id: 'deposit-back',
      title: t('Getting your deposit back'),
      summary: t('What to do from the week before you leave until the money arrives.'),
      steps: [
        t('Clean to the condition you moved in, not better. Use Clean exit to photograph every room, the oven, fridge and closets.'),
        t('Return every key and remote. Ask for a receipt or text a photo of them on the counter.'),
        t('Give your forwarding address in writing (email works). Several states start the clock or require it before the landlord must pay.'),
        law?.itemized !== false
          ? t('Your landlord has {days} after move-out to return the deposit or send an itemized list of deductions.', { days })
          : t('Your landlord has {days} after move-out to return the deposit.', { days }),
        t('If the deadline passes or a charge is wrong, send a demand letter (template below) and keep proof you sent it.'),
        t('Still nothing after about two weeks? File in small claims court. You don’t need a lawyer.'),
      ],
    },
    {
      id: 'not-chargeable',
      title: t('What landlords usually can’t charge for'),
      summary: t('Common deductions that don’t hold up.'),
      points: [
        t('Normal wear and tear (see the comparison below).'),
        t('Anything already there at move-in, especially if your move-in report shows it.'),
        t('Full replacement cost of something old. Carpet, paint and appliances lose value each year, so a 7-year-old carpet is worth little.'),
        t('Routine cleaning or repainting between tenants, when you left the place reasonably clean.'),
        t('Upgrades: replacing working items with nicer ones.'),
        t('Vague charges with no amount, receipt or description. Many states require an itemized list, and some require receipts.'),
      ],
    },
  ];
}

export function landlordGuides(law) {
  const days = law ? (law.business ? t('{n} business days', { n: law.days }) : t('{n} days', { n: law.days })) : t('your state’s deadline');
  return [
    {
      id: 'deadline',
      title: t('Meeting the return deadline'),
      summary: t('Missing it can cost the right to keep anything, plus penalties.'),
      steps: [
        t('Do the move-out walkthrough as soon as you have the keys back, with photos of every room.'),
        t('Send the itemized statement and any refund within {days} of move-out.', { days }),
        t('Mail it to the tenant’s forwarding address, and email a copy. Keep proof of mailing; certified mail is safest.'),
        t('List each deduction with the amount and the reason, and attach receipts or estimates.'),
        t('Refund the balance with the statement. Don’t wait for repairs to finish; use an estimate and note it.'),
        t('Log the date with Mark sent on the deduction packet.'),
      ],
    },
    {
      id: 'deductible',
      title: t('What you can deduct'),
      summary: t('Charges that hold up when they’re documented.'),
      points: [
        t('Damage beyond normal wear and tear, compared with the signed move-in report.'),
        t('Cleaning needed to return the unit to its move-in condition (not a flat fee for routine turnover).'),
        t('Missing items: keys, remotes, appliance parts, fixtures.'),
        t('Unpaid rent and charges the lease allows, where your state permits taking them from the deposit.'),
        t('Not: normal wear, conditions recorded at move-in, or upgrades.'),
      ],
    },
    {
      id: 'documenting',
      title: t('Documenting charges'),
      summary: t('How to make a deduction hard to dispute.'),
      points: [
        t('Pair each charge with a move-in photo and a move-out photo of the same spot. The packet does this automatically.'),
        t('Use real invoices, receipts or written estimates. Keep them for at least the small-claims filing period.'),
        t('Prorate replacements by age. Enter the item’s age in the move-out sheet and the charge adjusts.'),
        t('Charge reasonable labor rates. If you do the work yourself, bill an hourly rate you could defend.'),
        t('Get the tenant’s signature on the move-in report. Without one, the move-in condition is your word against theirs.'),
      ],
    },
  ];
}

/** Demand letter a renter can send when the deposit is late or deductions are wrong. */
export function demandLetter({ law, apt = {}, amount, interest }) {
  const due = apt.dueDate ? ` by ${apt.dueDate}` : '';
  const statute = law ? ` under ${law.statute}` : ' under my state’s security deposit law';
  return `${apt.today || '[Date]'}

${apt.landlordName || '[Landlord or property manager]'}
${apt.landlordEmail || '[Address or email]'}

Re: Return of security deposit — ${apt.fullAddress || '[Rental address]'}

I moved out of ${apt.fullAddress || '[address]'} on ${apt.moveOutDate || '[move-out date]'} and returned the keys. My security deposit was ${apt.deposit || '[amount]'}${interest ? `, and it has earned ${interest} in interest, which the law requires be paid with it` : ''}.${
    apt.forwardingAddress ? ` My forwarding address is ${apt.forwardingAddress}.` : ''
  }

${law ? `${law.name} law requires a landlord to return the deposit, or provide an itemized statement of deductions, within ${law.days} ${law.business ? 'business ' : ''}days after the tenancy ends${due}.` : `State law requires a landlord to return the deposit, or provide an itemized statement of deductions, within a set number of days after the tenancy ends${due}.`} [I have not received my deposit or a statement. / The deductions you made are for normal wear and tear or conditions that existed when I moved in, as shown in my move-in report.]

Please return ${amount || '[amount]'} within 14 days of this letter. If I don’t receive it, I will file a claim in small claims court${statute}.${law ? ` In ${law.name}, the penalty for wrongfully withholding a deposit is: ${law.penalty}.` : ''}

I have dated move-in and move-out photos and reports, and I am happy to share them.

Sincerely,
${apt.tenantName || '[Your name]'}`;
}

/** Notice a landlord can send before move-out, inviting the tenant to a walkthrough. */
export function walkthroughNotice({ law, unit = {}, company }) {
  return `${unit.today || '[Date]'}

Dear ${unit.tenantName || '[Tenant]'},

Your lease at ${unit.address || '[address]'} ends on ${unit.leaseEnd || '[date]'}. Before you move out, you’re welcome to join us for a walkthrough so we can point out anything that might lead to a deduction while there’s still time to fix it.

Please reply with a few times that work for you in the two weeks before your move-out date. On move-out day, please:
• Return all keys, fobs and remotes.
• Remove all belongings and trash.
• Leave a forwarding address in writing so we can send your deposit${law ? ` within ${law.days} ${law.business ? 'business ' : ''}days, as ${law.name} law requires` : ''}.

We’ll compare the unit with the move-in report you signed, and normal wear and tear won’t be charged.

Thank you,
${company || '[Your name or company]'}`;
}
