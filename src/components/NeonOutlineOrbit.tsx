import React from 'react';

export const NeonOutlineOrbit: React.FC<{ soft?: boolean }> = React.memo(({ soft = false }) => (
  <>
    <span className={`neon-orbit-ring ${soft ? 'neon-orbit-soft' : ''}`} aria-hidden="true">
      <span className="neon-orbit-spinner" />
    </span>
    <span className="neon-orbit-halo" aria-hidden="true">
      <span className="neon-orbit-spinner" />
    </span>
  </>
));
