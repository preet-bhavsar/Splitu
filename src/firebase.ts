// Import the functions you need from the SDKs you need
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyCjBSvpPsZxVyTdnz9F7BTHgT2yLGD4Ars",
    authDomain: "splitu-43b41.firebaseapp.com",
    projectId: "splitu-43b41",
    storageBucket: "splitu-43b41.firebasestorage.app",
    messagingSenderId: "617729544583",
    appId: "1:617729544583:web:8ffba9aa30d8551a308322",
    measurementId: "G-DGYSBG3MDJ"
};

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Initialize Analytics safely only when supported in a browser environment
let analytics: Analytics | null = null;
if (typeof window !== "undefined") {
    void isSupported().then((supported) => {
        if (supported) {
            analytics = getAnalytics(app);
        }
    });
}

export { app, auth, db, analytics };