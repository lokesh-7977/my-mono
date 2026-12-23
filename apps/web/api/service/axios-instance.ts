import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api";

export const axiosInstance = axios.create({
  baseURL: typeof window === "undefined" ? process.env.INTERNAL_API_URL ?? API_URL : API_URL,
  withCredentials: true,
});
