import React from "react";
import { Notice } from "../ui";
import QrCode from "./QrCode";

// Small pieces shared by the sign-in steps and the My profile panel.

// Shows the setup key and the link for the authenticator app (no QR image: the key can be typed in, or the link opened on a phone).
export const SetupKey = ({ setup }) => (
  <div style={{ display: "grid", gap: 12, margin: "14px 0" }}>
    <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
      <li>Open an authenticator app on your phone (Microsoft Authenticator, Google Authenticator, Authy or similar).</li>
      <li>Add an account and scan the QR code below. (No camera? Choose "Enter a setup key" and type the key instead.)</li>
      <li>Enter the 6-digit code the app shows.</li>
    </ol>
    {setup.otpauth_uri && <div><QrCode text={setup.otpauth_uri} label="QR code for your authenticator app" /></div>}
    <div style={{ padding: "12px 14px", border: "1px solid var(--border-color)", borderRadius: 8, background: "var(--card-color)" }}>
      <div style={{ fontSize: 12, opacity: 0.75, marginBottom: 4 }}>Setup key{setup.account ? ` for ${setup.account}` : ""}</div>
      <code style={{ fontSize: 18, letterSpacing: 1, wordBreak: "break-all" }}>{setup.secret}</code>
    </div>
    {setup.otpauth_uri && (
      <a href={setup.otpauth_uri} style={{ fontSize: 14 }}>On your phone? Open this link to add it to your app</a>
    )}
  </div>
);

// Recovery codes are shown once. Each one works a single time if the phone is lost.
export const RecoveryCodes = ({ codes }) => (
  <div style={{ margin: "14px 0" }}>
    <Notice severity="warning">Save these recovery codes somewhere safe. They are shown only once. Each code can be used one time if you lose your phone.</Notice>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginTop: 14 }}>
      {codes.map((c) => (
        <code key={c} style={{ padding: "8px 10px", border: "1px solid var(--border-color)", borderRadius: 6, background: "var(--card-color)", textAlign: "center" }}>{c}</code>
      ))}
    </div>
  </div>
);
