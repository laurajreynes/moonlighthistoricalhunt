'use client'
import React, { useState, useEffect, useRef } from 'react';
import { Navigation2, Check, Lightbulb, Flame, Sun, Snowflake, Thermometer, MapPin, Camera, Minus } from 'lucide-react';
import { track } from '@vercel/analytics';

// Two sounds play: one when a stop is found, one when the hunt is finished.
// (The folder is "Sounds" with a capital S. A lowercase path works on a Mac and fails on Vercel.)
const SOUND_FILES = {
  found: '/Sounds/success.mp3',
  complete: '/Sounds/complete.mp3'
};
let soundBank = null;
let soundsUnlocked = false;

const getSounds = () => {
  if (typeof window === 'undefined') return null;
  if (!soundBank) {
    soundBank = {};
    Object.entries(SOUND_FILES).forEach(([name, src]) => {
      const audio = new Audio(src);
      audio.preload = 'auto';
      soundBank[name] = audio;
    });
  }
  return soundBank;
};

// Phones only allow sound after a tap, so the first tap on the page gets both sounds ready (silently).
const unlockSounds = () => {
  if (soundsUnlocked) return;
  const bank = getSounds();
  if (!bank) return;
  soundsUnlocked = true;
  Object.values(bank).forEach((audio) => {
    if (!audio.paused) return; // already playing, so the phone already allows it
    audio.muted = true;
    const attempt = audio.play();
    if (attempt && attempt.then) {
      attempt
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
        })
        .catch(() => {
          audio.muted = false;
          soundsUnlocked = false;
        });
    }
  });
};

const playSound = (type) => {
  const bank = getSounds();
  if (!bank || !bank[type]) return;
  const audio = bank[type];
  audio.muted = false;
  try { audio.currentTime = 0; } catch (e) {}
  const attempt = audio.play();
  if (attempt && attempt.catch) attempt.catch(() => console.log('Sound prevented'));
};

// Simple counts for Laura: how many guests start, find each stop, skip one, and finish.
// Automated test browsers are left out, so the numbers are real guests.
const count = (name, props) => {
  try {
    if (typeof navigator !== 'undefined' && navigator.webdriver) return;
    track(name, props);
  } catch (e) {}
};

const saveProgress = (state) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('huntProgress', JSON.stringify({
      started: state.started,
      currentLocation: state.currentLocation,
      foundLocations: state.foundLocations,
      skippedLocations: state.skippedLocations,
      reached: state.reached
    }));
  } catch (e) {}
};

const loadProgress = () => {
  if (typeof window === 'undefined') return null;
  try {
    const saved = JSON.parse(localStorage.getItem('huntProgress') || 'null');
    if (!saved || typeof saved !== 'object') return null;
    const last = locations.length - 1;
    const isStop = (n) => Number.isInteger(n) && n >= 0 && n <= last;
    const found = Array.isArray(saved.foundLocations) ? [...new Set(saved.foundLocations.filter(isStop))] : [];
    const skipped = Array.isArray(saved.skippedLocations)
      ? [...new Set(saved.skippedLocations.filter(isStop))].filter((n) => !found.includes(n))
      : [];
    const current = isStop(saved.currentLocation) ? saved.currentLocation : 0;
    return {
      // A guest who was already partway through before the Start button existed has, in effect, started.
      started: saved.started === true || current > 0 || found.length > 0 || skipped.length > 0,
      currentLocation: current,
      foundLocations: found,
      skippedLocations: skipped,
      reached: isStop(saved.reached) ? saved.reached : null
    };
  } catch (e) {
    return null;
  }
};

const formatDistance = (feet) => {
  if (feet >= 5280) {
    const miles = (feet / 5280).toFixed(1);
    return `${miles} miles`;
  } else {
    return `${feet} ft`;
  }
};

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = R * c; // Distance in km
  return Math.round(d * 3280.84); // Convert to feet
};

const deg2rad = (deg) => {
  return deg * (Math.PI/180);
};

// Same distance bands as before. The middle one now reads "Warm" so it can't argue with "Getting colder!"
const getTemperature = (distance) => {
  if (distance <= 70) return { tone: 'here', message: "You're here!" };
  if (distance <= 250) return { tone: 'hot', message: "Very hot!" };
  if (distance <= 450) return { tone: 'warm', message: "Warm" };
  if (distance <= 500) return { tone: 'mild', message: "Lukewarm" };
  if (distance <= 600) return { tone: 'cold', message: "Cold" };
  return { tone: 'cold', message: "Very cold" };
};

const TONES = {
  here: { color: 'text-pasture', Icon: MapPin },
  hot: { color: 'text-[#eda25e]', Icon: Flame },
  warm: { color: 'text-gold', Icon: Sun },
  mild: { color: 'text-cream', Icon: Thermometer },
  cold: { color: 'text-[#a9cbd4]', Icon: Snowflake },
};

// How close (in feet) counts as "found." A stop can set its own bigger circle with `radius`.
const FOUND_RADIUS = 150;

// The clues are set in lines, the way they were written.
const locations = [
  {
    hint: `Start where the railroad changed it all.
By the old depot, standing tall.
Chugging trains gave birth to a place so fine,
A mountain gem formed by the railroad line.
Near the caboose, a marker stands to see,
One mile in each direction shaped our history.`,
    location: { lat: 35.61567, lng: -82.32018 },
    fact: "In 1912, a devastating fire destroyed much of downtown Black Mountain, including the train depot. When Southern Railway brought Asheville's firefighters by rail to help, it sparked a legacy of community resilience that shaped the town we see today.",
    historicalHint: "This spot marked where trains stop in town - a crucial railway junction that helped establish Black Mountain as a thriving mountain community."
  },
  {
    hint: `Step into yesteryear where mercantile thrived,
a place where old-timey goods keep history alive.
A wooden screen door squeaks out a welcome so clear,
inside, some tools or a hidden souvenir calls out for you, dear.`,
    location: { lat: 35.617435, lng: -82.3206021 }, // on the store itself (the old pin sat about 150 ft north of it)
    radius: 250, // a big circle, so it still counts from anywhere inside the store
    fact: "Opened in the 1920s, Town Hardware & General Store has been a mainstay of downtown Black Mountain for nearly a century. Locals and visitors alike love its creaky wooden floors, old-fashioned screen door, and shelves packed with everything from quirky toys and candy to genuine hardware supplies.",
    historicalHint: "This store has been the town's go-to shopping spot since the Roaring Twenties, when general stores were the heart of small-town commerce."
  },
  {
    hint: `From glamour shots to double shots,
this building's changed its tune.
First came Gragg with camera in hand,
then hairstyles rose in bloom.
Its river rock walls stand steadfast still,
now beans are brewing galore,
uncover a relic of old days before!`,
    location: { lat: 35.61641014886177, lng: -82.3211580707765 },
    fact: "Originally built by Gragg, a photographer, this building briefly functioned as a funeral home with a drive-by viewing window in what is now the alley. Later it became a beauty salon, and eventually the Dripolator!",
    historicalHint: "In the early days of photography, local photographers like Gragg were essential chroniclers of town life and special occasions."
  },
  {
    hint: `Next, visit a lake that's surrounded by trees,
a beautiful spot where you can feel the breeze.
Seek a lake named for a native warrior's tool,
Where Seven Sisters' peaks make views so cool.`,
    // The circle covers the lake: its center on the map, 750 ft around. That also takes in the pool and
    // clubhouse lot, where the pin used to sit (35.61973412179167, -82.3277531065954, with a 150 ft circle).
    location: { lat: 35.620794, lng: -82.32914 },
    radius: 750,
    fact: "Lake Tomahawk is entirely man-made, built in 1934 as a New Deal relief project. The lake's name references its rough 'tomahawk' shape, and it sits just below the Seven Sisters mountain range.",
    historicalHint: "This lake was built by New Deal relief workers in 1934, transforming what was once marshy lowland into a beloved gathering place."
  },
  {
    hint: `Up the road stands a grand stone gate,
guiding visitors into a world first shaped by faith.
Pass under the arches, history abounds,
a peaceful retreat where nature surrounds.`,
    location: { lat: 35.63845659679587, lng: -82.31204666200995 },
    fact: "The iconic stone arches at Montreat welcome over 30,000 annual visitors to this historic retreat. In the early 1900s, visitors paid a small toll at this gate, hence its original nickname, the 'Toll Gate.' Today, Montreat hosts dozens of religious conferences, youth gatherings, and educational programs throughout the year.",
    historicalHint: "The stone gate marked the boundary between the public world and this private mountain retreat, where early visitors paid a toll to enter."
  },
  {
    hint: `Pass through the gate, where the mountains rise,
soft ripples shimmer beneath sunny skies
where a quiet lake honors one woman's name
reflecting calm in the mountain air's domain`,
    // The circle covers the lake: its center on the map, 350 ft around, from the dam to the Left Bank.
    // The pin used to sit by the dam (35.6471560859223, -82.29908662083768, with a 150 ft circle).
    location: { lat: 35.6473582, lng: -82.2985495 },
    radius: 350,
    fact: "Lake Susan sits at the center of Montreat's peaceful retreat grounds. It is named for Susan Graham, who with her son Allen gave the money for the first stone and concrete dam in 1924. The name Susan ran through five generations of her family.",
    historicalHint: "This serene spot has been the heart of Montreat since its early days, when it was created as part of the original retreat center design."
  },
  {
    hint: `Pass back through the gate with open eyes,
To the arts center under mountain skies.
Seek the mural with paints and clay,
A vibrant story on display.
Take a selfie where history's bright,
And celebrate Black Mountain's light.`,
    selfie: true, // shows the hashtag line once this stop is found
    location: { lat: 35.61619222494764, lng: -82.32149409841998 },
    fact: "The 'Community' mural, painted in 2019 by Scott Allred and Jeremy Russell, beautifully captures Black Mountain's vibrant history. Depicting scenes of painting, pottery, and daily life, this artwork honors the town's rich cultural heritage.",
    historicalHint: "The Arts Center building itself was once the town hall, a hub of civic life before becoming a creative center."
  },
  {
    hint: `To complete your hunt with a tasty dine,
Visit a spot with history's sign.
Flat Creek's flood once swept the land,
But this 1907 home still stands.
Now at Louise's Kitchen, warm and sweet,
Savor a bite where past and present meet.`,
    location: { lat: 35.6146687732417, lng: -82.32029863850495 },
    fact: "On July 16, 1916, Flat Creek flooded much of Black Mountain after more than 22 inches of rain fell in just 24 hours. Mayor George Washington Stepp's two-story Queen Anne-style home, built in 1907, remarkably escaped destruction.",
    historicalHint: "This Queen Anne-style home belonged to Mayor Stepp, who led the town through the devastating flood of 1916. Today it is Louise's Kitchen, at 115 Black Mountain Avenue, a short walk from the depot where you started."
  }
];

// ---------- Tonight's moon, drawn at its real phase ----------
const SYNODIC_DAYS = 29.530588853;
const moonPhase = (date) => {
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const days = (date.getTime() - knownNewMoon) / 86400000;
  return (((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS) / SYNODIC_DAYS; // 0 new, 0.5 full
};

const litMoonPath = (cx, cy, r, phase) => {
  const waxing = phase < 0.5;
  const p = waxing ? phase : 1 - phase;
  const k = Math.cos(2 * Math.PI * p); // 1 new, 0 quarter, -1 full
  const rx = Math.abs(k) * r;
  const sweep = k > 0 ? 0 : 1;
  return {
    d: `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweep} ${cx} ${cy - r} Z`,
    mirror: !waxing,
  };
};

const MOON = { cx: 306, cy: 74, r: 27 };

// The same stars every time (a fixed seed), spread wide so a big screen has sky too.
const STARS = (() => {
  let seed = 20261230;
  const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const stars = [];
  while (stars.length < 150) {
    const x = Math.round(-1000 + rand() * 2400);
    const y = Math.round(8 + rand() * 124);
    const r = +(0.5 + rand() * 0.7).toFixed(2);
    const o = +(0.3 + rand() * 0.55).toFixed(2);
    if (Math.hypot(x - MOON.cx, y - MOON.cy) < 48) continue; // keep the moon's glow clear
    stars.push([x, y, r, o]);
  }
  return stars;
})();

// One stretch of each ridge. Every stretch starts and ends level, so they join without a seam.
// Each ridge repeats at its own width and offset, so on a wide screen the hills never line up.
const RIDGES = [
  { fill: '#243f3f', stretch: 1.5, shift: -150, d: 'M-2 160 L0 160 C 30 160, 70 142, 110 146 S 170 172, 206 152 S 270 124, 312 140 S 370 160, 400 160 L402 160 L402 252 L-2 252 Z' },
  { fill: '#213a30', stretch: 1.15, shift: 30, d: 'M-2 186 L0 186 C 30 186, 62 168, 96 176 S 152 198, 192 182 S 252 160, 286 172 S 366 186, 400 186 L402 186 L402 252 L-2 252 Z' },
  { fill: '#1d2f20', stretch: 1.9, shift: -260, d: 'M-2 212 L0 212 C 40 212, 92 198, 132 206 S 202 226, 242 212 S 322 192, 350 200 S 380 212, 400 212 L402 212 L402 252 L-2 252 Z' },
];
const TILES = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

const Sky = ({ compact = false }) => {
  const [phase, setPhase] = useState(null);
  useEffect(() => { setPhase(moonPhase(new Date())); }, []);
  const { cx, cy, r } = MOON;
  const lit = phase === null ? null : litMoonPath(cx, cy, r, phase);

  return (
    <div className={`absolute inset-x-0 top-0 overflow-hidden bg-gradient-to-b from-[#0b171c] to-[#17302e] ${compact ? 'h-[124px]' : 'h-[250px]'}`} aria-hidden="true">
      <svg className={`absolute left-1/2 top-0 -translate-x-1/2 overflow-visible ${compact ? 'h-[124px] w-[198px]' : 'h-[250px] w-[400px]'}`} viewBox="0 0 400 250">
        <defs>
          <radialGradient id="moonGlow">
            <stop offset="0" stopColor="#f6efd9" stopOpacity=".26" />
            <stop offset="1" stopColor="#f6efd9" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="moonFace" cx=".38" cy=".36" r=".8">
            <stop offset="0" stopColor="#f6efd9" />
            <stop offset=".7" stopColor="#ddd2b2" />
            <stop offset="1" stopColor="#bdb192" />
          </radialGradient>
        </defs>
        {STARS.map(([x, y, sr, o], i) => (
          <circle key={i} cx={x} cy={y} r={sr} fill="#efe9d8" opacity={o}
                  className={i % 4 === 0 ? 'animate-twinkle' : undefined}
                  style={i % 4 === 0 ? { animationDelay: `${(i % 5) * 0.5}s` } : undefined} />
        ))}
        <circle cx={cx} cy={cy} r="74" fill="url(#moonGlow)" />
        <circle cx={cx} cy={cy} r={r} fill="#efe9d8" opacity=".08" />
        {lit && (
          <path d={lit.d} fill="url(#moonFace)"
                transform={lit.mirror ? `translate(${2 * cx} 0) scale(-1 1)` : undefined} />
        )}
        {RIDGES.map((ridge, i) => (
          <g key={i} fill={ridge.fill}>
            {TILES.map((n) => (
              <path key={n} d={ridge.d}
                    transform={`translate(${n * 400 * ridge.stretch + ridge.shift} 0) scale(${ridge.stretch} 1)`} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
};

const HistoricalHunt = () => {
    const [loaded, setLoaded] = useState(false);     // saved progress has been read from this phone
    const [started, setStarted] = useState(false);   // the guest has tapped Start
    const [currentLocation, setCurrentLocation] = useState(0);
    const [foundLocations, setFoundLocations] = useState([]);
    const [skippedLocations, setSkippedLocations] = useState([]);
    const [reached, setReached] = useState(null);    // a stop that has been found but not yet continued past
    const [reading, setReading] = useState({ distance: null, last: null }); // null until the phone finds you
    const [showHint, setShowHint] = useState(false);
    const [confirmSkip, setConfirmSkip] = useState(false);
    const [gpsError, setGpsError] = useState(null);  // 'denied' or 'unsupported'
    const [tagCopied, setTagCopied] = useState(false);
    const [returns, setReturns] = useState(0);       // times the guest has come back to the page
    const stopRef = useRef(0);      // the stop the phone's readings are measured against
    const posRef = useRef(null);    // the phone's latest position
    const foundRef = useRef(null);  // the "Location Found!" card, so the page can jump to it
    const wakeRef = useRef(null);   // keeps the screen awake during the hunt
    const skipRef = useRef(null);   // the "Skip stop?" question, so it can be brought above the distance bar

    const lastStop = locations.length - 1;
    const currentClue = locations[currentLocation];
    const isFinished = foundLocations.length + skippedLocations.length >= locations.length;
    const inHunt = loaded && started && !isFinished;
    const { distance, last: lastDistance } = reading;
    const circle = currentClue.radius || FOUND_RADIUS;
    const inRange = distance !== null && distance <= circle;
    // Once a stop is found it stays found, even if the guest moves on before tapping Continue.
    const isLocationFound = reached === currentLocation || inRange;
    // Warm and cold count from the edge of the stop's circle, so a stop with a big circle (a lake)
    // still warms up on the way in. For a stop with the usual 150 ft circle nothing changes.
    const temperature = distance === null ? null : getTemperature(Math.max(0, distance - (circle - FOUND_RADIUS)));
    const tone = temperature ? TONES[temperature.tone] : null;
    const trend =
      distance === null || lastDistance === null || distance === lastDistance
        ? null
        : distance < lastDistance ? 'warmer' : 'colder';

    // Load saved progress on initial mount
    useEffect(() => {
      const saved = loadProgress();
      if (saved) {
        stopRef.current = saved.currentLocation;
        setStarted(saved.started);
        setCurrentLocation(saved.currentLocation);
        setFoundLocations(saved.foundLocations);
        setSkippedLocations(saved.skippedLocations);
        setReached(saved.reached);
      }
      setLoaded(true);
    }, []);

    // Save progress whenever it changes
    useEffect(() => {
      if (!loaded) return;
      saveProgress({ started, currentLocation, foundLocations, skippedLocations, reached });
    }, [loaded, started, currentLocation, foundLocations, skippedLocations, reached]);

    // GPS tracking. One listener runs while the hunt is open, starting after the guest taps Start.
    // (It used to be torn down and started again on every single reading.)
    useEffect(() => {
      if (!started || isFinished) return;
      if (!navigator.geolocation) {
        setGpsError('unsupported');
        return;
      }

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const here = { lat: position.coords.latitude, lng: position.coords.longitude };
          posRef.current = here;
          setGpsError(null); // a reading came in, so location is on

          const target = locations[stopRef.current].location;
          const newDistance = calculateDistance(here.lat, here.lng, target.lat, target.lng);
          setReading((prev) => {
            // First reading for this stop: show it, with no warmer or colder yet
            if (prev.distance === null) return { distance: newDistance, last: newDistance };
            // Only update the distance if there's been significant movement (5 feet)
            if (Math.abs(newDistance - prev.distance) > 5) return { distance: newDistance, last: prev.distance };
            return prev;
          });
        },
        (error) => {
          // Only a real "no" to location gets the message. A slow or lost signal just keeps trying.
          if (error && error.code === 1) setGpsError('denied');
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
      };
    }, [started, isFinished, returns]);

    // Coming back to the page (after Maps, a text, or a locked screen) starts a fresh listener,
    // because some phones let the old one go quiet while the page is in the background.
    useEffect(() => {
      const onShow = () => { if (document.visibilityState === 'visible') setReturns((n) => n + 1); };
      document.addEventListener('visibilitychange', onShow);
      return () => document.removeEventListener('visibilitychange', onShow);
    }, []);

    // The first tap anywhere gets the sounds ready (phones block sound until then)
    useEffect(() => {
      const ready = () => unlockSounds();
      ['click', 'touchend', 'keydown'].forEach((name) => window.addEventListener(name, ready));
      return () => ['click', 'touchend', 'keydown'].forEach((name) => window.removeEventListener(name, ready));
    }, []);

    // Reaching a stop: chime once and remember it. Reaching the last stop finishes the hunt.
    useEffect(() => {
      if (!started || isFinished || !inRange) return;
      if (currentLocation === lastStop) {
        setFoundLocations((found) => (found.includes(lastStop) ? found : [...found, lastStop]));
        playSound('complete');
        count('Stop found', { stop: lastStop + 1 });
        count('Hunt finished', { found: foundLocations.length + 1, skipped: skippedLocations.length });
      } else if (reached !== currentLocation) {
        setReached(currentLocation); // one chime per stop, even if GPS wobbles in and out
        playSound('found');
        count('Stop found', { stop: currentLocation + 1 });
      }
    }, [inRange, currentLocation, started]);

    // When a stop is found, bring its card into view if it is off the screen.
    useEffect(() => {
      if (reached === null || reached !== currentLocation || !foundRef.current) return;
      const top = foundRef.current.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.45) {
        const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        foundRef.current.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      }
    }, [reached, currentLocation]);

    // The "Skip stop?" question opens below the clue. Bring it up above the pinned distance bar.
    useEffect(() => {
      if (!confirmSkip || !skipRef.current) return;
      const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      skipRef.current.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
    }, [confirmSkip]);

    // The finish screen starts at the top of the page.
    useEffect(() => {
      if (isFinished) window.scrollTo(0, 0);
    }, [isFinished]);

    // Keep the screen awake while the hunt is under way, on phones that allow it.
    useEffect(() => {
      if (!started || isFinished) return;
      const stayAwake = async () => {
        try {
          if ('wakeLock' in navigator && document.visibilityState === 'visible') {
            wakeRef.current = await navigator.wakeLock.request('screen');
          }
        } catch (e) {}
      };
      const onReturn = () => { if (document.visibilityState === 'visible') stayAwake(); };
      stayAwake();
      document.addEventListener('visibilitychange', onReturn);
      return () => {
        document.removeEventListener('visibilitychange', onReturn);
        if (wakeRef.current) {
          wakeRef.current.release().catch(() => {});
          wakeRef.current = null;
        }
      };
    }, [started, isFinished]);

    const startHunt = () => {
      unlockSounds();
      setStarted(true);
      count('Hunt started');
    };

    const toggleHint = () => {
      setShowHint(!showHint);
    };

    // Point the hunt at a stop. The distance shows right away from the phone's last reading.
    const goToStop = (next) => {
      stopRef.current = next;
      setCurrentLocation(next);
      setReached(null);
      setShowHint(false);
      setConfirmSkip(false);
      setTagCopied(false); // so "Copied" from the mural's hashtag does not carry over to the finish screen
      const here = posRef.current;
      if (here) {
        const target = locations[next].location;
        const d = calculateDistance(here.lat, here.lng, target.lat, target.lng);
        setReading({ distance: d, last: d });
      } else {
        setReading({ distance: null, last: null });
      }
      window.scrollTo(0, 0);
    };

    const moveToNextLocation = () => {
      if (currentLocation < lastStop) {
        setFoundLocations(foundLocations.includes(currentLocation) ? foundLocations : [...foundLocations, currentLocation]);
        goToStop(currentLocation + 1);
      } else {
        setFoundLocations(foundLocations.includes(currentLocation) ? foundLocations : [...foundLocations, currentLocation]);
      }
    };

    // For a guest who can't get to a stop. A skipped stop can't be come back to.
    const skipStop = () => {
      const skipped = skippedLocations.includes(currentLocation) ? skippedLocations : [...skippedLocations, currentLocation];
      setSkippedLocations(skipped);
      count('Stop skipped', { stop: currentLocation + 1 });
      if (currentLocation < lastStop) {
        goToStop(currentLocation + 1);
      } else {
        setConfirmSkip(false);
        count('Hunt finished', { found: foundLocations.length, skipped: skipped.length });
      }
    };

    const startOver = () => {
      setFoundLocations([]);
      setSkippedLocations([]);
      goToStop(0);
    };

    const copyTag = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText('#MoonlightMountainEscape').then(() => setTagCopied(true)).catch(() => {});
      }
    };

    const compact = loaded && started; // the slim header, once the guest is past the Start screen
    const foundCount = foundLocations.length;

    return (
      <main className="min-h-screen bg-forest font-body text-cream">
        <header className="relative">
          <Sky compact={compact} />
          <div className={`absolute inset-x-0 top-0 bg-gradient-to-b from-transparent from-70% to-forest ${compact ? 'h-[124px]' : 'h-[250px]'}`} aria-hidden="true" />
          {compact ? (
            <div className="relative mx-auto max-w-md px-5 pb-1 pt-[58px]">
              <h1 className="font-display font-normal">
                <span className="block font-body text-[11px] font-bold uppercase tracking-[0.2em] text-gold">Moonlight's</span>{' '}
                <span className="block text-[24px] leading-[1.15] tracking-[-0.01em]">Black Mountain Historical Hunt</span>
              </h1>
            </div>
          ) : (
            <div className="relative mx-auto max-w-md px-5 pb-2 pt-[168px] [@media(max-height:600px)]:pt-[122px]">
              <h1 className="animate-rise font-display text-[39px] font-normal leading-[1.04] tracking-[-0.01em]">
                Moonlight's Black Mountain Historical Hunt
              </h1>

              <p className="mt-3 animate-rise text-[17px] leading-[1.5] text-creamdim" style={{ animationDelay: '.1s' }}>
                Embark on a journey through Black Mountain's history,
                discovering hidden stories and local landmarks.
              </p>

              <p className="mt-3 animate-rise text-[15px] leading-[1.5] text-creamdim" style={{ animationDelay: '.18s' }}>
                <span className="font-bold text-gold">8 stops.</span> Stops 1 to 3 are a walk around downtown, 4 to 6 are a short drive,
                and 7 and 8 bring you back downtown.
              </p>

              {loaded && (
                <div className="animate-rise">
                  <p className="mt-3 text-[15px] leading-[1.5] text-creamdim">
                    The hunt uses your phone's location to tell you when you're getting warm. When your phone asks, tap Allow.
                  </p>
                  <button
                    onClick={startHunt}
                    className="mt-5 w-full rounded-full bg-gold px-6 py-3.5 text-[17px] font-bold text-ink transition-all duration-200 hover:bg-[#e6c97f] active:scale-95"
                  >
                    Start the hunt
                  </button>
                </div>
              )}
            </div>
          )}
        </header>

        <div className={`mx-auto max-w-md px-5 ${inHunt ? 'pb-36' : 'pb-10'}`}>
          {compact && (
          <div className="flex items-center justify-between py-4" aria-label={isFinished ? 'The hunt is finished' : `Stop ${currentLocation + 1} of ${locations.length}`}>
            {locations.map((_, index) => {
              const found = foundLocations.includes(index) || (index === currentLocation && isLocationFound && !isFinished);
              const skipped = !found && skippedLocations.includes(index);
              const current = index === currentLocation && !isFinished;
              return (
                <div key={index} className="relative grid h-8 w-8 place-items-center">
                  {current && !found && (
                    <span className="absolute inset-0 animate-beacon rounded-full border border-gold" />
                  )}
                  <span
                    title={skipped ? `Stop ${index + 1}, skipped` : undefined}
                    className={
                      'relative grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold transition-colors duration-300 ' +
                      (found
                        ? 'bg-gold text-ink'
                        : skipped
                          ? 'border border-dashed border-[rgba(239,233,216,0.3)] text-creamdim'
                          : current
                            ? 'border border-gold text-cream'
                            : 'border border-[rgba(239,233,216,0.22)] text-creamdim')
                    }
                  >
                    {found ? <Check className="h-4 w-4" strokeWidth={3} /> : skipped ? <Minus className="h-4 w-4" /> : index + 1}
                  </span>
                </div>
              );
            })}
          </div>
          )}

          {compact && isFinished && (
            <section className="animate-rise rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-mosshi p-6 text-center">
              <h2 className="font-display text-[34px] leading-tight text-gold">
                {foundCount > 0 ? 'Congratulations!' : 'That is the end of the hunt'}
              </h2>
              {foundCount > 0 ? (
                <p className="mt-2 text-[17px] leading-[1.45] text-cream">
                  You've completed Moonlight's Black Mountain Historical Hunt!
                </p>
              ) : (
                <p className="mt-2 text-[17px] leading-[1.45] text-cream">
                  Every stop was skipped. Tap Start over to give it another go.
                </p>
              )}
              {skippedLocations.length > 0 && foundCount > 0 && (
                <p className="mt-2 text-[15.5px] text-creamdim">
                  You found {foundCount} of {locations.length} stops.
                </p>
              )}
              <p className="mt-5 border-t border-line pt-5 text-left text-[16.5px] leading-[1.55] text-cream">
                {locations[lastStop].fact}
              </p>
              <p className="mt-5 text-[16px] text-creamdim">
                Posting it? Use{' '}
                <button onClick={copyTag} className="font-bold text-gold underline underline-offset-4">
                  #MoonlightMountainEscape
                </button>
                {tagCopied && <span className="ml-2 text-[14px] text-pasture">Copied</span>}
              </p>
              <button
                onClick={startOver}
                className="mt-6 rounded-full border border-line px-5 py-2 text-[14px] font-bold text-cream transition-colors hover:border-gold active:scale-95"
              >
                Start over
              </button>
            </section>
          )}

          {inHunt && (
          <>
          {gpsError === 'denied' && (
            <section className="mb-4 rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-moss p-5">
              <p className="font-bold text-cream">Please enable location access to play the game</p>
              <p className="mt-1 text-[15px] text-creamdim">This game uses GPS to guide you to historical locations.</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-[1.45] text-cream">
                <li>Tap Try again. When your phone asks, tap Allow.</li>
                <li>
                  If an iPhone doesn't ask: open Settings, then Privacy &amp; Security, then Location Services.
                  Turn Location Services on, tap Safari Websites, and choose While Using the App.
                </li>
                <li>
                  If an Android phone doesn't ask: tap the icon to the left of the web address, then Permissions, and allow Location.
                  Also check that Location is turned on in the phone's Settings.
                </li>
              </ol>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 rounded-full bg-gold px-5 py-2.5 text-[15px] font-bold text-ink transition-all duration-200 hover:bg-[#e6c97f] active:scale-95"
              >
                Try again
              </button>
            </section>
          )}

          {gpsError === 'unsupported' && (
            <section className="mb-4 rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-moss p-5">
              <p className="font-bold text-cream">This browser can't share your location</p>
              <p className="mt-1 text-[15px] text-creamdim">Open the hunt in Safari or Chrome on your phone to play.</p>
            </section>
          )}

          {isLocationFound && (
            <section ref={foundRef} className="mb-4 scroll-mt-4 animate-rise rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-mosshi p-6">
              <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.2em] text-gold">
                <Check className="h-4 w-4" strokeWidth={3} />
                Location Found!
              </h3>
              <p className="mt-3 text-[16.5px] leading-[1.55] text-cream">
                {currentClue.fact}
              </p>
              {currentClue.selfie && (
                <p className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-[15.5px] leading-[1.45] text-creamdim">
                  <Camera className="mt-[3px] h-4 w-4 shrink-0 text-gold" />
                  <span>
                    Posting your selfie? Use{' '}
                    <button onClick={copyTag} className="font-bold text-gold underline underline-offset-4">
                      #MoonlightMountainEscape
                    </button>
                    {tagCopied && <span className="ml-2 text-[14px] text-pasture">Copied</span>}
                  </span>
                </p>
              )}
              {currentLocation < lastStop && (
                <button
                  onClick={moveToNextLocation}
                  className="mt-5 w-full rounded-full bg-gold px-6 py-3 text-[16px] font-bold text-ink transition-all duration-200 hover:bg-[#e6c97f] active:scale-95"
                >
                  Continue to Next Location
                </button>
              )}
            </section>
          )}

          <section className="rounded-[18px] bg-paper px-5 py-6 text-ink shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#9a7a2c]">
              Stop {currentLocation + 1} of {locations.length}
            </p>
            {/* One line of the rhyme per row. A line too long for the screen wraps with an indent. */}
            <div className="mt-3 font-display text-[19.5px] leading-[1.42]">
              {currentClue.hint.split('\n').map((line, i) => (
                <p key={i} className="pl-5 -indent-5">{line}</p>
              ))}
            </div>

            {showHint && (
              <p className="mt-5 animate-rise border-l-2 border-golddeep pl-4 text-[15.5px] leading-[1.5] text-[#33443a]">
                {currentClue.historicalHint}
              </p>
            )}

            <button
              onClick={toggleHint}
              aria-expanded={showHint}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-[rgba(31,48,35,0.2)] px-4 py-2 text-[14px] font-bold text-ink transition-colors hover:border-ink active:scale-95"
            >
              <Lightbulb className="h-4 w-4" />
              {showHint ? 'Hide hint' : 'Need a hint?'}
            </button>
          </section>

          {!isLocationFound && (
            confirmSkip ? (
              <section ref={skipRef} className="mt-4 scroll-mb-28 animate-rise rounded-[18px] border border-line bg-moss p-5">
                <p className="font-bold text-cream">Skip stop {currentLocation + 1}?</p>
                <p className="mt-1 text-[15px] text-creamdim">You won't be able to come back to it.</p>
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={skipStop}
                    className="flex-1 rounded-full border border-line px-4 py-2.5 text-[15px] font-bold text-cream transition-colors hover:border-gold active:scale-95"
                  >
                    Skip this stop
                  </button>
                  <button
                    onClick={() => setConfirmSkip(false)}
                    className="flex-1 rounded-full bg-gold px-4 py-2.5 text-[15px] font-bold text-ink transition-all duration-200 hover:bg-[#e6c97f] active:scale-95"
                  >
                    Keep looking
                  </button>
                </div>
              </section>
            ) : (
              <p className="mt-5 text-center text-[14px] text-creamdim">
                Can't get to this stop?{' '}
                <button onClick={() => setConfirmSkip(true)} className="font-bold text-cream underline underline-offset-4">
                  Skip it
                </button>
              </p>
            )
          )}
          </>
          )}

          <footer className="mt-10 border-t border-line pt-6 text-center">
            <a
              href="https://moonlightmountainescape.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[14px] font-bold tracking-[0.04em] text-gold underline-offset-4 hover:underline"
            >
              MoonlightMountainEscape.com
            </a>
          </footer>
        </div>

        {/* The distance stays pinned to the bottom of the screen for the whole hunt. */}
        {inHunt && (
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-[linear-gradient(to_top,#1d2f20_calc(100%_-_14px),rgba(29,47,32,0))] px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-[14px]">
            <p className="sr-only" role="status" aria-live="polite">
              {isLocationFound ? `Location found. ${currentClue.fact}` : ''}
            </p>
            <section
              data-distance-bar
              className={
                'pointer-events-auto mx-auto flex min-h-[68px] max-w-md items-center justify-between gap-3 rounded-[18px] border px-5 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.4)] ' +
                (isLocationFound ? 'border-[rgba(218,187,109,0.6)] bg-mosshi' : 'border-line bg-moss')
              }
            >
              {isLocationFound ? (
                <>
                  <div className="flex items-center gap-3 text-gold">
                    <Check className="h-5 w-5" strokeWidth={3} />
                    <span className="font-display text-[22px] font-medium leading-none">You found it!</span>
                  </div>
                  {inRange && (
                    <div className="flex items-center gap-2 text-[15px] font-bold text-pasture">
                      <MapPin className="h-[18px] w-[18px]" />
                      <span>You're here!</span>
                    </div>
                  )}
                </>
              ) : distance === null ? (
                <div className="flex items-center gap-3 text-creamdim">
                  <Navigation2 className="h-5 w-5 animate-pulse" />
                  <span className="text-[16px]">{gpsError ? 'Waiting for your location' : 'Finding you…'}</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <Navigation2 className="h-5 w-5 shrink-0 text-creamdim" />
                    <div>
                      <p className="font-display text-[22px] font-medium leading-none">{formatDistance(distance)} away</p>
                      {trend && (
                        <p key={distance} className={`mt-1.5 animate-rise text-[13px] font-bold leading-none ${trend === 'warmer' ? 'text-gold' : 'text-[#a9cbd4]'}`}>
                          {trend === 'warmer' ? 'Getting warmer!' : 'Getting colder!'}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className={`flex items-center gap-2 text-[15px] font-bold ${tone.color}`}>
                    <tone.Icon className="h-[18px] w-[18px]" />
                    <span>{temperature.message}</span>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </main>
    );
  };

  export default HistoricalHunt;
