/** Fallback palette in its own small window, for pages Chrome doesn't let extensions touch (chrome://, the Web Store). */
import ReactDOM from 'react-dom/client';
import { Palette } from '@/components/Palette';
import { initStore } from '@/lib/store';
import { useApplyTheme } from '@/lib/theme';
import '@/assets/tailwind.css';

const windowId = Number(new URLSearchParams(location.search).get('windowId')) || undefined;

function App() {
  useApplyTheme();
  return (
    <div className="flex min-h-screen items-start justify-center bg-bg p-2">
      <Palette onClose={() => window.close()} windowId={windowId} />
    </div>
  );
}

initStore();
window.addEventListener('blur', () => window.close());
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
