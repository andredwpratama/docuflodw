/** A passage running into its answer. Drawn wide, so it reaches past the right edge of any screen. */
export function SignInArt() {
  return (
    <svg
      width="4000"
      height="1700"
      viewBox="0 0 4000 1700"
      aria-hidden="true"
      className="absolute top-0 left-0 block max-[900px]:hidden"
    >
      <g transform="rotate(-9 260 500)">
        <path d="M-40 150H500V1900H-40z" fill="var(--color-sky)"></path>
      </g>
      <g transform="rotate(4 260 500)">
        <path d="M-20 130H510V1900H-20z" fill="var(--color-ice-strong)"></path>
      </g>
      <g transform="rotate(-3 260 460)">
        <path d="M-40 120H500V1900H-40z" fill="#FFFFFF"></path>
        <g fontFamily="var(--font-doc)" fill="var(--color-ink)">
          <text x="64" y="196" fontSize="32" fontWeight="700">
            Ending the agreement
          </text>
          <text x="64" y="248" fontSize="21">
            Each visit ends with a written report.
          </text>
          <text x="64" y="280" fontSize="21">
            The customer keeps logs for 12 months.
          </text>
        </g>
      </g>
      <path
        d="M-20 340L506 312C680 302 610 40 800 40H4000V262H800C680 262 720 448 514 460L-20 488z"
        fill="var(--color-hot)"
      ></path>
      <path
        d="M-20 488L514 460C720 448 680 262 800 262H4000V290H800C716 290 750 548 520 562L-20 590z"
        fill="var(--color-hot-soft)"
      ></path>
      <g transform="rotate(-3 260 460)" fontFamily="var(--font-doc)" fill="var(--color-ink)">
        <text x="64" y="380" fontSize="25" fontWeight="600">
          Either party may end the agreement
        </text>
        <text x="64" y="420" fontSize="25" fontWeight="600">
          by giving 90 days’ written notice.
        </text>
        <text x="64" y="512" fontSize="21">
          The customer may end it at once if
        </text>
        <text x="64" y="544" fontSize="21">
          two planned visits in a row are missed.
        </text>
        <text x="64" y="628" fontSize="21">
          Fees already invoiced for the current
        </text>
        <text x="64" y="660" fontSize="21">
          quarter are not refunded.
        </text>
        <text x="64" y="732" fontSize="34" fontWeight="700">
          Units covered
        </text>
        <text x="64" y="784" fontSize="21">
          Walk-in freezer, loading bay.
        </text>
      </g>
      <g transform="translate(440 78) rotate(-3) scale(1.7)">
        <path
          d="M12 34v44a11 11 0 0 0 22 0V22a15 15 0 0 0-30 0v58"
          fill="none"
          stroke="var(--color-cobalt-deep)"
          strokeWidth="7"
          strokeLinecap="round"
        ></path>
        <path
          d="M12 34v44a11 11 0 0 0 22 0V22a15 15 0 0 0-30 0v58"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        ></path>
      </g>
    </svg>
  )
}
