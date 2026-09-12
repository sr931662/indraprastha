import { Link } from "react-router-dom";

/** Wordmark plus the drawn skyline mark, shared by the header and footer. */
export function Brand({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={`brand${className ? ` ${className}` : ""}`}
      aria-label="Indraprastha Engineers and Architects — home"
    >
      <svg className="brand__mark" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M6 40V19l7-4v25" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M17 40V12l8-5v33" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M29 40V17l8 5v18" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" />
        <path d="M3 40h42" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
        <path
          d="M10.5 23.5v4M10.5 31v4M21.5 16v4M21.5 24v4M21.5 32v4M32.5 25v4M32.5 32.5v3"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          opacity={0.55}
        />
      </svg>
      <span>
        <span className="brand__name">Indraprastha</span>
        <span className="brand__tag">Engineers &amp; Architects</span>
      </span>
    </Link>
  );
}
