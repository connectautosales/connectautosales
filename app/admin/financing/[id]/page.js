import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { notFound } from 'next/navigation'
import { decryptSSN } from '@/lib/encrypt'
import DetailView from '../../DetailView'

export default async function FinancingDetail({ params }) {
  const session = await getServerSession(authOptions)
  if (!session) redirect('/admin/login')

  const { id } = await params
  const rows = await prisma.$queryRaw`SELECT * FROM financingapplication WHERE id = ${parseInt(id)} LIMIT 1`

  const a = rows[0]
  if (!a) notFound()

  const ymd = (v) => { const [y, m, d] = String(v).split('T')[0].split('-'); return `${m}/${d}/${y}` }

  // Same order as the owner's dealer software, so he can copy straight across.
  // Fields his software doesn't have sit next to the closest match.
  const fields = [
    { label: 'First Name',          value: a.firstName },
    { label: 'Middle Name',         value: a.middleName },
    { label: 'Last Name',           value: a.lastName },
    { label: 'Street Address',      value: a.address },
    { label: 'City, State ZIP',     value: [a.city, a.state, a.zip].filter(Boolean).join(', ') },
    { label: 'Cell Phone',          value: a.phone },
    { label: 'Home Phone',          value: a.homePhone },
    { label: 'Email',               value: a.email },
    { label: 'Date of Birth',       value: a.dob ? ymd(a.dob) : null },
    { label: 'SSN',                 value: decryptSSN(a.ssn) },
    { label: 'ID Type',             value: a.idType },
    { label: "Driver's License / ID #", value: a.driversLicense },
    { label: 'ID Expiration',       value: a.idExpiration ? ymd(a.idExpiration) : null },
    { label: 'State of Issuance',   value: a.stateIssuance },
    { label: 'Time at Address',     value: a.timeAtAddressYr != null ? `${a.timeAtAddressYr} yr ${a.timeAtAddressMo || 0} mo` : a.timeAtAddress },
    { label: 'Housing Status',      value: a.housingStatus },
    { label: 'Monthly Rent',        value: a.monthlyRent ? `$${a.monthlyRent}` : null },
    { label: 'Landlord Name',       value: a.landlordName },
    { label: 'Landlord Phone',      value: a.landlordPhone },
    { label: 'Time at Prev Address', value: a.prevTimeAtAddressYr != null ? `${a.prevTimeAtAddressYr} yr ${a.prevTimeAtAddressMo || 0} mo` : null },
    { label: 'Prev Address',        value: [a.prevAddress, [a.prevCity, a.prevState, a.prevZip].filter(Boolean).join(', ')].filter(Boolean).join(', ') || null },
    { label: 'Prev Monthly Rent/Mortgage', value: a.prevMonthlyRent ? `$${a.prevMonthlyRent}` : null },
    { label: 'Employment Status',   value: a.employmentStatus },
    { label: 'Occupation',          value: a.occupation || a.jobTitle },
    { label: 'Employer',            value: a.employer },
    { label: 'Employer Street',     value: a.employerAddress },
    { label: 'Employer City, State ZIP', value: [a.employerCity, a.employerState, a.employerZip].filter(Boolean).join(', ') },
    { label: 'Supervisor',          value: a.supervisor },
    { label: 'Employer Phone',      value: a.employerPhone },
    { label: 'Time Employed',       value: a.timeEmployedYr != null ? `${a.timeEmployedYr} yr ${a.timeEmployedMo || 0} mo` : a.timeEmployed },
    { label: 'Income Amount',       value: a.monthlyIncome ? `$${a.monthlyIncome}` : null },
    { label: 'Income Frequency',    value: a.incomeFrequency },
    { label: 'Income Source',       value: a.incomeSource },
    { label: 'Additional Income',   value: a.addlIncome },
    { label: 'Additional Income Source', value: a.addlIncomeSource },
    { label: 'Additional Income Amount', value: a.addlIncomeAmount ? `$${a.addlIncomeAmount}` : null },
    { label: 'Additional Income Frequency', value: a.addlIncomeFreq },
    // Vehicle
    { label: 'Vehicle Interest',    value: [a.vehicleYear, a.vehicleMake, a.vehicleModel].filter(Boolean).join(' ') || null },
    { label: 'Vehicle Mileage',     value: a.vehicleMileage },
    { label: 'Stock #',             value: a.stockNumber },
    // Trade-In
    { label: 'Trade-In',            value: a.tradeIn },
    { label: 'Trade-In Paid Off',   value: a.tradeInPaidOff },
    { label: 'Trade-In Payoff',     value: a.tradeInPayoff ? `$${a.tradeInPayoff}` : null },
    { label: 'Trade-In Vehicle',    value: [a.tradeInYear, a.tradeInMake, a.tradeInModel].filter(Boolean).join(' ') || null },
    { label: 'Trade-In Mileage',    value: a.tradeInMileage },
    { label: 'Trade-In VIN',        value: a.tradeInVin },
    // Payment
    { label: 'Loan Amount',         value: a.loanAmount ? `$${a.loanAmount}` : null },
    { label: 'Down Payment',        value: a.downPayment ? `$${a.downPayment}` : null },
    { label: 'Monthly Payment',     value: a.desiredMonthly ? `$${a.desiredMonthly}` : null },
    { label: 'Additional Comments', value: a.additionalComments },
    { label: 'Referral Source',     value: a.referralSource },
    // References
    { label: 'Reference Name',      value: a.refName },
    { label: 'Reference Phone',     value: a.refPhone },
    { label: 'Reference Relation',  value: a.refRelation },
    { label: 'Reference Address',   value: a.refAddress },
    // Agreement
    { label: 'Signature',           value: a.signature },
    { label: 'Agreed to Terms',     value: a.agreeTerms ? 'Yes' : 'No' },
  ]

  return (
    <DetailView
      type="financing"
      item={{ ...a, id: Number(a.id) }}
      fields={fields}
      title={`Financing — ${a.firstName} ${a.lastName}`}
      backHref="/admin/financing"
      showPriority={true}
      statusOptions={[
        { value: 'new',       label: 'New' },
        { value: 'open',      label: 'Open' },
        { value: 'approved',  label: 'Approved' },
        { value: 'rejected',  label: 'Rejected' },
        { value: 'completed', label: 'Completed' },
      ]}
    />
  )
}
