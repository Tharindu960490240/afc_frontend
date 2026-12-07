import React, { useRef, useState } from "react";
import { CloudUploadOutlined, InsertDriveFileOutlined, Close } from "@mui/icons-material";

// One file chooser for the whole portal: drag a file onto the box, or click it to browse.
//   file      the chosen File (or null). The parent owns it, so setting it to null clears the box.
//   onChange  (File | null) => void
//   accept    ".pdf,.png" style list; files with another ending are refused with a message
//   maxMb     largest size allowed (checked here, and again by the server)
//   hint      the line under the prompt, e.g. "PDF, JPG or PNG, up to 3 MB"
const sizeText = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const FileDrop = ({ id, label, file, onChange, accept, maxMb = 3, hint, error, disabled, prompt = "Drag a file here or click to choose one" }) => {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [local, setLocal] = useState("");
  const shown = error || local;
  const allowed = accept ? accept.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) : [];

  const take = (f) => {
    setLocal("");
    if (!f) return onChange(null);
    const ext = `.${String(f.name).split(".").pop().toLowerCase()}`;
    if (allowed.length && !allowed.some((a) => (a.startsWith(".") ? a === ext : f.type === a || (a.endsWith("/*") && f.type.startsWith(a.slice(0, -1)))))) {
      return setLocal(`That file type is not accepted. Allowed: ${allowed.filter((a) => a.startsWith(".")).join(", ").replace(/\./g, "").toUpperCase()}.`);
    }
    if (f.size > maxMb * 1024 * 1024) return setLocal(`That file is ${sizeText(f.size)}. The limit is ${maxMb} MB.`);
    onChange(f);
  };
  const drop = (e) => { e.preventDefault(); setOver(false); if (!disabled) take(e.dataTransfer.files && e.dataTransfer.files[0]); };
  const open = () => { if (!disabled && input.current) input.current.click(); };

  return (
    <div className="file-drop-wrap">
      {label && <label className="file-drop-label" htmlFor={id}>{label}</label>}
      <div
        className={`file-drop${over ? " is-over" : ""}${file ? " has-file" : ""}${shown ? " has-error" : ""}${disabled ? " is-disabled" : ""}`}
        role="button" tabIndex={disabled ? -1 : 0} aria-label={label || "Choose a file"}
        onClick={open} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <input ref={input} id={id} type="file" hidden accept={accept} disabled={disabled}
          onChange={(e) => { take(e.target.files && e.target.files[0]); e.target.value = ""; }} />
        {file ? (
          <div className="file-drop-chosen">
            <InsertDriveFileOutlined />
            <span className="file-drop-name"><strong>{file.name}</strong><small>{sizeText(file.size)}</small></span>
            <button type="button" className="file-drop-clear" aria-label="Remove this file" disabled={disabled} onClick={(e) => { e.stopPropagation(); setLocal(""); onChange(null); }}><Close fontSize="small" /></button>
          </div>
        ) : (
          <div className="file-drop-empty">
            <CloudUploadOutlined />
            <span><strong>{over ? "Drop the file to add it" : prompt}</strong>{hint && <small>{hint}</small>}</span>
          </div>
        )}
      </div>
      {shown && <small className="file-drop-error" role="alert">{shown}</small>}
    </div>
  );
};

export default FileDrop;
