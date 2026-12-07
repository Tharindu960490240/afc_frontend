import React, { useEffect, useState } from "react";
import Backdrop from "@mui/material/Backdrop";
import LoadingSpinner from "./LoadingSpinner";
import { subscribeBusy } from "../../utils/busy";

// Blocks every click straight away while a change is being saved, and shows the spinner if it takes more than a moment.
const GlobalBusy = () => {
  const [pending, setPending] = useState(0);
  const [reads, setReads] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => subscribeBusy((p, r) => { setPending(p); setReads(r); }), []);
  useEffect(() => {
    if (!reads) { setShowBar(false); return undefined; }
    const t = setTimeout(() => setShowBar(true), 250);
    return () => clearTimeout(t);
  }, [reads]);

  // A second click or submit on the same button or form within a moment is ignored, so nothing is ever sent twice,
  // even before the request has started (for example while a file is still being read).
  useEffect(() => {
    const GAP = 800;
    const seen = new WeakMap();
    const tooSoon = (el) => { const now = Date.now(); const last = seen.get(el) || 0; seen.set(el, now); return now - last < GAP; };
    const onClick = (e) => {
      const btn = e.target.closest && e.target.closest("button, [role='button'], a.MuiButton-root");
      if (!btn || btn.disabled || btn.closest("[role='tab'], .MuiPagination-root, .MuiPickersDay-root, .sidenav, .file-drop")) return;
      if (btn.getAttribute("role") === "tab" || btn.type === "checkbox") return;
      if (tooSoon(btn)) { e.preventDefault(); e.stopPropagation(); }
    };
    const onSubmit = (e) => { if (tooSoon(e.target)) { e.preventDefault(); e.stopPropagation(); } };
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("submit", onSubmit, true); };
  }, []);
  useEffect(() => {
    if (!pending) { setVisible(false); return undefined; }
    const t = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(t);
  }, [pending]);
  return (
    <>
      <Backdrop open={pending > 0} sx={{ zIndex: 2000, background: "transparent" }} aria-hidden="true" />
      <LoadingSpinner open={pending > 0 && visible} />
      {showBar && <div className="top-progress" role="progressbar" aria-label="Loading"><span /></div>}
    </>
  );
};

export default GlobalBusy;
