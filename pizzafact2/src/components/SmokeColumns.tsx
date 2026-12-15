import React, { memo } from 'react';

// Exact 7 rising smoke plumes per side with durations 18s to 22s (half speed) and staggered negative delays
// so smoke is immediately visible across the entire height of the screen upon loading.
const SMOKE_PLUMES = [
  {
    id: 1,
    left: '-10px',
    size: '95px',
    duration: '18.4s',
    delay: '-2.6s',
    secondary: false,
    bg: 'radial-gradient(circle at 45% 45%, rgba(255, 252, 245, 0.5) 0%, rgba(247, 217, 154, 0.28) 45%, rgba(212, 163, 89, 0.1) 70%, transparent 85%)',
  },
  {
    id: 2,
    left: '12px',
    size: '110px',
    duration: '21.0s',
    delay: '-5.6s',
    secondary: false,
    bg: 'radial-gradient(circle at 50% 50%, rgba(247, 217, 154, 0.52) 0%, rgba(229, 184, 105, 0.28) 48%, rgba(142, 81, 36, 0.08) 75%, transparent 85%)',
  },
  {
    id: 3,
    left: '-5px',
    size: '105px',
    duration: '19.6s',
    delay: '-8.4s',
    secondary: true,
    bg: 'radial-gradient(circle at 40% 40%, rgba(255, 255, 255, 0.45) 0%, rgba(247, 217, 154, 0.26) 45%, rgba(212, 163, 89, 0.08) 70%, transparent 85%)',
  },
  {
    id: 4,
    left: '15px',
    size: '100px',
    duration: '22.0s',
    delay: '-11.4s',
    secondary: false,
    bg: 'radial-gradient(circle at 55% 45%, rgba(247, 217, 154, 0.48) 0%, rgba(229, 184, 105, 0.26) 50%, rgba(212, 163, 89, 0.08) 75%, transparent 85%)',
  },
  {
    id: 5,
    left: '0px',
    size: '115px',
    duration: '18.8s',
    delay: '-14.2s',
    secondary: true,
    bg: 'radial-gradient(circle at 45% 55%, rgba(255, 250, 240, 0.48) 0%, rgba(247, 217, 154, 0.24) 45%, rgba(212, 163, 89, 0.08) 70%, transparent 85%)',
  },
  {
    id: 6,
    left: '10px',
    size: '90px',
    duration: '20.4s',
    delay: '-17.0s',
    secondary: false,
    bg: 'radial-gradient(circle at 50% 50%, rgba(247, 217, 154, 0.5) 0%, rgba(229, 184, 105, 0.28) 48%, rgba(142, 81, 36, 0.08) 75%, transparent 85%)',
  },
  {
    id: 7,
    left: '-8px',
    size: '108px',
    duration: '21.6s',
    delay: '-19.8s',
    secondary: true,
    bg: 'radial-gradient(circle at 40% 45%, rgba(255, 245, 230, 0.44) 0%, rgba(247, 217, 154, 0.24) 45%, rgba(212, 163, 89, 0.08) 70%, transparent 85%)',
  },
];

// Rising golden sparkle particles (half speed)
const SPARKLE_PARTICLES = [
  { id: 'sp1', left: '20%', size: '4px', duration: '15.0s', delay: '-2.4s', secondary: false },
  { id: 'sp2', left: '60%', size: '5px', duration: '17.6s', delay: '-5.4s', secondary: true },
  { id: 'sp3', left: '35%', size: '3px', duration: '13.8s', delay: '-8.2s', secondary: false },
  { id: 'sp4', left: '75%', size: '6px', duration: '18.4s', delay: '-11.6s', secondary: true },
  { id: 'sp5', left: '15%', size: '4px', duration: '15.6s', delay: '-13.8s', secondary: false },
  { id: 'sp6', left: '50%', size: '5px', duration: '16.8s', delay: '-16.6s', secondary: true },
];

// Rising brown coffee beans with golden rim (half speed)
const COFFEE_BEANS = [
  { id: 'cb1', left: '30%', duration: '19.0s', delay: '-3.6s', secondary: false },
  { id: 'cb2', left: '55%', duration: '21.6s', delay: '-8.8s', secondary: true },
  { id: 'cb3', left: '20%', duration: '17.8s', delay: '-13.4s', secondary: false },
  { id: 'cb4', left: '65%', duration: '22.4s', delay: '-18.2s', secondary: true },
];

interface SmokeSideProps {
  side: 'left' | 'right';
}

const SmokeSide: React.FC<SmokeSideProps> = memo(({ side }) => {
  const isLeft = side === 'left';

  return (
    <div
      className={`smoke-column ${isLeft ? 'left-0' : 'right-0'}`}
      aria-hidden="true"
      style={{
        background: isLeft
          ? 'linear-gradient(to right, rgba(28, 14, 7, 0.55) 0%, rgba(20, 10, 5, 0.25) 60%, rgba(20, 10, 5, 0) 100%)'
          : 'linear-gradient(to left, rgba(28, 14, 7, 0.55) 0%, rgba(20, 10, 5, 0.25) 60%, rgba(20, 10, 5, 0) 100%)',
      }}
    >
      {/* Rising smoke plumes (blancas y doradas, borrosas) */}
      {SMOKE_PLUMES.map((plume) => (
        <div
          key={plume.id}
          className={`smoke-plume-puff${plume.secondary ? ' smoke-secondary' : ''}`}
          style={{
            left: plume.left,
            width: plume.size,
            height: plume.size,
            background: plume.bg,
            animationDuration: plume.duration,
            animationDelay: plume.delay,
          }}
        />
      ))}

      {/* Rising golden sparkles */}
      {SPARKLE_PARTICLES.map((particle) => (
        <div
          key={particle.id}
          className={`smoke-sparkle${particle.secondary ? ' smoke-secondary' : ''}`}
          style={{
            left: particle.left,
            width: particle.size,
            height: particle.size,
            animationDuration: particle.duration,
            animationDelay: particle.delay,
          }}
        />
      ))}

      {/* Rising coffee beans with golden rim */}
      {COFFEE_BEANS.map((bean) => (
        <div
          key={bean.id}
          className={`smoke-coffee-bean${bean.secondary ? ' smoke-secondary' : ''}`}
          style={{
            left: bean.left,
            animationDuration: bean.duration,
            animationDelay: bean.delay,
          }}
        />
      ))}
    </div>
  );
});

SmokeSide.displayName = 'SmokeSide';

export const SmokeColumns: React.FC = memo(() => {
  return (
    <>
      {/* Original HTML compatibility smoke elements */}
      <div className="smoke smoke-a" aria-hidden="true" />
      <div className="smoke smoke-b" aria-hidden="true" />
      <div className="smoke smoke-c" aria-hidden="true" />

      {/* Fixed 86px Lateral Smoke Columns (Left and Right) */}
      <SmokeSide side="left" />
      <SmokeSide side="right" />
    </>
  );
});

SmokeColumns.displayName = 'SmokeColumns';
