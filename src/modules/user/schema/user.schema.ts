import { Schema, model } from "mongoose";
import { IUser } from "../types/user.types";

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
            minlength: 2,
            maxlength: 50,
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: 6,
            select: false,
        },
        profileImage: {
            type: String,
            default: null,
        },
        role: {
            type: String,
            enum: ["user", "owner", "admin"],
            default: "user",
        },
        status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
        authVersion: { type: Number, default: 0, min: 0, select: false },
        passwordResetCodeHash: { type: String, default: null, select: false },
        passwordResetExpiresAt: { type: Date, default: null, select: false },
        passwordResetRequestedAt: { type: Date, default: null, select: false },
        passwordResetAttempts: { type: Number, default: 0, min: 0, select: false },
    },
    {
        timestamps: true,
    }
);

export const User = model<IUser>("User", userSchema);
