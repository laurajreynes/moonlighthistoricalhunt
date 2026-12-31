'use client'
import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';

// Counts visits for Laura with Vercel Web Analytics (no cookies).
// Web Analytics was switched on for this project in Vercel on Dec 31, 2026.
// Automated test browsers are left out, and so is the private setup page,
// so the numbers are real guests on the hunt.
export default function VisitCounter() {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(!navigator.webdriver); }, []);
  if (!on) return null;
  return <Analytics beforeSend={(event) => (event.url.includes('/property/') ? null : event)} />;
}
