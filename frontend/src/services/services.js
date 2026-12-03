import axios from "axios";
import Utils from "../config/utils.js";
import router from "../router.js";

const apiClient = axios.create({
  baseURL: import.meta.env.DEV ? "http://localhost:3200/api/" : "/vehicle-t3/api/",
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const user = Utils.getStore("user");

  const existingAuthorization = config.headers?.Authorization || config.headers?.authorization;

  if (user?.token && !existingAuthorization) {
    config.headers.Authorization = `Bearer ${user.token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || "";
    const url = String(error.config?.url || "").split("?")[0];
    const isCredentialPost = /(^|\/)(login|register)$/.test(url);

    // Clear the session only for authenticate failures (missing/expired token), not for
    // Feature 4 "Unauthorized user" authz responses that also use HTTP 401.
    const isAuthFailure =
      error.response?.status === 401 &&
      (/Unauthorized!/i.test(message) || /Please sign in/i.test(message) || message === "");

    if (!isCredentialPost && isAuthFailure) {
      Utils.removeItem("user");
      window.dispatchEvent(new CustomEvent("user-logged-out"));
      if (router.hasRoute("login") && router.currentRoute.value.name !== "login") {
        router.push({ name: "login" });
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
