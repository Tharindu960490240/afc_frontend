import { busyFetch } from "../utils/busy";
// ===============================
// Agents registering themselves from the college website
//
// Public (no sign-in):
//   registerAgent(payload)   -> sends a "confirm your email" link
//   verifyAgentEmail(token)  -> the link from that email
//
// Endpoints are defined in src/const/const.js.
// ===============================
import { API_ENDPOINTS } from "../const/const";

const publicPost = async (url, body) => {
  try {
    const res = await busyFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return { ...json, success: res.ok && json.success !== false, status: res.status };
  } catch (error) {
    return { success: false, message: "Could not reach the server." };
  }
};

// payload: { first_name, last_name, email, phone, password, agency_name,
//            business_number, country, consent: true }
export const registerAgent = (payload) => publicPost(API_ENDPOINTS.AUTH.REGISTER_AGENT, payload);

export const verifyAgentEmail = (token) => publicPost(API_ENDPOINTS.AUTH.VERIFY_AGENT, { token });
