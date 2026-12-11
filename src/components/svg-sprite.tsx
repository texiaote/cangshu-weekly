export function SvgSprite() {
  return (
    <>
      <svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <filter id="wc-edge" x="-8%" y="-12%" width="116%" height="124%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves={3} seed={7} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={34} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={1.2} />
          </filter>
          <filter id="wc-soft" x="-15%" y="-40%" width="130%" height="180%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03 0.08" numOctaves={2} seed={3} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={7} xChannelSelector="R" yChannelSelector="G" result="d" />
            <feGaussianBlur in="d" stdDeviation={0.6} />
          </filter>
        </defs>
      </svg>
      <svg xmlns="http://www.w3.org/2000/svg" style={{ display: "none" }} aria-hidden="true">
        <symbol id="i-models" viewBox="0 0 24 24">
          <path d="M12 3.2l1.9 5.1 5.1 1.9-5.1 1.9L12 17.2l-1.9-5.1L5 10.2l5.1-1.9z" fill="currentColor" />
          <path d="M18.6 15.4l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z" fill="currentColor" opacity=".75" />
        </symbol>
        <symbol id="i-dev" viewBox="0 0 24 24">
          <path d="M8.6 7.2L3.8 12l4.8 4.8M15.4 7.2l4.8 4.8-4.8 4.8M13.6 5.4l-3.2 13.2" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </symbol>
        <symbol id="i-research" viewBox="0 0 24 24">
          <circle cx="10.5" cy="10.5" r="5.6" fill="none" stroke="currentColor" strokeWidth="2.4" />
          <path d="M14.8 14.8l4.6 4.6" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        </symbol>
        <symbol id="i-industry" viewBox="0 0 24 24">
          <rect x="3.6" y="7.6" width="16.8" height="11.6" rx="2.6" fill="currentColor" />
          <path d="M9 7.6V6.2a1.6 1.6 0 011.6-1.6h2.8A1.6 1.6 0 0115 6.2v1.4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M3.6 12.4h16.8" stroke="#fff" strokeWidth="1.6" opacity=".85" />
          <rect x="10.6" y="11.2" width="2.8" height="2.6" rx=".8" fill="#fff" />
        </symbol>
        <symbol id="i-opinion" viewBox="0 0 24 24">
          <path d="M6 3.8h8.2L18.6 8v12.2H6z" fill="currentColor" />
          <path d="M14 3.8V8.2h4.6" fill="#fff" opacity=".55" />
          <path d="M8.8 12h6.6M8.8 15.2h4.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </symbol>
        <symbol id="i-seed" viewBox="0 0 24 24">
          <ellipse cx="12" cy="12" rx="6.2" ry="8.4" fill="currentColor" transform="rotate(28 12 12)" />
          <path d="M9.6 16.4c1.2-3 2.8-5.4 5-7.4" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".8" />
        </symbol>
      </svg>
    </>
  );
}

export function Icon({ id }: { id: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );
}
