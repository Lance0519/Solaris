/**
 * SOLARIS — Celestial Data & Visual Scaling Model
 *
 * Scientific figures are sourced from NASA Planetary Fact Sheets and IAU conventions.
 * Each measurement explicitly denotes whether it is a defined/exact figure, a cataloged
 * count (subject to ongoing discovery), or an approximate/mean astronomical measurement.
 */

export const VISUAL_SCALING_NOTES = {
  title: 'Observatory Visual Compression Model',
  summary:
    'True solar system distances span over 4.5 billion km while terrestrial planets measure only thousands of kilometers wide. At 1:1 scale, planets would be sub-pixel specks separated by vast empty space.',
  rules: [
    {
      label: 'Heliocentric Ordering',
      detail: 'Exact orbital sequence from the Sun outward to Neptune is strictly preserved.',
    },
    {
      label: 'Relative Radii',
      detail:
        'Compressed non-linearly while preserving true size hierarchy: Sun > Jupiter > Saturn > Uranus > Neptune > Earth > Venus > Mars > Mercury > Moon.',
    },
    {
      label: 'Orbital Spacing & Periods',
      detail:
        'Orbital radii use compressed spacing with an expanded Mars–Jupiter gap, and revolution speeds follow a compressed Keplerian gradient so outer gas giants visibly progress during observation.',
    },
    {
      label: 'Axial Tilts & Inclinations',
      detail:
        'True planetary axial obliquities (including Venus retrograde and Uranus 97.77° roll) and orbital plane inclinations are represented accurately in 3D.',
    },
  ],
};

export const CELESTIAL_BODIES = [
  {
    id: 'sun',
    name: 'Sun',
    designation: 'SOL · G2V STAR',
    type: 'G-Type Main-Sequence Star',
    category: 'star',
    indicatorColor: '#f59e0b',
    orbitColor: '#f59e0b',
    metrics: {
      diameter: {
        value: '≈ 1,392,700 km',
        precision: 'Approx. equatorial',
      },
      distanceFromSun: {
        value: '0 km (0 AU)',
        precision: 'Exact reference origin',
      },
      orbitalPeriod: {
        value: '≈ 230 million yr',
        precision: 'Galactic orbit (approx.)',
      },
      rotationPeriod: {
        value: '≈ 25.05 d (equator)',
        precision: 'Differential (approx.)',
      },
      knownMoons: {
        value: 'N/A (8 planets)',
        precision: 'IAU defined system',
      },
      surfaceTemp: '≈ 5,500 °C (photosphere)',
      gravity: '≈ 274.0 m/s²',
      axialTilt: '7.25° (to ecliptic)',
      atmosphere: 'Hydrogen (~73.5%) & Helium (~24.9%) plasma',
    },
    description:
      'The Sun accounts for roughly 99.86% of the entire mass of the Solar System. Sustained by nuclear fusion of hydrogen into helium in its 15-million-kelvin core, it radiates the electromagnetic energy that drives planetary climates and illuminates every body in orbit.',
    visual: {
      radius: 9.2,
      orbitRadius: 0,
      orbitSpeed: 0,
      rotationSpeed: 0.045,
      axialTiltDeg: 7.25,
      orbitalInclinationDeg: 0,
      eccentricity: 0,
      initialAngle: 0,
      retrograde: false,
      cameraDistanceMultiplier: 3.1,
    },
  },
  {
    id: 'mercury',
    name: 'Mercury',
    designation: 'SOL I · TERRESTRIAL',
    type: 'Terrestrial Planet',
    category: 'terrestrial',
    indicatorColor: '#a8a29e',
    orbitColor: '#94a3b8',
    metrics: {
      diameter: {
        value: '≈ 4,879 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 57.9M km (0.387 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '87.97 Earth days',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '58.65 Earth days',
        precision: '3:2 spin-orbit resonance',
      },
      knownMoons: {
        value: '0',
        precision: 'Exact confirmed',
      },
      surfaceTemp: '-180 °C to +430 °C',
      gravity: '≈ 3.70 m/s²',
      axialTilt: '0.03°',
      atmosphere: 'Ultra-thin exosphere (O₂, Na, H₂, He)',
    },
    description:
      'The smallest and innermost planet of the Solar System, Mercury is a dense, heavily cratered world dominated by an oversized metallic iron core. Lacking a substantial atmosphere to retain heat, its surface swings between extreme scorching days and frigid nights.',
    visual: {
      radius: 0.85,
      orbitRadius: 17.5,
      orbitSpeed: 0.34,
      rotationSpeed: 0.08,
      axialTiltDeg: 0.03,
      orbitalInclinationDeg: 7.0,
      eccentricity: 0.08,
      initialAngle: 0.8,
      retrograde: false,
      cameraDistanceMultiplier: 4.5,
    },
  },
  {
    id: 'venus',
    name: 'Venus',
    designation: 'SOL II · TERRESTRIAL',
    type: 'Terrestrial Planet',
    category: 'terrestrial',
    indicatorColor: '#e7c17a',
    orbitColor: '#d4a359',
    metrics: {
      diameter: {
        value: '≈ 12,104 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 108.2M km (0.723 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '224.70 Earth days',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '243.02 d (retrograde)',
        precision: 'Measured sidereal',
      },
      knownMoons: {
        value: '0',
        precision: 'Exact confirmed',
      },
      surfaceTemp: '≈ 464 °C (mean)',
      gravity: '≈ 8.87 m/s²',
      axialTilt: '177.36° (retrograde)',
      atmosphere: 'Dense CO₂ (~96.5%) with H₂SO₄ cloud decks',
    },
    description:
      'Similar to Earth in mass and diameter, Venus is shrouded in opaque sulfuric acid clouds over a crushing carbon-dioxide atmosphere 92 times Earth’s sea-level pressure. Its runaway greenhouse effect makes it the hottest planet in the Solar System, and it rotates backward relative to most planets.',
    visual: {
      radius: 1.45,
      orbitRadius: 24.5,
      orbitSpeed: 0.22,
      rotationSpeed: 0.035,
      axialTiltDeg: 177.36,
      orbitalInclinationDeg: 3.39,
      eccentricity: 0.01,
      initialAngle: 2.35,
      retrograde: true,
      atmosphere: {
        color: '#f3cf8b',
        opacity: 0.28,
        scale: 1.06,
      },
      cameraDistanceMultiplier: 4.1,
    },
  },
  {
    id: 'earth',
    name: 'Earth',
    designation: 'SOL III · TERRESTRIAL',
    type: 'Terrestrial Planet',
    category: 'terrestrial',
    indicatorColor: '#38bdf8',
    orbitColor: '#38bdf8',
    metrics: {
      diameter: {
        value: '≈ 12,742 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '149,597,871 km (1.000 AU)',
        precision: 'IAU defined AU mean',
      },
      orbitalPeriod: {
        value: '365.256 days',
        precision: 'Measured sidereal year',
      },
      rotationPeriod: {
        value: '23h 56m 4s',
        precision: 'Measured sidereal day',
      },
      knownMoons: {
        value: '1 (The Moon)',
        precision: 'Exact confirmed',
      },
      surfaceTemp: '≈ 15 °C (global mean)',
      gravity: '9.807 m/s² (standard)',
      axialTilt: '23.44°',
      atmosphere: 'Nitrogen (78.1%), Oxygen (20.9%), Argon (0.9%)',
    },
    description:
      'The largest of the four rocky inner planets and the only astronomical body confirmed to harbor life. Liquid surface oceans cover ~71% of its crust, buffered by a nitrogen-oxygen atmosphere, active plate tectonics, a protective magnetosphere, and a stabilizing large natural satellite.',
    visual: {
      radius: 1.58,
      orbitRadius: 33.5,
      orbitSpeed: 0.155,
      rotationSpeed: 0.42,
      axialTiltDeg: 23.44,
      orbitalInclinationDeg: 0.0,
      eccentricity: 0.016,
      initialAngle: 4.1,
      retrograde: false,
      hasClouds: true,
      atmosphere: {
        color: '#4ea8ff',
        opacity: 0.42,
        scale: 1.075,
      },
      cameraDistanceMultiplier: 5.2,
    },
  },
  {
    id: 'moon',
    name: 'Moon',
    designation: 'EARTH I · SATELLITE',
    type: 'Natural Satellite',
    category: 'satellite',
    parentId: 'earth',
    indicatorColor: '#cbd5e1',
    orbitColor: '#64748b',
    metrics: {
      diameter: {
        value: '≈ 3,474 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 1.000 AU (384,400 km from Earth)',
        precision: 'Mean orbital distance',
      },
      orbitalPeriod: {
        value: '27.32 Earth days',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '27.32 Earth days',
        precision: 'Tidally locked (1:1)',
      },
      knownMoons: {
        value: '0',
        precision: 'Exact confirmed',
      },
      surfaceTemp: '-173 °C to +127 °C',
      gravity: '≈ 1.62 m/s²',
      axialTilt: '6.68° (to lunar orbit)',
      atmosphere: 'Trace exosphere (near-vacuum)',
    },
    description:
      'Earth’s sole permanent natural satellite and the fifth-largest moon in the Solar System. Tidally locked so the same hemisphere always faces Earth, its ancient dark basaltic maria and bright impact highlands stabilize Earth’s axial tilt and drive ocean tides.',
    visual: {
      radius: 0.42,
      orbitRadius: 3.6,
      orbitSpeed: 1.35,
      rotationSpeed: 1.35,
      axialTiltDeg: 6.68,
      orbitalInclinationDeg: 5.15,
      eccentricity: 0.05,
      initialAngle: 1.1,
      retrograde: false,
      cameraDistanceMultiplier: 5.8,
    },
  },
  {
    id: 'mars',
    name: 'Mars',
    designation: 'SOL IV · TERRESTRIAL',
    type: 'Terrestrial Planet',
    category: 'terrestrial',
    indicatorColor: '#dc6b4a',
    orbitColor: '#c25e42',
    metrics: {
      diameter: {
        value: '≈ 6,779 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 227.9M km (1.524 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '686.98 Earth days',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '24h 37m 22s',
        precision: 'Measured sidereal sol',
      },
      knownMoons: {
        value: '2 (Phobos, Deimos)',
        precision: 'Exact confirmed',
      },
      surfaceTemp: '≈ -63 °C (mean)',
      gravity: '≈ 3.72 m/s²',
      axialTilt: '25.19°',
      atmosphere: 'Thin CO₂ (~95.3%), N₂ (~2.6%), Ar (~1.9%)',
    },
    description:
      'Known as the Red Planet for the iron-oxide dust blanketing its basaltic crust, Mars hosts Olympus Mons—the largest volcano in the Solar System—and the 4,000-km Valles Marineris canyon network. Polar water-ice caps and dry river deltas record a wetter ancient climate.',
    visual: {
      radius: 1.12,
      orbitRadius: 43.5,
      orbitSpeed: 0.105,
      rotationSpeed: 0.4,
      axialTiltDeg: 25.19,
      orbitalInclinationDeg: 1.85,
      eccentricity: 0.045,
      initialAngle: 5.5,
      retrograde: false,
      atmosphere: {
        color: '#e58765',
        opacity: 0.16,
        scale: 1.045,
      },
      cameraDistanceMultiplier: 4.3,
    },
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    designation: 'SOL V · GAS GIANT',
    type: 'Gas Giant',
    category: 'gas-giant',
    indicatorColor: '#d9a170',
    orbitColor: '#c99364',
    metrics: {
      diameter: {
        value: '≈ 139,820 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 778.5M km (5.204 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '11.86 Earth years',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '≈ 9h 55m 30s',
        precision: 'Fastest planetary spin',
      },
      knownMoons: {
        value: '95 confirmed',
        precision: 'IAU/JPL catalog count',
      },
      surfaceTemp: '≈ -110 °C (1-bar cloud deck)',
      gravity: '≈ 24.79 m/s² (equatorial)',
      axialTilt: '3.13°',
      atmosphere: 'Hydrogen (~89.8%) & Helium (~10.2%), ammonia clouds',
    },
    description:
      'More than twice as massive as all other Solar System planets combined, Jupiter is a rapidly spinning gas giant wrapped in counter-flowing zonal cloud bands and enduring anticyclones such as the Great Red Spot. Its intense magnetic field and Galilean moons form a miniature planetary system.',
    visual: {
      radius: 4.25,
      orbitRadius: 62,
      orbitSpeed: 0.052,
      rotationSpeed: 0.78,
      axialTiltDeg: 3.13,
      orbitalInclinationDeg: 1.3,
      eccentricity: 0.025,
      initialAngle: 1.25,
      retrograde: false,
      atmosphere: {
        color: '#e6be94',
        opacity: 0.15,
        scale: 1.038,
      },
      cameraDistanceMultiplier: 3.6,
    },
  },
  {
    id: 'saturn',
    name: 'Saturn',
    designation: 'SOL VI · GAS GIANT',
    type: 'Gas Giant',
    category: 'gas-giant',
    indicatorColor: '#e4cf9b',
    orbitColor: '#d8c28a',
    metrics: {
      diameter: {
        value: '≈ 116,460 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 1.434B km (9.583 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '29.45 Earth years',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '≈ 10h 33m 38s',
        precision: 'Measured mean',
      },
      knownMoons: {
        value: '146+ confirmed',
        precision: 'IAU/JPL catalog count',
      },
      surfaceTemp: '≈ -140 °C (1-bar cloud deck)',
      gravity: '≈ 10.44 m/s² (equatorial)',
      axialTilt: '26.73°',
      atmosphere: 'Hydrogen (~96.3%) & Helium (~3.25%)',
    },
    description:
      'Distinguished by the most extensive and luminous ring system in the Solar System—composed of billions of water-ice particles and rocky debris sculpted by shepherd moons—Saturn has a lower mean density than liquid water and hosts Titan, the only moon with a dense atmosphere.',
    visual: {
      radius: 3.55,
      orbitRadius: 84,
      orbitSpeed: 0.034,
      rotationSpeed: 0.68,
      axialTiltDeg: 26.73,
      orbitalInclinationDeg: 2.49,
      eccentricity: 0.03,
      initialAngle: 3.3,
      retrograde: false,
      rings: {
        innerRadius: 4.45,
        outerRadius: 8.85,
        style: 'saturn',
      },
      atmosphere: {
        color: '#eedaa8',
        opacity: 0.22,
        scale: 1.045,
      },
      cameraDistanceMultiplier: 6.8,
    },
  },
  {
    id: 'uranus',
    name: 'Uranus',
    designation: 'SOL VII · ICE GIANT',
    type: 'Ice Giant',
    category: 'ice-giant',
    indicatorColor: '#7dd3fc',
    orbitColor: '#67c6e3',
    metrics: {
      diameter: {
        value: '≈ 50,724 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 2.871B km (19.19 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '84.02 Earth years',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '17h 14m (retrograde)',
        precision: 'Measured interior spin',
      },
      knownMoons: {
        value: '28 confirmed',
        precision: 'IAU/JPL catalog count',
      },
      surfaceTemp: '≈ -195 °C (1-bar cloud deck)',
      gravity: '≈ 8.69 m/s²',
      axialTilt: '97.77° (sideways roll)',
      atmosphere: 'H₂ (~82.5%), He (~15.2%), Methane (~2.3%)',
    },
    description:
      'An ice giant rich in superheated water, ammonia, and methane ices above a rocky core. Methane in its upper haze absorbs red wavelengths, giving Uranus its serene cyan hue. Tilted 97.77° onto its side, it effectively rolls along its orbit accompanied by 13 narrow, dark rings.',
    visual: {
      radius: 2.35,
      orbitRadius: 106,
      orbitSpeed: 0.022,
      rotationSpeed: 0.52,
      axialTiltDeg: 97.77,
      orbitalInclinationDeg: 0.77,
      eccentricity: 0.022,
      initialAngle: 5.05,
      retrograde: true,
      rings: {
        innerRadius: 3.3,
        outerRadius: 4.35,
        style: 'uranus',
      },
      atmosphere: {
        color: '#8be4ff',
        opacity: 0.22,
        scale: 1.05,
      },
      cameraDistanceMultiplier: 3.9,
    },
  },
  {
    id: 'neptune',
    name: 'Neptune',
    designation: 'SOL VIII · ICE GIANT',
    type: 'Ice Giant',
    category: 'ice-giant',
    indicatorColor: '#3b82f6',
    orbitColor: '#4f7df3',
    metrics: {
      diameter: {
        value: '≈ 49,244 km',
        precision: 'Measured mean',
      },
      distanceFromSun: {
        value: '≈ 4.495B km (30.07 AU)',
        precision: 'Semi-major axis',
      },
      orbitalPeriod: {
        value: '164.79 Earth years',
        precision: 'Measured sidereal',
      },
      rotationPeriod: {
        value: '≈ 16h 6m 36s',
        precision: 'Measured interior spin',
      },
      knownMoons: {
        value: '16 confirmed',
        precision: 'IAU/JPL catalog count',
      },
      surfaceTemp: '≈ -200 °C (1-bar cloud deck)',
      gravity: '≈ 11.15 m/s²',
      axialTilt: '28.32°',
      atmosphere: 'H₂ (~80%), He (~19%), Methane (~1.5%)',
    },
    description:
      'The outermost known major planet, discovered in 1846 through mathematical prediction before optical sighting. Radiating more than twice the internal heat it receives from the distant Sun, Neptune powers supersonic winds exceeding 2,000 km/h and deep cobalt-blue methane storms.',
    visual: {
      radius: 2.28,
      orbitRadius: 126,
      orbitSpeed: 0.015,
      rotationSpeed: 0.55,
      axialTiltDeg: 28.32,
      orbitalInclinationDeg: 1.77,
      eccentricity: 0.008,
      initialAngle: 0.35,
      retrograde: false,
      atmosphere: {
        color: '#4f86ff',
        opacity: 0.26,
        scale: 1.052,
      },
      cameraDistanceMultiplier: 3.9,
    },
  },
];

export const CELESTIAL_MAP = new Map(CELESTIAL_BODIES.map((body) => [body.id, body]));
