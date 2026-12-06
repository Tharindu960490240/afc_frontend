import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import LoadingSpinner from "./LoadingSpinner";
import { microsoftCallback } from "../../services/authService";
import { getHomeRoute } from "../../const/roles";
import { Notice } from "../ui";

// Microsoft sends staff back here with ?code=...&state=...; the server checks them and signs the person in.
const MicrosoftCallback = ({ onSignIn }) => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // the code can only be used once
    ran.current = true;
    (async () => {
      const code = params.get("code");
      const state = params.get("state");
      if (!code || !state) return setError(params.get("error_description") || "Microsoft did not send a sign-in code. Please try again.");
      const res = await microsoftCallback(code, state);
      if (!res.success) return setError(res.message || "Microsoft sign-in did not work. Please try again.");
      localStorage.setItem("Token", res.data.token);
      localStorage.setItem("sessionTimestamp", Date.now().toString());
      const role = await onSignIn();
      if (!role) {
        localStorage.removeItem("Token");
        localStorage.removeItem("sessionTimestamp");
        return setError("Could not load your account. Please sign in again.");
      }
      navigate(getHomeRoute(role), { replace: true });
    })();
  }, [params, navigate, onSignIn]);

  return (
    <div className="admin-page" style={{ maxWidth: 520, margin: "60px auto" }}>
      {error ? (
        <>
          <Notice severity="error">{error}</Notice>
          <p style={{ marginTop: 16 }}><Link to="/signin">Back to sign in</Link></p>
        </>
      ) : <LoadingSpinner />}
    </div>
  );
};

export default MicrosoftCallback;
