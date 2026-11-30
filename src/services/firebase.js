import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Helper to reliably read environment variables across Vite and Node/test environments
const getEnv = (key) => {
  if (typeof import.meta !== "undefined" && import.meta.env) {
    if (import.meta.env[`VITE_${key}`]) return import.meta.env[`VITE_${key}`];
    if (import.meta.env[`REACT_APP_${key}`]) return import.meta.env[`REACT_APP_${key}`];
    if (import.meta.env[key]) return import.meta.env[key];
  }
  if (typeof process !== "undefined" && process.env) {
    if (process.env[`VITE_${key}`]) return process.env[`VITE_${key}`];
    if (process.env[`REACT_APP_${key}`]) return process.env[`REACT_APP_${key}`];
    if (process.env[key]) return process.env[key];
  }
  return "";
};

const firebaseConfig = {
  apiKey:
    import.meta.env?.VITE_FIREBASE_API_KEY ||
    import.meta.env?.REACT_APP_FIREBASE_API_KEY ||
    getEnv("FIREBASE_API_KEY"),
  authDomain:
    import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN ||
    import.meta.env?.REACT_APP_FIREBASE_AUTH_DOMAIN ||
    getEnv("FIREBASE_AUTH_DOMAIN"),
  projectId:
    import.meta.env?.VITE_FIREBASE_PROJECT_ID ||
    import.meta.env?.REACT_APP_FIREBASE_PROJECT_ID ||
    getEnv("FIREBASE_PROJECT_ID"),
  storageBucket:
    import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET ||
    import.meta.env?.REACT_APP_FIREBASE_STORAGE_BUCKET ||
    getEnv("FIREBASE_STORAGE_BUCKET"),
  messagingSenderId:
    import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    import.meta.env?.REACT_APP_FIREBASE_MESSAGING_SENDER_ID ||
    getEnv("FIREBASE_MESSAGING_SENDER_ID"),
  appId:
    import.meta.env?.VITE_FIREBASE_APP_ID ||
    import.meta.env?.REACT_APP_FIREBASE_APP_ID ||
    getEnv("FIREBASE_APP_ID"),
  measurementId:
    import.meta.env?.VITE_FIREBASE_APP_MEASUREMENT_ID ||
    import.meta.env?.REACT_APP_FIREBASE_APP_MEASUREMENT_ID ||
    getEnv("FIREBASE_APP_MEASUREMENT_ID"),
};

// Guard to alert if configuration is missing from .env
if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error(
    "[Firebase] Missing configuration in environment variables! Please check your .env file."
  );
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
