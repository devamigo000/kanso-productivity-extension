/** Who makes Kanso. The logos are drawn for a white background, so they keep one in every theme. */
export function Credits() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-6 text-xs text-muted">
      <span className="flex items-center gap-2">
        Developed by
        <img src="/brand/algomigo.png" alt="algoMigo" width="100" height="26" className="box-content rounded-md bg-white px-1.5 py-1" />
      </span>
      <span className="flex items-center gap-2">
        A sister concern of
        <img src="/brand/wellit.png" alt="Well IT &amp; Consultancy Ltd." width="118" height="30" className="box-content rounded-md bg-white px-1.5 py-0.5" />
      </span>
    </footer>
  );
}
