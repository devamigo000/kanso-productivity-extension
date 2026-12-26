/** Who makes Kanso. The logo is drawn for a white background, so it keeps one in every theme. */
export function Credits() {
  return (
    <footer className="mt-auto flex w-full items-center justify-center gap-2 pt-6 text-xs text-muted">
      Developed by
      <img src="/brand/algomigo.png" alt="algoMigo" className="box-content h-7 w-[110px] rounded-md bg-white object-contain px-1.5 py-1" />
    </footer>
  );
}
