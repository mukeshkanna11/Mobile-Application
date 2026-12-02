/**
 * Runtime configuration.
 *
 * The API base URL is read from EXPO_PUBLIC_API_URL (public env var, inlined at
 * build time). Falls back to the production API used by the web dashboard.
 *
 * NOTE: `localhost` only resolves on web / iOS simulator. On a physical device
 * or Android emulator point EXPO_PUBLIC_API_URL at your machine's LAN IP, e.g.
 * EXPO_PUBLIC_API_URL=http://192.168.1.10:5000/api
 */
import { Platform } from "react-native";

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  "https://crmreadytechsolutions.in/api";
/**
 * Website origin (public pages the app opens in its sign-in browser, e.g. the
 * WhatsApp Embedded Signup hand-off). Must be a domain allowed for the
 * Facebook JS SDK in the Meta app settings — the backend's CLIENT_URL.
 */
export const WEB_URL = (
  process.env.EXPO_PUBLIC_WEB_URL ?? "https://readytech-crm-site.netlify.app"
).replace(/\/+$/, "");
