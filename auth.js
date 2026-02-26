import { db } from './firebase-config.js';
import { collection, doc, getDoc, setDoc, onSnapshot, deleteDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.2.0/firebase-firestore.js";
// REMOVED: import { STATIC_USERS } from './login_credentials.js'; -> Moved to dynamic import

const SESSION_KEY = 'flowboard_session';

/**
 * Log in a user.
 * Checks Firestore primarily.
 * NOTE: File-based static user check removed for security. Sync first!
 * @param {string} userId 
 * @param {string} password 
 * @returns {Promise<{success: boolean, user?: object, message?: string}>}
 */
export async function login(userId, password) {
    // 1. Check Firestore for users
    try {
        const userDocRef = doc(db, "credentials", userId);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            const userData = userDoc.data();

            if (userData.frozen) {
                return { success: false, message: "Account is frozen. Contact Admin." };
            }

            if (userData.password === password) {
                const user = {
                    userId: userData.userId,
                    name: userData.name,
                    role: userData.role || 'user' // Use stored role
                };
                saveSession(user);
                return { success: true, user };
            } else {
                return { success: false, message: "Invalid password." };
            }
        } else {
            return { success: false, message: "User ID not found. If this is a new static user, please login as another Admin and Sync." };
        }
    } catch (error) {
        console.error("Login error:", error);
        return { success: false, message: "Login failed due to a network error." };
    }
}

/**
 * Create a new user (Admin only).
 * @param {string} newUserId 
 * @param {string} newPassword 
 * @param {string} newName 
 * @returns {Promise<{success: boolean, message?: string}>}
 */
export async function createUser(newUserId, newPassword, newName) {
    const currentUser = getSession();
    if (!currentUser || currentUser.role !== 'admin') {
        return { success: false, message: "Unauthorized: Only Admins can create users." };
    }

    try {
        const userDocRef = doc(db, "credentials", newUserId);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            return { success: false, message: "User ID already exists." };
        }

        await setDoc(userDocRef, {
            userId: newUserId,
            password: newPassword,
            name: newName,
            createdAt: Date.now()
        });

        return { success: true, message: "User created successfully." };
    } catch (error) {
        console.error("Create User error:", error);
        return { success: false, message: "Failed to create user: " + error.message };
    }
}

/**
 * Subscribe to real-time updates of all users (Admin only).
 * @param {function} callback Function to call with list of users
 * @returns {function} Unsubscribe function
 */
export function subscribeToUsers(callback) {
    const q = collection(db, "credentials");
    return onSnapshot(q, (snapshot) => {
        const users = [];
        snapshot.forEach((doc) => {
            users.push(doc.data());
        });
        callback(users);
    });
}

/**
 * Sync static users from file to Firestore.
 * This ensures users added in login_credentials.js appear in the DB and Admin Panel.
 * USES DYNAMIC IMPORT to prevent password leakage in source map.
 */
export async function syncStaticUsersToFirestore() {
    let count = 0;
    try {
        // DYNAMIC IMPORT: Only loads the file when this function is CALLED.
        const module = await import('./login_credentials.js');
        const STATIC_USERS = module.STATIC_USERS;

        for (const user of STATIC_USERS) {
            try {
                const userRef = doc(db, "credentials", user.userId);
                // Always set/update the document
                await setDoc(userRef, {
                    userId: user.userId,
                    password: user.password,
                    name: user.name || user.userId,
                    role: user.role || 'user',
                    lastSynced: Date.now(),
                    frozen: false,
                    isStatic: true
                }, { merge: true });
                count++;
            } catch (error) {
                console.error(`Failed to sync user ${user.userId}:`, error);
            }
        }
    } catch (err) {
        console.error("Could not load static credentials file:", err);
        throw new Error("Could not load credentials file. Ensure login_credentials.js exists.");
    }
    return count;
}

/**
 * Toggle user freeze status.
 * @param {string} userId 
 * @param {boolean} isFrozen 
 */
export async function updateUserStatus(userId, isFrozen) {
    try {
        const userRef = doc(db, "credentials", userId);
        await updateDoc(userRef, { frozen: isFrozen });
        return { success: true };
    } catch (error) {
        console.error("Update Status Error:", error);
        return { success: false, message: error.message };
    }
}

/**
 * Update a user's name and/or password (Admin only).
 * @param {string} userId 
 * @param {object} fields - { name?, password? }
 * @returns {Promise<{success: boolean, message?: string}>}
 */
export async function updateUser(userId, fields) {
    const currentUser = getSession();
    if (!currentUser || currentUser.role !== 'admin') {
        return { success: false, message: "Unauthorized: Only Admins can edit users." };
    }
    try {
        const userRef = doc(db, "credentials", userId);
        const updates = {};
        if (fields.name !== undefined && fields.name.trim() !== '') updates.name = fields.name.trim();
        if (fields.password !== undefined && fields.password.trim() !== '') updates.password = fields.password.trim();
        if (Object.keys(updates).length === 0) {
            return { success: false, message: "No changes provided." };
        }
        await updateDoc(userRef, updates);
        return { success: true, message: "User updated successfully." };
    } catch (error) {
        console.error("Update User Error:", error);
        return { success: false, message: "Failed to update user: " + error.message };
    }
}

/**
 * Delete a user.
 * @param {string} userId 
 */
export async function deleteUser(userId) {
    try {
        await deleteDoc(doc(db, "credentials", userId));
        return { success: true };
    } catch (error) {
        console.error("Delete User Error:", error);
        return { success: false, message: error.message };
    }
}

export function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = 'login.html';
}

export function getSession() {
    const sessionStr = sessionStorage.getItem(SESSION_KEY);
    return sessionStr ? JSON.parse(sessionStr) : null;
}

function saveSession(user) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function requireAuth() {
    const session = getSession();
    if (!session) {
        window.location.href = 'login.html';
        return null;
    }
    return session;
}
