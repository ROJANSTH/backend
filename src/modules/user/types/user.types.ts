import { Document, Types } from "mongoose";

export interface IUser extends Document {
    _id: Types.ObjectId;
    name: string;
    email: string;
    password: string;
    profileImage?: string | null;
<<<<<<< HEAD
    role: "user" | "admin";
=======
>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserResponse {
    id: string;
    name: string;
    email: string;
    profileImage?: string | null;
<<<<<<< HEAD
    role: string;
=======
>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    createdAt: Date;
}

export interface IAuthResponse {
    user: IUserResponse;
    token: string;
}
