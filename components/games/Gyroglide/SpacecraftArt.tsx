'use client';

interface SpacecraftArtProps {
  className?: string;
  rotorDeg?: number;
  showTrail?: boolean;
}

export function SpacecraftArt({
  className = 'w-44 h-44',
  rotorDeg = 0,
  showTrail = true,
}: SpacecraftArtProps) {
  return (
    <svg
      viewBox="0 0 220 200"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {showTrail && (
        <g opacity="0.9">
          <path
            d="M12 166C44 152 68 134 90 116L104 134C74 152 46 164 12 166Z"
            fill="#6AE4FF"
          />
          <path
            d="M28 176C54 166 78 152 98 136L106 146C80 162 56 172 28 176Z"
            fill="#FFFFFF"
          />
        </g>
      )}

      {/* Thruster flame */}
      <path
        d="M84 124C79 144 92 162 108 172C124 160 137 142 132 124Z"
        fill="#32C7F4"
      />
      <path
        d="M95 124C94 138 101 148 108 155C116 148 122 138 121 124Z"
        fill="#FFFFFF"
      />

      {/* Left Wing */}
      <path
        d="M86 84C60 94 42 110 34 126C36 134 48 133 58 128L88 112Z"
        fill="#FFFFFF"
        stroke="#101525"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M40 124C52 117 66 112 85 107L88 113L56 128C48 132 40 130 40 124Z" fill="#A9C8FF" />
      <path d="M55 110L38 124L50 128L66 116Z" fill="#348BFF" />

      {/* Right Wing */}
      <path
        d="M134 84C160 94 178 110 186 126C184 134 172 133 162 128L132 112Z"
        fill="#FFFFFF"
        stroke="#101525"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M180 124C168 117 154 112 135 107L132 113L164 128C172 132 180 130 180 124Z" fill="#A9C8FF" />
      <path d="M165 110L182 124L170 128L154 116Z" fill="#348BFF" />

      {/* Dorsal Nose Fin */}
      <path
        d="M89 72C94 34 110 24 110 24C110 24 126 34 131 72Z"
        fill="#FFFFFF"
        stroke="#101525"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M110 28C118 39 124 54 128 70L110 67Z" fill="#348BFF" />

      {/* Thruster Nozzle */}
      <path
        d="M90 116H130L135 129H85L90 116Z"
        fill="#31447C"
        stroke="#101525"
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* Central Hull & Rotor Bay */}
      <circle
        cx="110"
        cy="94"
        r="34"
        fill="#FFFFFF"
        stroke="#101525"
        strokeWidth="5.5"
      />
      <path
        d="M80 100A31 31 0 0 0 140 100"
        stroke="#A9C8FF"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle
        cx="110"
        cy="94"
        r="24"
        fill="#242A54"
        stroke="#101525"
        strokeWidth="4"
      />

      {/* 4-Blade Internal Orange Rotor */}
      <g transform={`translate(110 94) rotate(${rotorDeg})`}>
        {[0, 90, 180, 270].map((a, idx) => (
          <path
            key={a}
            d="M0 0L-7 -20A21 21 0 0 1 7 -20Z"
            transform={`rotate(${a})`}
            fill={idx % 2 === 0 ? '#FF9F1C' : '#FFD13F'}
            stroke="#101525"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        ))}
        <circle
          cx="0"
          cy="0"
          r="7.5"
          fill="#FFD43B"
          stroke="#101525"
          strokeWidth="3"
        />
      </g>
    </svg>
  );
}

export function RidgeHorizon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 54"
      preserveAspectRatio="none"
      className={`pointer-events-none w-full select-none ${className}`}
      aria-hidden="true"
    >
      <path
        d="M0 54V26L34 10L74 28L108 19L144 38L182 32L222 40L264 21L304 14L344 26L376 11L400 22V54H0Z"
        fill="#9270F2"
        stroke="#101525"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M0 54V36L42 22L88 38L136 44L254 44L306 24L356 34L400 28V54H0Z"
        fill="#7754D6"
        stroke="#101525"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
