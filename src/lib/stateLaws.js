// Security deposit return rules by US state, compiled December 2026 from state statutes.
// A starting point, not legal advice: cities (e.g. Chicago, Seattle) and leases can add rules, and statutes change.
// days: deadline after move-out to return the deposit or send the itemized statement (business: counted in business days).
// verify: sources disagreed or the statute is ambiguous.
export const STATE_LAWS = [
  {"code": "AL", "name": "Alabama", "days": 60, "business": false, "itemized": true, "interest": false, "penalty": "2× deposit", "statute": "Ala. Code § 35-9A-201", "note": "60 days after tenancy ends and possession delivered.", "verify": false},
  {"code": "AK", "name": "Alaska", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld", "statute": "Alaska Stat. § 34.03.070", "note": "14 days if tenant gave proper notice and no damage deductions; 30 days if damage deducted or no proper notice.", "verify": true},
  {"code": "AZ", "name": "Arizona", "days": 14, "business": true, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld + damages", "statute": "A.R.S. § 33-1321", "note": "14 days excluding weekends/holidays after termination, possession and tenant's demand.", "verify": false},
  {"code": "AR", "name": "Arkansas", "days": 60, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld + fees", "statute": "Ark. Code §§ 18-16-305, -306", "note": "Landlords with 5 or fewer units exempt unless managed by a third party.", "verify": false},
  {"code": "CA", "name": "California", "days": 21, "business": false, "itemized": true, "interest": false, "penalty": "Up to 2× deposit (bad faith) + actual damages", "statute": "Cal. Civ. Code § 1950.5", "note": "Receipts for deductions ≥$125; 1-month deposit cap (AB 12, 2024); move-in/out photo rules (AB 2801).", "verify": false},
  {"code": "CO", "name": "Colorado", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "3× amount wrongfully withheld + fees (willful)", "statute": "C.R.S. § 38-12-103", "note": "Lease may extend to max 60 days. HB25-1249 (eff. 1/1/2026): '30 days' wording, 1-month deposit cap.", "verify": false},
  {"code": "CT", "name": "Connecticut", "days": 21, "business": false, "itemized": true, "interest": true, "penalty": "2× deposit", "statute": "Conn. Gen. Stat. § 47a-21", "note": "21 days (cut from 30 in 2023) or 15 days after forwarding address, if later. 2026 interest rate 0.49%.", "verify": false},
  {"code": "DE", "name": "Delaware", "days": 20, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld", "statute": "25 Del. C. § 5514", "note": "", "verify": false},
  {"code": "DC", "name": "District of Columbia", "days": 45, "business": false, "itemized": true, "interest": true, "penalty": "Treble damages (bad faith)", "statute": "D.C. Code § 42-3502.17; 14 DCMR §§ 308-311", "note": "45 days to refund or give notice of intent to withhold; itemized refund due within 30 days after that notice.", "verify": true},
  {"code": "FL", "name": "Florida", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Forfeits right to claim; fees to prevailing party", "statute": "Fla. Stat. § 83.49", "note": "15 days if no claim; 30 days to send claim notice by certified mail. Interest only if held in interest account.", "verify": false},
  {"code": "GA", "name": "Georgia", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "3× amount wrongfully withheld + fees (willful)", "statute": "O.C.G.A. §§ 44-7-34, 44-7-35", "note": "30 days after landlord regains possession. 2024 HB 404 caps deposits at 2 months' rent.", "verify": false},
  {"code": "HI", "name": "Hawaii", "days": 14, "business": false, "itemized": true, "interest": false, "penalty": "Up to 3× deposit (willful)", "statute": "Haw. Rev. Stat. § 521-44", "note": "", "verify": false},
  {"code": "ID", "name": "Idaho", "days": 21, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages", "statute": "Idaho Code § 6-321", "note": "21 days, or up to 30 days if the lease so provides.", "verify": false},
  {"code": "IL", "name": "Illinois", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "2× deposit + costs + fees", "statute": "765 ILCS 710/1; 765 ILCS 715", "note": "Itemized list in 30 days; 45 if no deductions. Applies to 5+ units; interest only 25+ units. Chicago stricter.", "verify": false},
  {"code": "IN", "name": "Indiana", "days": 45, "business": false, "itemized": true, "interest": false, "penalty": "Full deposit + attorney fees", "statute": "Ind. Code §§ 32-31-3-12, -16", "note": "", "verify": false},
  {"code": "IA", "name": "Iowa", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Bad faith: up to 2× monthly rent + actual damages", "statute": "Iowa Code § 562A.12", "note": "Interest earned in first 5 years belongs to landlord. Missing 30-day statement forfeits right to withhold.", "verify": false},
  {"code": "KS", "name": "Kansas", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "1.5× amount wrongfully withheld", "statute": "K.S.A. 58-2550", "note": "14 days after deductions determined, max 30 days after tenancy ends and tenant's demand.", "verify": false},
  {"code": "KY", "name": "Kentucky", "days": 60, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages", "statute": "KRS 383.580", "note": "No firm return deadline; sources cite 30 days (undisputed) to 60 days (disputed/unclaimed). Verify statute.", "verify": true},
  {"code": "LA", "name": "Louisiana", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Greater of $300 or 2× wrongfully retained (willful)", "statute": "La. R.S. 9:3251-3253", "note": "Refund within 1 month; Act 63 (eff. 8/1/2026) lets itemized statement follow up to 15 days later.", "verify": false},
  {"code": "ME", "name": "Maine", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully retained + fees", "statute": "14 M.R.S. §§ 6033-6034", "note": "30 days for written lease; 21 days for tenancy at will.", "verify": false},
  {"code": "MD", "name": "Maryland", "days": 45, "business": false, "itemized": true, "interest": true, "penalty": "Up to 3× amount withheld + fees", "statute": "Md. Code, Real Prop. § 8-203", "note": "Itemized list with supporting documentation required.", "verify": false},
  {"code": "MA", "name": "Massachusetts", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "3× deposit + interest + costs + fees", "statute": "Mass. Gen. Laws ch. 186, § 15B", "note": "Sworn itemized list with receipts/estimates required.", "verify": false},
  {"code": "MI", "name": "Michigan", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "2× amount retained", "statute": "MCL 554.609, 554.613", "note": "Tenant must give forwarding address within 4 days. 2026 PA 102 allows electronic refunds.", "verify": false},
  {"code": "MN", "name": "Minnesota", "days": 21, "business": false, "itemized": true, "interest": true, "penalty": "2× amount withheld + interest; $500 (bad faith)", "statute": "Minn. Stat. § 504B.178", "note": "3 weeks after tenancy ends and receipt of forwarding address; 1% simple interest.", "verify": false},
  {"code": "MS", "name": "Mississippi", "days": 45, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages + up to $200 (bad faith)", "statute": "Miss. Code § 89-8-21", "note": "", "verify": false},
  {"code": "MO", "name": "Missouri", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld", "statute": "Mo. Rev. Stat. § 535.300", "note": "", "verify": false},
  {"code": "MT", "name": "Montana", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Forfeits right to withhold", "statute": "Mont. Code §§ 70-25-202, -204", "note": "10 days if no deductions; 30 days with deductions.", "verify": true},
  {"code": "NE", "name": "Nebraska", "days": 14, "business": false, "itemized": true, "interest": false, "penalty": "Lesser of 1 mo. rent or 2× deposit + fees (bad faith)", "statute": "Neb. Rev. Stat. § 76-1416", "note": "", "verify": true},
  {"code": "NV", "name": "Nevada", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Deposit + up to 1× deposit (bad faith)", "statute": "Nev. Rev. Stat. § 118A.242", "note": "", "verify": true},
  {"code": "NH", "name": "New Hampshire", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "2× deposit + fees", "statute": "N.H. Rev. Stat. §§ 540-A:7, 540-A:8", "note": "Interest required if deposit held 1 year or more.", "verify": true},
  {"code": "NJ", "name": "New Jersey", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "2× amount wrongfully withheld + costs/fees", "statute": "N.J.S.A. 46:8-21.1", "note": "5 business days after fire, flood, condemnation or evacuation.", "verify": false},
  {"code": "NM", "name": "New Mexico", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "Forfeits deductions + fees; $250 (bad faith)", "statute": "N.M. Stat. § 47-8-18", "note": "Interest only if lease ≥1 year and deposit exceeds 1 month's rent.", "verify": false},
  {"code": "NY", "name": "New York", "days": 14, "business": false, "itemized": true, "interest": true, "penalty": "Forfeits deductions; up to 2× deposit (willful)", "statute": "N.Y. Gen. Oblig. Law §§ 7-103, 7-108", "note": "Interest required in buildings with 6+ units.", "verify": false},
  {"code": "NC", "name": "North Carolina", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages + fees (willful)", "statute": "N.C. Gen. Stat. §§ 42-52, 42-55", "note": "If damages can't be determined, interim accounting in 30 days and final in 60 days.", "verify": false},
  {"code": "ND", "name": "North Dakota", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "3× amount withheld (bad faith)", "statute": "N.D. Cent. Code § 47-16-07.1", "note": "Interest required if lease term is at least 9 months.", "verify": false},
  {"code": "OH", "name": "Ohio", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "2× amount wrongfully withheld + fees", "statute": "Ohio Rev. Code § 5321.16", "note": "5% interest on excess over greater of $50 or 1 month's rent, if tenancy ≥6 months.", "verify": false},
  {"code": "OK", "name": "Oklahoma", "days": 45, "business": false, "itemized": true, "interest": false, "penalty": "Deposit + costs/fees", "statute": "41 Okla. Stat. § 115", "note": "45 days after tenancy ends and tenant's written demand (demand within 6 months). Remedy text unverified.", "verify": true},
  {"code": "OR", "name": "Oregon", "days": 31, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld", "statute": "Or. Rev. Stat. § 90.300", "note": "", "verify": false},
  {"code": "PA", "name": "Pennsylvania", "days": 30, "business": false, "itemized": true, "interest": true, "penalty": "2× amount wrongfully withheld", "statute": "68 P.S. §§ 250.511b, 250.512", "note": "Interest from 25th month on deposits >$100. No list in 30 days forfeits right to withhold.", "verify": false},
  {"code": "RI", "name": "Rhode Island", "days": 20, "business": false, "itemized": true, "interest": false, "penalty": "2× amount wrongfully withheld + fees", "statute": "R.I. Gen. Laws § 34-18-19", "note": "", "verify": false},
  {"code": "SC", "name": "South Carolina", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "3× amount wrongfully withheld + fees", "statute": "S.C. Code § 27-40-410", "note": "", "verify": false},
  {"code": "SD", "name": "South Dakota", "days": 21, "business": false, "itemized": true, "interest": false, "penalty": "Up to $200 punitive (bad faith)", "statute": "S.D. Codified Laws § 43-32-24", "note": "SB 4 (2026) raised 14 to 21 days, eff. 7/1/2026; itemized accounting within 45 days on tenant request.", "verify": false},
  {"code": "TN", "name": "Tennessee", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages", "statute": "Tenn. Code § 66-28-301", "note": "Statute has no clear day count; 30 days commonly cited. URLTA counties only (pop. >75,000).", "verify": true},
  {"code": "TX", "name": "Texas", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "$100 + 3× wrongfully withheld + fees (bad faith)", "statute": "Tex. Prop. Code §§ 92.103-.109", "note": "Tenant must give forwarding address.", "verify": false},
  {"code": "UT", "name": "Utah", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Deposit + $100 + costs (bad faith)", "statute": "Utah Code §§ 57-17-3, 57-17-5", "note": "30 days after move-out, or 15 days after receiving forwarding address, if later.", "verify": false},
  {"code": "VT", "name": "Vermont", "days": 14, "business": false, "itemized": true, "interest": false, "penalty": "2× deposit (willful)", "statute": "9 V.S.A. § 4461", "note": "60 days for seasonal non-primary residences. Missing deadline forfeits right to withhold.", "verify": false},
  {"code": "VA", "name": "Virginia", "days": 45, "business": false, "itemized": true, "interest": false, "penalty": "Deposit + actual damages + fees (willful)", "statute": "Va. Code § 55.1-1226", "note": "No interest requirement in current statute.", "verify": false},
  {"code": "WA", "name": "Washington", "days": 30, "business": false, "itemized": true, "interest": false, "penalty": "Up to 2× deposit (intentional refusal)", "statute": "Rev. Code Wash. § 59.18.280", "note": "Raised from 21 to 30 days in 2023 (SHB 1074). No move-in checklist = no deductions.", "verify": false},
  {"code": "WV", "name": "West Virginia", "days": 60, "business": false, "itemized": true, "interest": false, "penalty": "1.5× amount wrongfully withheld (willful)", "statute": "W. Va. Code §§ 37-6A-2, 37-6A-5", "note": "60 days, or 45 days after a new tenant moves in, whichever is shorter.", "verify": false},
  {"code": "WI", "name": "Wisconsin", "days": 21, "business": false, "itemized": true, "interest": false, "penalty": "2× amount withheld + fees", "statute": "Wis. Stat. § 704.28; Wis. Admin. Code ATCP 134.06", "note": "", "verify": false},
  {"code": "WY", "name": "Wyoming", "days": 60, "business": false, "itemized": true, "interest": false, "penalty": "Actual damages", "statute": "Wyo. Stat. § 1-21-1208", "note": "30 days (or 15 days after receiving address, if later); extended 30 more days when deducting for damage.", "verify": true},
];

export const lawFor = (code) => STATE_LAWS.find((s) => s.code === code) || null;

/** Guess the state from an address ending like "Austin, TX 78704". */
export function stateFromAddress(addr = '') {
  const m = String(addr).match(/,\s*([A-Z]{2})\b(?:\s+\d{5})?\s*$/) || String(addr).match(/\b([A-Z]{2})\s+\d{5}\b/);
  return m && lawFor(m[1]) ? m[1] : '';
}

/** Deadline date (ISO) for a state's rule, counting business days where the statute does. */
export function stateDeadline(moveOutISO, law, fallbackDays = 30) {
  const days = law?.days ?? fallbackDays;
  const d = new Date(moveOutISO + 'T12:00:00');
  if (law?.business) {
    let n = 0;
    while (n < days) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) n++;
    }
  } else d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const LAW_DISCLAIMER =
  'State rules summarized from statutes as of December 2026. Not legal advice: local ordinances and your lease can change them. Check the statute before relying on it.';
