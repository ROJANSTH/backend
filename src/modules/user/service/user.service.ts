import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import { User } from "../schema/user.schema";
import {
    RegisterUserDto,
    LoginUserDto,
    UpdateProfileDto,
} from "../dto/user.dto";
import { IAuthResponse, IUserResponse } from "../types/user.types";
import { env } from "../../../config/env.config";

const SALT_ROUNDS = 10;

const toUserResponse = (user: {
    _id: { toString(): string };
    name: string;
    email: string;
    profileImage?: string | null;
<<<<<<< HEAD
    role: string;
=======
>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    createdAt: Date;
}): IUserResponse => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage ?? null,
<<<<<<< HEAD
    role: user.role,
=======
>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    createdAt: user.createdAt,
});

const generateToken = (userId: string, email: string): string => {
    return jwt.sign({ userId, email }, env.jwtSecret, {
        expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
    });
};

const deleteProfileImageFile = (profileImage?: string | null): void => {
    if (!profileImage) return;
<<<<<<< HEAD
    const filename = path.basename(profileImage);
    const filePath = path.join(process.cwd(), "uploads", "profiles", filename);
=======

    const filename = path.basename(profileImage);
    const filePath = path.join(process.cwd(), "uploads", "profiles", filename);

>>>>>>> 0989eab2929581607305333e27c0bdbc6b90b6b4
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
};

export class UserService {
    static async register(data: RegisterUserDto): Promise<IAuthResponse> {
        const existingUser = await User.findOne({ email: data.email });
        if (existingUser) throw new Error("EMAIL_EXISTS");

        const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
        const user = await User.create({
            name: data.name,
            email: data.email,
            password: hashedPassword,
        });

        const token = generateToken(user._id.toString(), user.email);
        return { user: toUserResponse(user), token };
    }

    static async login(data: LoginUserDto): Promise<IAuthResponse> {
        const user = await User.findOne({ email: data.email }).select("+password");
        if (!user) throw new Error("INVALID_CREDENTIALS");

        const isPasswordValid = await bcrypt.compare(data.password, user.password);
        if (!isPasswordValid) throw new Error("INVALID_CREDENTIALS");

        const token = generateToken(user._id.toString(), user.email);
        return { user: toUserResponse(user), token };
    }

    static async getProfile(userId: string): Promise<IUserResponse> {
        const user = await User.findById(userId);
        if (!user) throw new Error("USER_NOT_FOUND");
        return toUserResponse(user);
    }

    static async updateProfile(
        userId: string,
        data: UpdateProfileDto,
        profileImagePath?: string
    ): Promise<IUserResponse> {
        const user = await User.findById(userId).select("+password");
        if (!user) throw new Error("USER_NOT_FOUND");

        if (data.name) user.name = data.name;

        if (data.email && data.email !== user.email) {
            const existingUser = await User.findOne({
                email: data.email,
                _id: { $ne: userId },
            });
            if (existingUser) throw new Error("EMAIL_EXISTS");
            user.email = data.email;
        }

        if (profileImagePath) {
            deleteProfileImageFile(user.profileImage);
            user.profileImage = profileImagePath;
        }

        if (data.currentPassword && data.newPassword) {
            const isPasswordValid = await bcrypt.compare(
                data.currentPassword,
                user.password
            );
            if (!isPasswordValid) throw new Error("INVALID_PASSWORD");
            user.password = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
        }

        await user.save();
        return toUserResponse(user);
    }

    static async getProfile(userId: string): Promise<IUserResponse> {
        const user = await User.findById(userId);

        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        return toUserResponse(user);
    }

    static async updateProfile(
        userId: string,
        data: UpdateProfileDto,
        profileImagePath?: string
    ): Promise<IUserResponse> {
        const user = await User.findById(userId).select("+password");

        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        if (data.name) {
            user.name = data.name;
        }

        if (data.email && data.email !== user.email) {
            const existingUser = await User.findOne({
                email: data.email,
                _id: { $ne: userId },
            });

            if (existingUser) {
                throw new Error("EMAIL_EXISTS");
            }

            user.email = data.email;
        }

        if (profileImagePath) {
            deleteProfileImageFile(user.profileImage);
            user.profileImage = profileImagePath;
        }

        if (data.currentPassword && data.newPassword) {
            const isPasswordValid = await bcrypt.compare(
                data.currentPassword,
                user.password
            );

            if (!isPasswordValid) {
                throw new Error("INVALID_PASSWORD");
            }

            user.password = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
        }

        await user.save();

        return toUserResponse(user);
    }
}
