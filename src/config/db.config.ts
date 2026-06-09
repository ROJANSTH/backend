import mongoose from "mongoose";
import { env } from "./env.config";

export const connectDatabase = async (): Promise<void> => {
    await mongoose.connect(env.mongoUri);
    console.log("MongoDB connected successfully");
};
