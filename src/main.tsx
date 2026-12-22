import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const App = lazy(() => import('./App.tsx'));
const CinemaActivityView = lazy(() =>
  import('./components/CinemaActivityView.tsx').then((m) => ({ default: m.CinemaActivityView }))
);

function shouldBootCinemaActivityOnly(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return Boolean(
    params.get('frame_id') ||
      params.get('cinema') ||
      window.location.hostname.endsWith('.discordsays.com')
  );
}

const isCinemaMode = shouldBootCinemaActivityOnly();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0b0608] text-slate-200 text-xs font-semibold">
          ايجيس Cinema...
        </div>
      }
    >
      {isCinemaMode ? <CinemaActivityView /> : <App />}
    </Suspense>
  </ErrorBoundary>
);
