// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyAznoQ1-rUFuMhaoxYIbR515ftm2uou2kw",
    authDomain: "flowboard-project.firebaseapp.com",
    projectId: "flowboard-project",
    appId: "1:480310790567:web:6a1b4b5a46a021e2cf4e82"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export { app, db };
