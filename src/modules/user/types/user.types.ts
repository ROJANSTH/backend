import { Document, Types } from "mongoose";

export interface IUser extends Document {
    _id: Types.ObjectId;
    name: string;
    email: string;
    password: string;
    profileImage?: string | null;
    role: "user" | "owner" | "admin";
    status: "active" | "suspended";
    authVersion: number;
    passwordResetCodeHash?: string | null;
    passwordResetExpiresAt?: Date | null;
    passwordResetRequestedAt?: Date | null;
    passwordResetAttempts?: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserResponse {
    id: string;
    name: string;
    email: string;
    profileImage?: string | null;
    role: string;
    status: string;
    createdAt: Date;
}

export interface IAuthResponse {
    user: IUserResponse;
    token: string;
}
