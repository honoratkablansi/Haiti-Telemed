// jsdom has no window.matchMedia, which the light / night mode reads at start (src/lib/theme.ts).
// A minimal stand-in: the system prefers night mode and never changes.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
