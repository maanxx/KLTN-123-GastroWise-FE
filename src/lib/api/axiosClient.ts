import axios from "axios";

import { getClientGatewayBaseUrl } from "@/lib/api/config";
import {
  broadcastAuthEvent,
  getAuthToken,
  removeAuthToken,
} from "@/lib/utils/storage";

export const axiosClient = axios.create({
  baseURL: getClientGatewayBaseUrl(),
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = getAuthToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

axiosClient.interceptors.response.use(
  (response) => {
    return response.data;
  },
  async (error) => {
    if (error.response?.status === 403) {
      const msg = error.response?.data?.message || "";
      if (msg.toLowerCase().includes("khóa") || msg.toLowerCase().includes("banned")) {
        if (typeof window !== "undefined") {
          removeAuthToken();
          alert(msg || "Tài khoản của bạn đã bị khóa bởi Quản trị viên do vi phạm điều khoản.");
          window.location.href = "/login";
        }
      }
    }
    if (error.response?.status === 401) {
      const reqUrl = String(error.config?.url || "");
      if (typeof window !== "undefined" && !reqUrl.includes("/auth/login")) {
        removeAuthToken();
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(error.response?.data || error);
  }
);

export async function performUserLogout(storeLogout?: () => void): Promise<void> {
  try {
    if (getAuthToken()) {
      await axiosClient.post("/auth/logout");
    }
  } catch {
    // Best-effort server token revocation; always clear local session
  } finally {
    removeAuthToken();
    if (storeLogout) {
      storeLogout();
    }
    broadcastAuthEvent("LOGOUT");
  }
}
