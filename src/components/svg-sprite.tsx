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
        <symbol id="i-news" viewBox="0 0 24 24">
          <path d="M3.4 8.4C6 7.4 8.8 7.6 11.6 9.2v10.4c-2.8-1.6-5.6-1.8-8.2-.8z" fill="currentColor" />
          <path d="M20.6 8.4c-2.6-1-5.4-.8-8.2.8v10.4c2.8-1.6 5.6-1.8 8.2-.8z" fill="currentColor" opacity=".82" />
          <path d="M5.4 10.8c1.4-.2 2.8.2 4 .9M5.4 13.4c1.4-.2 2.8.2 4 .9M14.6 11.7c1.2-.7 2.6-1.1 4-.9M14.6 14.3c1.2-.7 2.6-1.1 4-.9" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" opacity=".85" />
          <path d="M12 3.2c.4 1.7 1.1 2.4 2.8 2.8-1.7.4-2.4 1.1-2.8 2.8-.4-1.7-1.1-2.4-2.8-2.8 1.7-.4 2.4-1.1 2.8-2.8z" fill="currentColor" />
        </symbol>
        <symbol id="i-tools" viewBox="0 0 24 24">
          <path d="M14.2 4.2a4.6 4.6 0 00-4.3 6.2L4.3 16a2.1 2.1 0 003 3l5.6-5.6a4.6 4.6 0 006.2-4.3l-2.7 2.7-2.3-.6-.6-2.3z" fill="currentColor" />
          <path d="M18.6 14.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" opacity=".75" />
        </symbol>
        <symbol id="i-practice" viewBox="0 0 24 24">
          <path d="M5 19.2l1-4 9.6-9.6 3 3L9 18.2z" fill="currentColor" />
          <path d="M16.4 4.8l1.2-1.2a1.5 1.5 0 012.1 0l.7.7a1.5 1.5 0 010 2.1l-1.2 1.2z" fill="currentColor" opacity=".75" />
          <path d="M5 19.2l3-1-2-2z" fill="#fff" opacity=".8" />
        </symbol>
        <symbol id="i-reads" viewBox="0 0 24 24">
          <path d="M12 6.6C9.8 5.2 6.8 4.8 4 5.4v12.8c2.8-.6 5.8-.2 8 1.2 2.2-1.4 5.2-1.8 8-1.2V5.4c-2.8-.6-5.8-.2-8 1.2z" fill="currentColor" />
          <path d="M12 6.6v12.8" stroke="#fff" strokeWidth="1.4" opacity=".85" />
          <path d="M6.4 8.8c1.4-.2 2.8 0 4 .6M6.4 11.6c1.4-.2 2.8 0 4 .6M13.6 9.4c1.2-.6 2.6-.8 4-.6M13.6 12.2c1.2-.6 2.6-.8 4-.6" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".8" />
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
