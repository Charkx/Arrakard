// jsdom n'a pas `matchMedia`, que tout navigateur fournit : on le simule,
// comme un écran sans préférence (souris, mouvements autorisés).
if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  });
}

// jsdom n'a pas de canvas non plus, et écrit une erreur à chaque appel : on répond
// « pas de contexte de dessin », comme un navigateur qui n'en fournit pas.
HTMLCanvasElement.prototype.getContext = () => null;
