// ===============================
// Student portfolio, commission and bonus, monitoring enquiries and ending an agreement (AFC phases 6 to 8).
// ===============================
import { API_ENDPOINTS } from "../const/const";
import { apiRequest, toQuery } from "./apiClient";

const C = API_ENDPOINTS.COMMISSION;
const B = API_ENDPOINTS.BONUS;
const P = API_ENDPOINTS.PORTFOLIO;
const L = API_ENDPOINTS.LIFECYCLE;
const post = (url, body = {}) => apiRequest(url, { method: "POST", body });
const put = (url, body) => apiRequest(url, { method: "PUT", body });

// ---- student portfolio
export const myStudents = (status) => apiRequest(`${P}/mine${toQuery({ status })}`);
export const importStudents = (csv) => post(`${P}/import`, { csv });
export const syncLog = () => apiRequest(`${P}/sync-log`);
export const setAxcelerateId = (agentId, value) => put(`${P}/staff/agents/${agentId}/axcelerate-id`, { axcelerate_agent_id: value || null });
export const studentsAsAgent = (agentId) => apiRequest(`${P}/staff/agents/${agentId}`);

// ---- commission: agent
export const eligibleStudents = () => apiRequest(`${C}/mine/eligible`);
export const sendInvoice = (body) => post(`${C}/mine`, body);
export const myInvoices = () => apiRequest(`${C}/mine`);

// ---- commission: staff
export const invoiceQueue = (params) => apiRequest(`${C}/staff${toQuery(params)}`);
export const invoiceDetail = (id) => apiRequest(`${C}/staff/${id}`);
export const approveInvoice = (id, body) => post(`${C}/staff/${id}/approve`, body);
export const rejectInvoice = (id, reason) => post(`${C}/staff/${id}/reject`, { reason });
export const payInvoice = (id, body) => post(`${C}/staff/${id}/pay`, body);
export const saveFacts = (applicationId, body) => put(`${C}/staff/applications/${applicationId}/facts`, body);
export const clawbacks = (status) => apiRequest(`${C}/staff/clawbacks${toQuery({ status })}`);
export const clawbackAction = (id, action, body = {}) => post(`${C}/staff/clawbacks/${id}/${action}`, body);
export const commissionSettings = () => apiRequest(`${C}/staff/settings`);
export const saveCommissionSettings = (body) => put(`${C}/staff/settings`, body);

// ---- commission rates per agent (Onshore VET, ELICOS, Offshore; each can change over time)
export const ratesOverview = () => apiRequest(`${C}/staff/rates`);
export const agentRates = (agentId) => apiRequest(`${C}/staff/rates/${agentId}`);
export const addAgentRate = (agentId, body) => post(`${C}/staff/rates/${agentId}`, body);
export const cancelAgentRate = (agentId, rateId, reason) => post(`${C}/staff/rates/${agentId}/${rateId}/cancel`, { reason });

// ---- bonus
export const bonusOverview = () => apiRequest(B);
export const bonusFor = (agentId) => apiRequest(`${B}/${agentId}`);
export const saveBonus = (agentId, body) => put(`${B}/${agentId}`, body);
export const bonusHistory = (agentId) => apiRequest(`${B}/${agentId}/audit`);

// ---- monitoring enquiry and ending an agreement
export const myEnquiries = () => apiRequest(`${L}/enquiries/mine`);
export const answerEnquiry = (id, answers) => post(`${L}/enquiries/mine/${id}/answer`, { answers });
export const agentEnquiries = (agentId) => apiRequest(`${L}/agents/${agentId}/enquiries`);
export const sendEnquiry = (agentId, body = {}) => post(`${L}/agents/${agentId}/enquiries`, body);
export const agentTerminations = (agentId) => apiRequest(`${L}/agents/${agentId}/terminations`);
export const giveNotice = (agentId, body) => post(`${L}/agents/${agentId}/terminations`, body);
export const terminationConfig = () => apiRequest(`${L}/terminations/config`);
export const saveTerminationConfig = (body) => put(`${L}/terminations/config`, body);
export const approveTermination = (id) => post(`${L}/terminations/${id}/approve`);
export const withdrawTermination = (id, reason) => post(`${L}/terminations/${id}/withdraw`, { reason });
