import dotenv from "dotenv";

dotenv.config();

export const env = {
    port: Number(process.env.PORT) || 5000,
    mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hostel_finder",
    jwtSecret: process.env.JWT_SECRET || "dev-secret-key",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
};
