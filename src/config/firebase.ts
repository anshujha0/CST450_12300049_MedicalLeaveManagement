import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  browserLocalPersistence, 
  setPersistence 
} from 'firebase/auth';
import { 
  getFirestore 
} from 'firebase/firestore';

const cleanVal = (val?: string) => val ? val.trim().replace(/^["']|["']$/g, '') : '';

const apiKey = cleanVal(import.meta.env.VITE_FIREBASE_API_KEY);
const authDomain = cleanVal(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
const projectId = cleanVal(import.meta.env.VITE_FIREBASE_PROJECT_ID);
const storageBucket = cleanVal(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
const messagingSenderId = cleanVal(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);
const appId = cleanVal(import.meta.env.VITE_FIREBASE_APP_ID);

const firebaseConfig = {
  apiKey: apiKey || "AIzaSyDemoKeyForDAVUniversityMedicalLeaveApp",
  authDomain: authDomain || "medical-records-90651.firebaseapp.com",
  projectId: projectId || "medical-records-90651",
  storageBucket: storageBucket || "medical-records-90651.firebasestorage.app",
  messagingSenderId: messagingSenderId || "542754660531",
  appId: appId || "1:542754660531:web:081c8172c0c245bde9d0c6"
};

// Check if actual production keys are supplied
export const isLiveFirebaseConfigured = Boolean(
  apiKey && !apiKey.includes("YOUR_")
);

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);

setPersistence(auth, browserLocalPersistence).catch(console.error);

export default app;
