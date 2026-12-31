'use client'
import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';

// Counts visits for Laura with Vercel Web Analytics (no cookies).
// NOT switched on yet: Web Analytics has to be enabled for this project in Vercel first.
// Once it is, add <VisitCounter /> to app/layout.js, right after {children}.
// Automated test browsers are left out, and so is the private setup page,
// so the numbers are real guests on the hunt.
export default function VisitCounter() {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(!navigator.webdriver); }, []);
  if (!on) return null;
  return <Analytics beforeSend={(event) => (event.url.includes('/property/') ? null : event)} />;
}
