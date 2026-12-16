import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDpjqqvP791W7rK47NFnNbvcmjHuunOmak",
  authDomain: "dailygrind-89a59.firebaseapp.com",
  projectId: "dailygrind-89a59",
  storageBucket: "dailygrind-89a59.firebasestorage.app",
  messagingSenderId: "636227846481",
  appId: "1:636227846481:web:7640279bc69e14f8bed370",
  measurementId: "G-SHBNVHTB3X",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;