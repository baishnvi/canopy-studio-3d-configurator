import { useEffect } from 'react';
import { Studio } from './pages/Studio';
import { EmbedDemo } from './pages/EmbedDemo';
import { MockCheckout } from './pages/MockCheckout';

type Route = 'studio' | 'embed' | 'demo' | 'checkout';

function getRoute(): Route {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/embed') return 'embed';
  if (path === '/embed-demo') return 'demo';
  if (path === '/mock-checkout') return 'checkout';
  return 'studio';
}

const TITLES: Record<Route, string> = {
  studio: 'Canopy Studio — Custom Tent Configurator',
  embed: 'Design your canopy — Canopy Studio',
  demo: 'Iframe embed demo — Canopy Studio',
  checkout: 'Checkout — Canopy Studio',
};

export function App() {
  const route = getRoute();

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  switch (route) {
    case 'embed':
      return <Studio embedded />;
    case 'demo':
      return <EmbedDemo />;
    case 'checkout':
      return <MockCheckout />;
    case 'studio':
    default:
      return <Studio />;
  }
}
