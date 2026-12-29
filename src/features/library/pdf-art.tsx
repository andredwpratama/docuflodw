/** The two drawings above the PDF panel: a page of text, or a page that is only a picture. */
const art = 'block w-full shrink-0 max-md:mx-auto max-md:max-w-[332px]'

function Sheet() {
  return (
    <>
      <g transform="rotate(-5 150 110)">
        <path d="M70 14h132l34 34v170H70z" fill="var(--color-sky)" />
      </g>
      <path d="M82 10h132l34 34v176H82z" fill="#fff" />
      <path d="M214 10l34 34h-34z" fill="var(--color-ice-strong)" />
    </>
  )
}

export function TextArt() {
  return (
    <svg viewBox="0 0 332 220" aria-hidden="true" className={art}>
      <Sheet />
      <g fill="var(--color-ice-strong)">
        <rect x="104" y="46" width="88" height="10" rx="2" />
        <rect x="104" y="74" width="122" height="7" rx="1" />
        <rect x="104" y="90" width="108" height="7" rx="1" />
        <rect x="104" y="162" width="118" height="7" rx="1" />
        <rect x="104" y="178" width="96" height="7" rx="1" />
      </g>
      <path d="M40 108h252v40H40z" fill="var(--color-hot)" />
      <g fill="var(--color-ink)">
        <rect x="104" y="117" width="118" height="7" rx="1" />
        <rect x="104" y="132" width="84" height="7" rx="1" />
      </g>
    </svg>
  )
}

export function PictureArt() {
  return (
    <svg viewBox="0 0 332 220" aria-hidden="true" className={art}>
      <Sheet />
      <rect x="102" y="60" width="126" height="118" rx="3" fill="var(--color-ice-strong)" />
      <circle cx="194" cy="90" r="13" fill="var(--color-hot)" />
      <path d="M102 160l40-50 30 36 18-18 38 40v10H102z" fill="var(--color-cobalt)" />
      <path d="M102 178v-12l26-24 40 36z" fill="var(--color-ink)" />
    </svg>
  )
}
