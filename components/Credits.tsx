import { WELL_IT_URL } from '@/lib/links';

const LOGO = 'box-content h-7 w-[110px] rounded-md bg-white object-contain px-1.5 py-1';

/** Who makes Kanso: one row, or two with their edges lined up where it is narrow. The logos are drawn for a white background, so they keep one in every theme. */
export function Credits() {
  return (
    <footer className="@container mt-auto w-full pt-6 text-xs text-muted">
      <div className="mx-auto grid max-w-xs grid-cols-[auto_auto] items-center justify-between gap-y-2 @lg:flex @lg:max-w-none @lg:justify-center @lg:gap-x-2">
        <span>Developed by</span>
        <img src="/brand/algomigo.png" alt="algoMigo" className={LOGO} />
        <span className="@lg:ml-4">A sister concern of</span>
        <a href={WELL_IT_URL} target="_blank" rel="noreferrer" title="Open wellit.info" className="rounded-md transition hover:opacity-80">
          <img src="/brand/wellit.png" alt="Well IT &amp; Consultancy Ltd." className={LOGO} />
        </a>
      </div>
    </footer>
  );
}
