import React from 'react';

export function JamrLogo({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Flame Crown / Top Bun Fusion */}
      <path
        d="M24 5C24 5 33.5 11.5 36.5 19.5C37.2 21.4 35.8 23 33.8 23H14.2C12.2 23 10.8 21.4 11.5 19.5C13.6 13.8 18.8 9.2 24 5Z"
        fill="#FF4D1A"
      />
      {/* Inner cream ember core */}
      <path
        d="M24 11.5C24 11.5 28.2 15.2 28.8 19.5H19.2C19.8 15.2 24 11.5 24 11.5Z"
        fill="#F6ECE1"
      />
      {/* Molten Cheddar Layer */}
      <path
        d="M10 26H38L34.5 31L29 28L24 32.5L19 28L13.5 31L10 26Z"
        fill="#F5A623"
      />
      {/* Charred Smash Patty + Bottom Bun */}
      <rect x="9" y="33.5" width="30" height="4.2" rx="2.1" fill="#F6ECE1" />
      <path
        d="M12 39.5H36C35.2 42 32.8 43.5 29.5 43.5H18.5C15.2 43.5 12.8 42 12 39.5Z"
        fill="#FF4D1A"
      />
    </svg>
  );
}
