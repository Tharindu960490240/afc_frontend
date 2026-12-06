import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Lock, Visibility, VisibilityOff, Email } from "@mui/icons-material";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import IconButton from "@mui/material/IconButton";

import "../styles/signIn.css";
import LoadingSpinner from "./LoadingSpinner";
import CustomSnackbar from "./CustomSnackbar";

import { getAuthConfig, loginUser, mfaSetupFinish, mfaSetupStart, microsoftStart, verifyMfa } from "../../services/authService";
import { RecoveryCodes, SetupKey } from "./TwoStepParts";
import { getHomeRoute } from "../../const/roles";

import { useTranslation } from "react-i18next";
import { Btn } from "../ui";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SignIn = ({ onSignIn }) => {
  const { t } = useTranslation();

  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [data, setData] = useState({
    email: "",
    password: "",
    check_email_Change: false,
    secureTextEntry: true,
    isValidUser: true,
    isValidPassword: true,
  });

  // Two-step sign-in: "password" -> "code" (enter the app code) or "setup" (first-time set-up) -> "recovery" (codes shown once)
  const [step, setStep] = useState("password");
  const [mfaToken, setMfaToken] = useState("");
  const [code, setCode] = useState("");
  const [setup, setSetup] = useState(null);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [microsoftOn, setMicrosoftOn] = useState(false);

  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  useEffect(() => {
    let alive = true;
    getAuthConfig().then((res) => { if (alive && res.success && res.data) setMicrosoftOn(!!res.data.microsoft); });
    return () => { alive = false; };
  }, []);

  const showMessage = (message, severity) =>
    setSnackbar({ open: true, message, severity });

  const handleEmailChange = (val) => {
    const isValidEmail = EMAIL_REGEX.test(val);
    setData({
      ...data,
      email: val,
      check_email_Change: isValidEmail,
      isValidUser: isValidEmail,
    });
  };

  const handlePasswordChange = (val) => {
    setData({
      ...data,
      password: val,
      isValidPassword: val.trim().length >= 8,
    });
  };

  const togglePasswordVisibility = () => {
    setData({ ...data, secureTextEntry: !data.secureTextEntry });
  };

  const handleSignIn = async (e) => {
    e.preventDefault(); // form submit (also works with the Enter key)

    const isEmailValid = EMAIL_REGEX.test(data.email);
    const isPasswordValid = data.password.trim().length >= 8;

    setData({
      ...data,
      isValidUser: isEmailValid,
      isValidPassword: isPasswordValid,
    });

    if (!isEmailValid || !isPasswordValid) {
      showMessage(t("signin_page.validEmailPassword"), "error");
      return;
    }

    setLoading(true);

    try {
      const loginResponse = await loginUser({
        email: data.email.trim(),
        password: data.password,
      });

      if (!loginResponse.success) {
        setLoading(false);
        showMessage(
          loginResponse.message || t("signin_page.loginFailed"),
          "error",
        );
        return;
      }

      const d = loginResponse.data || {};
      if (d.mfa_required) {
        setMfaToken(d.mfa_token); setCode(""); setStep("code"); setLoading(false);
        return;
      }
      if (d.mfa_setup_required) {
        setMfaToken(d.mfa_token); setCode("");
        const st = await mfaSetupStart(d.mfa_token);
        setLoading(false);
        if (!st.success) return showMessage(st.message || "Could not start the set-up. Please sign in again.", "error");
        setSetup(st.data); setStep("setup");
        return;
      }
      await finish(d.token);
    } catch (error) {
      setLoading(false);
      showMessage(t("signin_page.unexpectedError"), "error");
      console.error("Login error:", error);
    }
  };

  // Saves the session and goes to the person's dashboard
  const finish = async (token) => {
    localStorage.setItem("Token", token);
    localStorage.setItem("sessionTimestamp", Date.now().toString());
    const role = await onSignIn();
    if (!role) {
      localStorage.removeItem("Token");
      localStorage.removeItem("sessionTimestamp");
      setLoading(false);
      showMessage(t("signin_page.unexpectedError"), "error");
      return;
    }
    showMessage(t("signin_page.loginSuccess"), "success");
    setTimeout(() => {
      setLoading(false);
      navigate(getHomeRoute(role), { replace: true });
    }, 800);
  };

  const backToPassword = () => { setStep("password"); setMfaToken(""); setCode(""); setSetup(null); setRecoveryCodes([]); };

  const submitCode = async (e) => {
    e.preventDefault();
    if (!code.trim()) return showMessage("Enter the code from your authenticator app.", "error");
    setLoading(true);
    try {
      const res = step === "setup" ? await mfaSetupFinish(mfaToken, code.trim()) : await verifyMfa(mfaToken, code.trim());
      if (!res.success) {
        setLoading(false);
        if (res.status === 401) { showMessage(res.message || "This step has expired. Please sign in again.", "error"); backToPassword(); }
        else showMessage(res.message || "That code was not right. Try the next one.", "error");
        return;
      }
      if (step === "setup" && res.data.recovery_codes) {
        // show the recovery codes once, then continue
        localStorage.setItem("Token", res.data.token);
        setRecoveryCodes(res.data.recovery_codes); setStep("recovery"); setLoading(false);
        return;
      }
      await finish(res.data.token);
    } catch (error) {
      setLoading(false);
      showMessage(t("signin_page.unexpectedError"), "error");
    }
  };

  const continueAfterRecovery = async () => {
    setLoading(true);
    await finish(localStorage.getItem("Token"));
  };

  const signInWithMicrosoft = async () => {
    setLoading(true);
    const res = await microsoftStart();
    if (res.success && res.data && res.data.url) { window.location.assign(res.data.url); return; }
    setLoading(false);
    showMessage(res.message || "Microsoft sign-in is not available right now.", "error");
  };

  const handleClose = () => {
    setSnackbar((prev) => ({ ...prev, open: false }));
  };

  return (
    <div className="signin-container">
      {/* Brand panel */}
      <div className="signin-brand">
        <img
          src="/assets/afc-logo-white.svg"
          alt="Australian Federation College"
          className="signin-brand-logo"
        />
        <p className="signin-brand-tagline">
          {t("signin_page.portalTagline", "Agent and student portal")}
        </p>
      </div>

      {step === "recovery" ? (
        <div className="signin-box">
          <h2>Two-step sign-in is on</h2>
          <RecoveryCodes codes={recoveryCodes} />
          <div className="button-group">
            <Btn kind="primary" size="medium" fullWidth onClick={continueAfterRecovery}>I have saved them, continue</Btn>
          </div>
        </div>
      ) : step !== "password" ? (
        <form className="signin-box" onSubmit={submitCode} noValidate>
          <h2>{step === "setup" ? "Set up two-step sign-in" : "Enter your code"}</h2>
          <p className="signin-subtitle">
            {step === "setup"
              ? "The college requires two-step sign-in for staff. Set it up once; it takes a minute."
              : "Open your authenticator app and enter the 6-digit code. Lost your phone? Enter one of your recovery codes instead."}
          </p>
          {step === "setup" && setup && <SetupKey setup={setup} />}
          <div className="input-container">
            <TextField size="small" label={step === "setup" ? "6-digit code" : "Code or recovery code"} fullWidth autoFocus
              autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)}
              margin="normal" variant="outlined" className="custom-textfield" />
          </div>
          <div className="button-group">
            <Btn kind="primary" size="medium" type="submit" fullWidth>{step === "setup" ? "Turn on and sign in" : "Verify"}</Btn>
          </div>
          <p className="forgot-password-link"><button type="button" className="link-button" onClick={backToPassword} style={{ background: "none", border: 0, color: "inherit", textDecoration: "underline", cursor: "pointer", padding: 0 }}>Back to sign in</button></p>
        </form>
      ) : (
      <form className="signin-box" onSubmit={handleSignIn} noValidate>
        <h2>{t("signin_page.signIn")}</h2>
        <p className="signin-subtitle">
          {t("signin_page.subtitle", "Use your portal account to continue.")}
        </p>

        <div className="input-container">
          <TextField
            size="small"
            label={t("signin_page.email")}
            type="email"
            autoComplete="username"
            fullWidth
            value={data.email}
            onChange={(e) => handleEmailChange(e.target.value)}
            required
            margin="normal"
            variant="outlined"
            className="custom-textfield"
            error={!data.isValidUser}
            helperText={!data.isValidUser ? t("signin_page.emailError") : ""}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Email />
                </InputAdornment>
              ),
              endAdornment: data.check_email_Change && (
                <InputAdornment position="end">
                  <span style={{ color: "green" }}>✔</span>
                </InputAdornment>
              ),
            }}
          />
        </div>

        <div className="input-container">
          <TextField
            size="small"
            label={t("signin_page.password")}
            type={data.secureTextEntry ? "password" : "text"}
            autoComplete="current-password"
            fullWidth
            value={data.password}
            onChange={(e) => handlePasswordChange(e.target.value)}
            required
            margin="normal"
            variant="outlined"
            className="custom-textfield"
            error={!data.isValidPassword}
            helperText={
              !data.isValidPassword ? t("signin_page.invalidPassword") : ""
            }
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Lock />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={togglePasswordVisibility}
                    aria-label={
                      data.secureTextEntry ? "Show password" : "Hide password"
                    }
                  >
                    {data.secureTextEntry ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
        </div>

        <div className="button-group">
          <Btn kind="primary" size="medium" type="submit" fullWidth>
            {t("signin_page.signIn")}
          </Btn>
        </div>

        {microsoftOn && (
          <div className="button-group" style={{ marginTop: 12 }}>
            <Btn size="medium" fullWidth onClick={signInWithMicrosoft}>Sign in with Microsoft (staff)</Btn>
          </div>
        )}

        <p className="forgot-password-link">
          {t("signin_page.forgotPassword")}{" "}
          <Link to="/forgot-password">{t("signin_page.resetIt")}</Link>
        </p>
        <p className="signup-link">
          {t(
            "signin_page.invitationOnly",
            "New here? Accounts are created from an invitation email sent by the college.",
          )}
        </p>
        <p className="signup-link">
          Education agent?{" "}
          <Link to="/register/agent">Register as an agent</Link>
        </p>
      </form>
      )}

      {/* Snackbar & Loading */}
      <CustomSnackbar {...snackbar} onClose={handleClose} />
      <LoadingSpinner open={loading} />
    </div>
  );
};

export default SignIn;
