// Opening hours used in page copy and structured data. The header, footer,
// about and contact pages read the admin's Website Settings instead; keep
// both in step when the hours change (winter hours set 13 Dec 2026).
export const HOURS = {
  weekdays: '10AM–5PM',
  saturday: '10AM–4PM',
  sunday: 'Closed',
  // 24-hour times for schema.org openingHoursSpecification
  weekdayOpen: '10:00',
  weekdayClose: '17:00',
  saturdayOpen: '10:00',
  saturdayClose: '16:00',
}

export const HOURS_SENTENCE = 'Monday to Friday 10AM to 5PM and Saturday 10AM to 4PM. We are closed on Sunday.'
