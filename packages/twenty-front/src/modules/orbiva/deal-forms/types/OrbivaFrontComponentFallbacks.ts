import { type ReactNode } from 'react';

// What the renderer shows in place of the component while it loads, when its metadata or token
// could not be loaded, or when it failed to start. Undefined keeps the renderer's own behaviour.
export type OrbivaFrontComponentFallbacks = {
  loadingFallback?: ReactNode;
  unavailableFallback?: ReactNode;
  errorFallback?: ReactNode;
};
