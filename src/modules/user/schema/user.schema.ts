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
<<<<<<< HEAD
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
        },
=======
>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    },
    {
        timestamps: true,
    }
);

export const User = model<IUser>("User", userSchema);
