'use client'
import React, { useState, useEffect, useRef } from 'react';
import { Navigation2, Check, Lightbulb, Flame, Sun, Snowflake, Thermometer, MapPin, Camera } from 'lucide-react';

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

const saveProgress = (state) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('huntProgress', JSON.stringify({
      currentLocation: state.currentLocation,
      foundLocations: state.foundLocations
    }));
  }
};

const loadProgress = () => {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('huntProgress');
    return saved ? JSON.parse(saved) : null;
  }
  return null;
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
    location: { lat: 35.61973412179167, lng: -82.3277531065954 },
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
    location: { lat: 35.6471560859223, lng: -82.29908662083768 },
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

const Sky = () => {
  const [phase, setPhase] = useState(null);
  useEffect(() => { setPhase(moonPhase(new Date())); }, []);
  const { cx, cy, r } = MOON;
  const lit = phase === null ? null : litMoonPath(cx, cy, r, phase);

  return (
    <div className="absolute inset-x-0 top-0 h-[250px] overflow-hidden bg-gradient-to-b from-[#0b171c] to-[#17302e]" aria-hidden="true">
      <svg className="absolute left-1/2 top-0 h-[250px] w-[400px] -translate-x-1/2 overflow-visible" viewBox="0 0 400 250">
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
    const [distance, setDistance] = useState(null); // null until the phone finds you
    const [currentLocation, setCurrentLocation] = useState(0);
    const [foundLocations, setFoundLocations] = useState([]);
    const [lastDistance, setLastDistance] = useState(null);
    const [showHint, setShowHint] = useState(false);
    const [userPosition, setUserPosition] = useState(null);
    const [gpsError, setGpsError] = useState(null);
    const [tagCopied, setTagCopied] = useState(false);
    const chimedStop = useRef(null);

    // Load saved progress on initial mount
    useEffect(() => {
      const saved = loadProgress();
      if (saved) {
        setCurrentLocation(saved.currentLocation);
        setFoundLocations(saved.foundLocations);
      }
    }, []);

    // Save progress whenever state changes
    useEffect(() => {
      saveProgress({
        currentLocation,
        foundLocations
      });
    }, [currentLocation, foundLocations]);

    // GPS tracking
    useEffect(() => {
      if (!navigator.geolocation) {
        setGpsError('Geolocation is not supported by your browser');
        return;
      }

      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const newPosition = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setUserPosition(newPosition);
          setGpsError(null); // a reading came in, so location is on

          // Calculate new distance
          const target = locations[currentLocation].location;
          const newDistance = calculateDistance(
            newPosition.lat, newPosition.lng,
            target.lat, target.lng
          );

          if (distance === null) {
            // First reading for this stop: show it, with no warmer or colder yet
            setLastDistance(newDistance);
            setDistance(newDistance);
          } else if (Math.abs(newDistance - distance) > 5) {
            // Only update the distance if there's been significant movement (5 feet)
            setLastDistance(distance);
            setDistance(newDistance);
          }
        },
        (error) => {
          // Only a real "no" to location gets the message. A slow or lost signal just keeps trying.
          if (error && error.code === 1) {
            setGpsError('Please enable location access to play the game');
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
      };
    }, [currentLocation, distance]);

    const toggleHint = () => {
      setShowHint(!showHint);
    };

    const moveToNextLocation = () => {
      if (currentLocation < locations.length - 1) {
        setFoundLocations([...foundLocations, currentLocation]);
        setCurrentLocation(currentLocation + 1);
        setDistance(null);
        setLastDistance(null);
        setShowHint(false);
        setTagCopied(false); // so "Copied" from the mural's hashtag does not carry over to the finish screen
      } else {
        setFoundLocations([...foundLocations, currentLocation]);
      }
    };

    const startOver = () => {
      setFoundLocations([]);
      setCurrentLocation(0);
      setDistance(null);
      setLastDistance(null);
      setShowHint(false);
      setTagCopied(false);
      chimedStop.current = null;
    };

    const copyTag = () => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText('#MoonlightMountainEscape').then(() => setTagCopied(true)).catch(() => {});
      }
    };

    const currentClue = locations[currentLocation];
    const lastStop = locations.length - 1;
    const isFinished = foundLocations.length === locations.length;
    const isLocationFound = distance !== null && distance <= (currentClue.radius || FOUND_RADIUS);
    const temperature = distance === null ? null : getTemperature(distance);
    const tone = temperature ? TONES[temperature.tone] : null;
    const trend =
      distance === null || lastDistance === null || distance === lastDistance
        ? null
        : distance < lastDistance ? 'warmer' : 'colder';

    // The first tap anywhere gets the sounds ready (phones block sound until then)
    useEffect(() => {
      const ready = () => unlockSounds();
      ['click', 'touchend', 'keydown'].forEach((name) => window.addEventListener(name, ready));
      return () => ['click', 'touchend', 'keydown'].forEach((name) => window.removeEventListener(name, ready));
    }, []);

    // Chime once when a stop is found. Finding the last stop finishes the hunt and saves it as finished.
    useEffect(() => {
      if (!isLocationFound || isFinished) return;
      if (currentLocation === lastStop) {
        setFoundLocations((found) => (found.includes(lastStop) ? found : [...found, lastStop]));
        playSound('complete');
      } else if (chimedStop.current !== currentLocation) {
        chimedStop.current = currentLocation; // one chime per stop, even if GPS wobbles in and out
        playSound('found');
      }
    }, [isLocationFound, currentLocation]);

    return (
      <main className="min-h-screen bg-forest font-body text-cream">
        <header className="relative">
          <Sky />
          <div className="absolute inset-x-0 top-0 h-[250px] bg-gradient-to-b from-transparent from-70% to-forest" aria-hidden="true" />
          <div className="relative mx-auto max-w-md px-5 pb-2 pt-[168px]">
            <h1 className="animate-rise font-display text-[39px] font-normal leading-[1.04] tracking-[-0.01em]">
              Moonlight's Black Mountain Historical Hunt
            </h1>

            {gpsError ? (
              <div className="mt-4 border-l-2 border-gold pl-4">
                <p className="font-bold text-cream">{gpsError}</p>
                <p className="mt-1 text-[15px] text-creamdim">This game uses GPS to guide you to historical locations.</p>
              </div>
            ) : (
              <p className="mt-3 animate-rise text-[17px] leading-[1.5] text-creamdim" style={{ animationDelay: '.1s' }}>
                Embark on a journey through Black Mountain's history,
                discovering hidden stories and local landmarks.
              </p>
            )}

            {!isFinished && (
              <p className="mt-3 animate-rise text-[15px] leading-[1.5] text-creamdim" style={{ animationDelay: '.18s' }}>
                <span className="font-bold text-gold">8 stops.</span> Stops 1 to 3 are a walk around downtown, 4 to 6 are a short drive,
                and 7 and 8 bring you back downtown.
              </p>
            )}
          </div>
        </header>

        <div className="mx-auto max-w-md px-5 pb-10">
          <div className="flex items-center justify-between py-6" aria-label={`Stop ${currentLocation + 1} of ${locations.length}`}>
            {locations.map((_, index) => {
              const found = foundLocations.includes(index) || (index === currentLocation && isLocationFound);
              const current = index === currentLocation;
              return (
                <div key={index} className="relative grid h-8 w-8 place-items-center">
                  {current && !found && (
                    <span className="absolute inset-0 animate-beacon rounded-full border border-gold" />
                  )}
                  <span
                    className={
                      'relative grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold transition-colors duration-300 ' +
                      (found
                        ? 'bg-gold text-ink'
                        : current
                          ? 'border border-gold text-cream'
                          : 'border border-[rgba(239,233,216,0.22)] text-creamdim')
                    }
                  >
                    {found ? <Check className="h-4 w-4" strokeWidth={3} /> : index + 1}
                  </span>
                </div>
              );
            })}
          </div>

          {isFinished ? (
            <section className="animate-rise rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-mosshi p-6 text-center">
              <h2 className="font-display text-[34px] leading-tight text-gold">
                Congratulations!
              </h2>
              <p className="mt-2 text-[17px] leading-[1.45] text-cream">
                You've completed Moonlight's Black Mountain Historical Hunt!
              </p>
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
          ) : (
          <>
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

          <section className="mt-4 rounded-[18px] border border-line bg-moss px-5 py-4">
            {distance === null ? (
              <div className="flex items-center gap-3 text-creamdim">
                <Navigation2 className="h-5 w-5 animate-pulse" />
                <span className="text-[16px]">{gpsError ? 'Waiting for your location' : 'Finding you…'}</span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Navigation2 className="h-5 w-5 text-creamdim" />
                    <span className="font-display text-[22px] font-medium leading-none">{formatDistance(distance)} away</span>
                  </div>
                  <div className={`flex items-center gap-2 text-[15px] font-bold ${tone.color}`}>
                    <tone.Icon className="h-[18px] w-[18px]" />
                    <span>{temperature.message}</span>
                  </div>
                </div>
                {trend && (
                  <p key={distance} className={`mt-3 animate-rise border-t border-line pt-3 text-center text-[14px] font-bold ${trend === 'warmer' ? 'text-gold' : 'text-[#a9cbd4]'}`}>
                    {trend === 'warmer' ? 'Getting warmer!' : 'Getting colder!'}
                  </p>
                )}
              </>
            )}
          </section>

          {isLocationFound && (
            <section className="mt-4 animate-rise rounded-[18px] border border-[rgba(218,187,109,0.55)] bg-mosshi p-6">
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
              {currentLocation < locations.length - 1 && (
                <button
                  onClick={moveToNextLocation}
                  className="mt-5 w-full rounded-full bg-gold px-6 py-3 text-[16px] font-bold text-ink transition-all duration-200 hover:bg-[#e6c97f] active:scale-95"
                >
                  Continue to Next Location
                </button>
              )}
            </section>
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
      </main>
    );
  };

  export default HistoricalHunt;
