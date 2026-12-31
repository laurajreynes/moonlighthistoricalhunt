'use client'
import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Check, Navigation2 } from 'lucide-react';

// A helper for Laura (or whoever is at the cabin), not for guests.
// Stand at a hunt stop, tap Save, hold still for a few seconds. The page averages the phone's readings
// and keeps the exact spot (to a few feet) plus how sure the phone was. The Compass app can't do that:
// it only shows whole seconds, which is about 100 ft by 82 ft.

// The stops in hunt order, so the name is already filled in. It can be changed before saving.
const STOP_NAMES = [
  'Stop 1: Sunrise Pasture',
  'Stop 2: the barn',
  'Stop 3: where the trail goes into the woods',
  'Stop 4: the fallen oaks',
  'Stop 5: the tree with the bulge',
  'Stop 6: farther down the shaded path',
  'Stop 7: the creek',
  'Stop 8: back where the trail leaves the woods',
  'Stop 9: the fire pit',
  'Stop 10: the porch',
];
const STORE = 'propertyHuntSpots';
const HOLD_SECONDS = 8;
const toFeet = (meters) => Math.round(meters * 3.28084);
const nameFor = (count) => STOP_NAMES[count] || `Extra spot ${count - STOP_NAMES.length + 1}`;

const SpotSaver = () => {
  const [fix, setFix] = useState(null);      // the phone's latest reading
  const [denied, setDenied] = useState(false);
  const [spots, setSpots] = useState([]);    // what has been saved so far
  const [ready, setReady] = useState(false); // saved spots have been loaded from this phone
  const [name, setName] = useState(STOP_NAMES[0]);
  const [holding, setHolding] = useState(0); // seconds left while a spot is being saved
  const [copied, setCopied] = useState(false);
  const [sureClear, setSureClear] = useState(false);
  const readings = useRef(null);             // readings collected while holding still

  // Bring back anything saved earlier on this phone, so closing the page loses nothing.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '[]');
      if (Array.isArray(saved)) setSpots(saved);
    } catch (e) {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(STORE, JSON.stringify(spots)); } catch (e) {}
  }, [spots, ready]);

  // The name box always offers the next stop in the hunt.
  useEffect(() => { setName(nameFor(spots.length)); }, [spots.length]);

  // Watch the phone's location the whole time the page is open.
  useEffect(() => {
    if (!navigator.geolocation) { setDenied(true); return; }
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const reading = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          acc: position.coords.accuracy, // meters
        };
        setFix(reading);
        setDenied(false);
        if (readings.current) readings.current.push(reading);
      },
      (error) => { if (error && error.code === 1) setDenied(true); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  const startSave = () => {
    if (!fix || holding) return;
    readings.current = [fix];
    setCopied(false);
    setHolding(HOLD_SECONDS);
  };

  // Count down, then save the average of every reading that came in.
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => {
      if (holding > 1) { setHolding(holding - 1); return; }
      const collected = readings.current || [];
      readings.current = null;
      setHolding(0);
      if (!collected.length) return;
      const lat = collected.reduce((sum, r) => sum + r.lat, 0) / collected.length;
      const lng = collected.reduce((sum, r) => sum + r.lng, 0) / collected.length;
      const sorted = collected.map((r) => r.acc).sort((a, b) => a - b);
      const acc = sorted[Math.floor(sorted.length / 2)];
      setSpots((list) => [
        ...list,
        { name: name.trim() || nameFor(list.length), lat, lng, acc, count: collected.length, at: new Date().toISOString() },
      ]);
    }, 1000);
    return () => clearTimeout(timer);
  }, [holding]);

  const removeSpot = (index) => setSpots((list) => list.filter((_, i) => i !== index));

  const asText = () =>
    ['Moonlight hunt spots']
      .concat(spots.map((s, i) =>
        `${i + 1}. ${s.name}: ${s.lat.toFixed(6)}, ${s.lng.toFixed(6)} (good to about ${toFeet(s.acc)} ft, ${s.count} ${s.count === 1 ? 'reading' : 'readings'})`))
      .join('\n');

  const copyAll = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(asText()).then(() => setCopied(true)).catch(() => {});
    }
  };

  const shareAll = () => {
    if (navigator.share) navigator.share({ title: 'Moonlight hunt spots', text: asText() }).catch(() => {});
  };

  const clearAll = () => {
    if (!sureClear) { setSureClear(true); return; }
    setSpots([]);
    setSureClear(false);
    setCopied(false);
  };

  const canShare = typeof navigator !== 'undefined' && !!navigator.share;

  return (
    <main className="min-h-screen bg-forest font-body text-cream">
      <div className="mx-auto max-w-md px-5 pb-12 pt-10">
        <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold">Setup page. Not for guests.</p>
        <h1 className="mt-2 font-display text-[34px] font-normal leading-[1.08]">Save the hunt spots</h1>
        <ol className="mt-4 list-decimal space-y-1 pl-5 text-[16px] leading-[1.5] text-creamdim">
          <li>Walk to the stop and stand right on it.</li>
          <li>Wait until the "good to" number stops jumping.</li>
          <li>Tap Save this spot and hold still for {HOLD_SECONDS} seconds.</li>
          <li>Do the next stop. When you have them all, tap Copy all (or Send) and get the list to Laura.</li>
        </ol>

        <section className="mt-6 rounded-[18px] border border-line bg-moss px-5 py-4">
          {denied ? (
            <p className="text-[16px] font-bold text-cream">Please turn on location for this page.</p>
          ) : !fix ? (
            <div className="flex items-center gap-3 text-creamdim">
              <Navigation2 className="h-5 w-5 animate-pulse" />
              <span className="text-[16px]">Finding you…</span>
            </div>
          ) : (
            <>
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-creamdim">Your phone says</p>
              <p className="mt-1 font-display text-[22px] leading-tight">{fix.lat.toFixed(6)}, {fix.lng.toFixed(6)}</p>
              <p className={`mt-1 text-[15px] font-bold ${toFeet(fix.acc) <= 30 ? 'text-pasture' : toFeet(fix.acc) <= 60 ? 'text-gold' : 'text-[#eda25e]'}`}>
                Good to about {toFeet(fix.acc)} ft
              </p>
            </>
          )}
        </section>

        <section className="mt-4 rounded-[18px] bg-paper px-5 py-5 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
          <label htmlFor="spot-name" className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#9a7a2c]">This spot is</label>
          <input
            id="spot-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!!holding}
            className="mt-2 w-full rounded-[10px] border border-[rgba(31,48,35,0.25)] bg-white px-3 py-2 text-[17px] text-ink"
          />
          <button
            onClick={startSave}
            disabled={!fix || !!holding}
            className="mt-4 w-full rounded-full bg-ink px-6 py-3 text-[16px] font-bold text-cream transition-all duration-200 active:scale-95 disabled:opacity-50"
          >
            {holding ? `Hold still… ${holding}` : 'Save this spot'}
          </button>
        </section>

        <section className="mt-6">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.2em] text-gold">Saved so far: {spots.length}</h2>
          {spots.length === 0 ? (
            <p className="mt-2 text-[15px] text-creamdim">Nothing saved yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {spots.map((s, i) => (
                <li key={s.at + i} className="flex items-start gap-3 rounded-[14px] border border-line bg-moss px-4 py-3">
                  <MapPin className="mt-[3px] h-4 w-4 shrink-0 text-gold" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15.5px] font-bold leading-snug text-cream">{s.name}</p>
                    <p className="text-[14px] text-creamdim">{s.lat.toFixed(6)}, {s.lng.toFixed(6)}</p>
                    <p className="text-[13.5px] text-creamdim">Good to about {toFeet(s.acc)} ft, from {s.count} {s.count === 1 ? 'reading' : 'readings'}</p>
                  </div>
                  <button onClick={() => removeSpot(i)} className="text-[13.5px] font-bold text-creamdim underline underline-offset-4">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          {spots.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button onClick={copyAll} className="rounded-full bg-gold px-5 py-2 text-[15px] font-bold text-ink active:scale-95">
                Copy all
              </button>
              {canShare && (
                <button onClick={shareAll} className="rounded-full border border-gold px-5 py-2 text-[15px] font-bold text-gold active:scale-95">
                  Send
                </button>
              )}
              <button onClick={clearAll} className="rounded-full border border-line px-5 py-2 text-[15px] font-bold text-creamdim active:scale-95">
                {sureClear ? 'Tap again to erase all' : 'Start over'}
              </button>
              {copied && (
                <span className="flex items-center gap-1 text-[14px] text-pasture">
                  <Check className="h-4 w-4" strokeWidth={3} /> Copied
                </span>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default SpotSaver;
