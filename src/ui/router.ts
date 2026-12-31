// Which screen is open is kept in the address, so the back button works.
import { readable } from 'svelte/store';

export type Screen = 'passport' | 'scan' | 'boarding' | 'summary' | 'card';
export interface Route { petId: string; screen: Screen }

function read(): Route {
  const [, petId = '', screen = ''] = /^#\/pet\/([^/]+)\/?(\w*)/.exec(location.hash) ?? [];
  const screens: Screen[] = ['scan', 'boarding', 'summary', 'card'];
  return { petId: decodeURIComponent(petId), screen: screens.find((s) => s === screen) ?? 'passport' };
}

export const route = readable(read(), (set) => {
  const update = () => {
    set(read());
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', update);
  set(read());
  return () => window.removeEventListener('hashchange', update);
});

export const linkTo = (petId: string, screen: Screen = 'passport') =>
  `#/pet/${encodeURIComponent(petId)}${screen === 'passport' ? '' : `/${screen}`}`;

export function go(petId: string, screen: Screen = 'passport') {
  location.hash = linkTo(petId, screen);
}
