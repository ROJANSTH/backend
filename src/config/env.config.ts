import dotenv from "dotenv";

dotenv.config();

export const env = {
    port: Number(process.env.PORT) || 5000,
    mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hostel_finder",
    jwtSecret: process.env.JWT_SECRET || "dev-secret-key",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
    khaltiSecretKey: process.env.KHALTI_SECRET_KEY || "",
    khaltiBaseUrl:
        process.env.KHALTI_BASE_URL || "https://dev.khalti.com/api/v2",
    smtpHost: process.env.SMTP_HOST || "",
    smtpPort: Number(process.env.SMTP_PORT) || 587,
    smtpSecure: process.env.SMTP_SECURE === "true",
    smtpUser: process.env.SMTP_USER || "",
    smtpPass: process.env.SMTP_PASS || "",
    smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || "",
};
