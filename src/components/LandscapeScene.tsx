// Animated Sri Lankan countryside: layered hills, paddy fields and night fireflies.
// The sky, sun/moon/stars, clouds and rain live in WeatherAtmosphere.

const FIREFLIES = Array.from({ length: 12 }, (_, i) => ({
  x: 80 + ((i * 127) % 1320),
  y: 560 + ((i * 53) % 130),
  delay: -((i * 0.83) % 6),
}));

export function LandscapeScene() {
  return (
    <div className="landscape-scene" aria-hidden="true">
      <svg className="scene-svg" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93b7b2" />
            <stop offset="100%" stopColor="#789c92" />
          </linearGradient>
          <linearGradient id="hill-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7fa98f" />
            <stop offset="100%" stopColor="#648e75" />
          </linearGradient>
        </defs>

        {/* Distant hills */}
        <g className="scene-layer scene-hills-far">
          <path
            d="M0 452 Q 170 342 350 398 T 720 356 T 1090 410 T 1440 360 L1440 560 L0 560 Z"
            fill="url(#hill-far)"
          />
        </g>
        <g className="scene-layer scene-hills-mid">
          <path
            d="M0 500 Q 230 410 440 462 T 880 438 T 1440 470 L1440 620 L0 620 Z"
            fill="url(#hill-mid)"
          />
        </g>

        {/* Paddy fields with perspective rows */}
        <g className="scene-layer scene-fields">
          <path d="M0 486 L1440 486 L1440 720 L0 720 Z" fill="#7aa98e" />
          <path d="M0 520 L1440 520 L1440 720 L0 720 Z" fill="#6a9a80" />
          <path d="M0 572 L1440 572 L1440 720 L0 720 Z" fill="#578a6e" />
          <g stroke="rgba(255,255,255,0.10)" strokeWidth="1.4">
            {Array.from({ length: 24 }, (_, i) => (
              <line key={i} x1={720 + (i - 11.5) * 9} y1={500} x2={i * 64} y2={720} />
            ))}
          </g>
          <g stroke="rgba(30,60,60,0.14)" strokeWidth="2" fill="none">
            {[536, 566, 604, 652, 700].map((y) => (
              <path key={y} d={`M0 ${y} Q 360 ${y - 8} 720 ${y} T 1440 ${y}`} />
            ))}
          </g>
        </g>

        {/* Fireflies at night */}
        <g className="scene-fireflies">
          {FIREFLIES.map((f, i) => (
            <circle key={i} className="firefly" cx={f.x} cy={f.y} r="2.6" style={{ animationDelay: `${f.delay}s` }} />
          ))}
        </g>
      </svg>
    </div>
  );
}
