# FlowBoard - Visual Task Management

FlowBoard is a modern, real-time Kanban board application built with vanilla JavaScript and Google Firebase. It allows users to visualize their workflow, manage tasks across different stages, and collaborate seamlessly.

![FlowBoard Logo](https://via.placeholder.com/150) <!-- Replace with actual logo if available -->

## 🚀 Features

### Core Functionality
-   **Kanban Workflow**: Drag and drop tasks between columns to track progress.
-   **Multiple Templates**: Built-in templates for various use cases:
    -   Software Development (Backlog, In Progress, Review...)
    -   Sales Pipeline (Lead, Contacted, Closed...)
    -   Event Planning, Content Creation, and more.
-   **Customizable**: Rename columns and add new ones to fit your specific workflow.
-   **Task Timers**: Tasks in the final column automatically delete after 20 minutes to keep the board clean.
-   **Persistence**: All data is saved instantly to Cloud Firestore, ensuring you never lose work.

### Admin Dashboard (Secured)
-   **User Management**: create, freeze, and delete users.
-   **Real-time Updates**: See who is registered in the system instantly.
-   **Manual Sync**: Securely sync "static" users defined in code (`login_credentials.js`) to the database on demand.
-   **Full-Screen Interface**: A beautiful, glassmorphism-inspired dashboard for administrators.

## 🛠️ Technology Stack

-   **Frontend**: HTML5, CSS3, JavaScript (ES6 Modules).
-   **Styling**: Custom CSS with Glassmorphism aesthetic and responsive design.
-   **Backend / Database**: Google Firebase (Cloud Firestore) for real-time NoSQL data storage.
-   **Auth**: Custom session-based authentication on top of Firestore.

## 📦 Setup & Installation

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/yourusername/flowboard.git
    cd flowboard
    ```

2.  **Configure Firebase**:
    -   Ensure `firebase-config.js` contains your project's public configuration (`apiKey`, `projectId`, etc.).
    -   *Note: This file is public by design; security is handled via Database Rules.*

3.  **Run Locally**:
    -   You need a simple HTTP server (ES6 modules require it).
    -   If using user VS Code: Right-click `index.html` -> **Open with Live Server**.
    -   Or with Python: `python -m http.server 8000`.

4.  **Login**:
    -   Navigate to `/login.html`.
    -   Enter your User ID and Password.

## 🔐 Security & Administration

### Admin Panel
To access the admin panel, log in with an account having the `role: 'admin'`.
-   **Create User**: Add new users directly to the database.
-   **Freeze Account**: Temporarily block a user from logging in.
-   **Sync Users**: Click the **"↻ Sync Users"** button to load credentials from `login_credentials.js` and update the database.
    -   *Security Note*: The `login_credentials.js` file is **dynamically imported** only when you click this button. It is never loaded for regular users, preventing password leakage in the browser DevTools.

### Firestore Rules
To secure your data in production, apply rules like these in your Firebase Console:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Only Admins can access credentials
    match /credentials/{userId} {
      allow read, write: if request.auth != null && get(/databases/$(database)/documents/credentials/$(request.auth.uid)).data.role == 'admin';
    }
    // Users can only access their own board
    match /boards/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
  }
}
```

## 🤝 Contributing
1.  Fork the project.
2.  Create your feature branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.

---
*Built with ❤️ for efficiency.*
