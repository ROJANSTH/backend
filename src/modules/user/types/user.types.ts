import { Document, Types } from "mongoose";

export interface IUser extends Document {
    _id: Types.ObjectId;
    name: string;
    email: string;
    password: string;
    profileImage?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserResponse {
    id: string;
    name: string;
    email: string;
    profileImage?: string | null;
    createdAt: Date;
}

export interface IAuthResponse {
    user: IUserResponse;
    token: string;
}
