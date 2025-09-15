import axios from "axios";
import { toast } from "sonner";
const api = axios.create({
  baseURL: "/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    let errorMessage = "An unexpected error occurred.";
    let errorTitle = "Error";

    if (error.response) {
      errorMessage = error.response.data.error || error.response.statusText;
      errorTitle = `Error ${error.status}`;

      if (error.response.status === 400) {
        errorTitle = "Bad Request";
      } else if (error.response.status === 401) {
        errorTitle = "Unauthorized";
      } else if (error.response.status === 404) {
        errorTitle = "Not Found";
      } else if (error.response.status === 500) {
        errorTitle = "Server Error";
      }
    } else if (error.request) {
      errorMessage = "No response from server. Please try again later.";
      errorTitle = "Network Error";
    } else {
      errorMessage = error.message;
      errorTitle = "Request Error";
    }

    toast.error(errorTitle, {
      description: errorMessage,
    });

    return Promise.reject(error);
  }
);

export default api;
