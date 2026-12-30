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

// jsdom ne met rien en page : il ne défile pas, écrit une erreur à chaque appel, et ne suit
// la taille d'aucun élément.
window.scrollTo = () => undefined;
Element.prototype.scrollIntoView = () => undefined;
window.ResizeObserver = class {
  observe = () => undefined;
  unobserve = () => undefined;
  disconnect = () => undefined;
};

// jsdom connaît `<dialog>`, mais pas ses méthodes. Le focus et Échap d'une vraie fenêtre se
// vérifient dans un navigateur (`tests/visual/`).
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
