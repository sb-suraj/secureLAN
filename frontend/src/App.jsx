import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Files from "./pages/Files";
import Security from "./pages/Security";

import "./App.css";

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Navigate to="/login" />} />

                    <Route path="/register" element={<Register />} />

                    <Route path="/login" element={<Login />} />

                    <Route
                        path="/dashboard"
                        element={
                            <ProtectedRoute>
                                <Dashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
    path="/files"
    element={
        <ProtectedRoute>
            <Files />
        </ProtectedRoute>
    }
/>
<Route
    path="/security"
    element={
        <ProtectedRoute>
            <Security />
        </ProtectedRoute>
    }
/>
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;