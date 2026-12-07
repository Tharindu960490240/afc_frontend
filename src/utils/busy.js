// ===============================
// One place that knows when a change (save, approve, delete, upload, sign in...) is waiting for the server.
// While any is in flight the whole screen is blocked and a spinner is shown, so a button can never be pressed twice.
// Reads (GET) do not block: screens show their own spinner for those.
// ===============================
let pending = 0;
let reads = 0;
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn(pending, reads));

export const subscribeBusy = (fn) => { listeners.add(fn); fn(pending, reads); return () => listeners.delete(fn); };

// Same as fetch, but counts non-GET requests as "busy" until they finish.
export const busyFetch = async (url, options = {}) => {
  const method = String(options.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") {
    // reads never block the screen; they only drive the thin progress bar at the top
    reads += 1; emit();
    try { return await fetch(url, options); } finally { reads = Math.max(0, reads - 1); emit(); }
  }
  pending += 1; emit();
  try {
    return await fetch(url, options);
  } finally {
    pending = Math.max(0, pending - 1); emit();
  }
};

// For a handler that does work before (or instead of) a request, e.g. reading a file: blocks the screen until it settles.
export const trackPromise = (promise) => {
  if (!promise || typeof promise.then !== "function") return promise;
  pending += 1; emit();
  const done = () => { pending = Math.max(0, pending - 1); emit(); };
  promise.then(done, done);
  return promise;
};
