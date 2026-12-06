import https from "https";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";

import connectDB from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";
import securityRoutes from "./routes/securityRoutes.js";

// Get current directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// React production frontend path
const frontendDistPath = path.resolve(
    __dirname,
    "../frontend/dist"
);

dotenv.config();

const app = express();

// Security middleware
app.use(helmet());

app.use(cors({
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "1mb" }));

// API welcome route
app.get("/api/health", (req, res) => {
    res.json({
        message: "Welcome to SecureLAN API",
        status: "Running"
    });
});

// Mount API routes
app.use("/api/auth", authRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/security", securityRoutes);

// Serve React production frontend
app.use(express.static(frontendDistPath));

// React routing fallback
app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api")) {
        return res.sendFile(
            path.join(frontendDistPath, "index.html")
        );
    }

    next();
});

// Error handling middleware
app.use((err, req, res, next) => {

    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            message: err.message
        });
    }

    if (err.message?.startsWith("Only PDF")) {
        return res.status(400).json({
            message: err.message
        });
    }

    console.error(err);

    res.status(500).json({
        message: "Internal server error"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await connectDB();

        // HTTPS SERVER
const httpsOptions = {
    key: fs.readFileSync(
        path.join(__dirname, "certs", "securelan-key.pem")
    ),

    cert: fs.readFileSync(
        path.join(__dirname, "certs", "securelan-cert.pem")
    )
};

https.createServer(httpsOptions, app).listen(
    PORT,
    "0.0.0.0",
    () => {
       console.log(`SecureLAN HTTPS server running at https://192.168.43.129:${PORT}`); //change ipaddress when connected to anthoer wifi
    }
);
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();