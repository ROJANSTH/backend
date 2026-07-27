import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { User } from "../schema/user.schema";
import {
    RegisterUserDto,
    LoginUserDto,
    UpdateProfileDto,
    ForgotPasswordDto,
    ResetPasswordDto,
} from "../dto/user.dto";
import { IAuthResponse, IUserResponse } from "../types/user.types";
import { env } from "../../../config/env.config";
import { EmailService } from "./email.service";

const SALT_ROUNDS = 10;
const RESET_CODE_TTL_MS = 10 * 60 * 1000;
const RESET_RESEND_DELAY_MS = 60 * 1000;
const RESET_MAX_ATTEMPTS = 5;

const resetCodeHash = (userId: string, code: string) =>
    createHmac("sha256", env.jwtSecret)
        .update(`${userId}:${code}`)
        .digest("hex");

const toUserResponse = (user: {
    _id: { toString(): string };
    name: string;
    email: string;
    profileImage?: string | null;
    role: string;
    status: string;
    createdAt: Date;
}): IUserResponse => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage ?? null,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
});

const generateToken = (userId: string, email: string, authVersion = 0): string => {
    return jwt.sign({ userId, email, authVersion }, env.jwtSecret, {
        expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
    });
};

const deleteProfileImageFile = (profileImage?: string | null): void => {
    if (!profileImage) return;
    const filename = path.basename(profileImage);
    const filePath = path.join(process.cwd(), "uploads", "profiles", filename);
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
};

export class UserService {
    static async requestPasswordReset(data: ForgotPasswordDto): Promise<void> {
        EmailService.ensureConfigured();
        const user = await User.findOne({ email: data.email }).select(
            "+passwordResetCodeHash +passwordResetExpiresAt +passwordResetRequestedAt +passwordResetAttempts"
        );

        // Return the same result for missing or suspended accounts to avoid
        // disclosing which email addresses are registered.
        if (!user || user.status === "suspended") return;

        const now = Date.now();
        if (
            user.passwordResetRequestedAt &&
            now - user.passwordResetRequestedAt.getTime() < RESET_RESEND_DELAY_MS
        ) {
            return;
        }

        const code = randomInt(100000, 1000000).toString();
        user.passwordResetCodeHash = resetCodeHash(user._id.toString(), code);
        user.passwordResetExpiresAt = new Date(now + RESET_CODE_TTL_MS);
        user.passwordResetRequestedAt = new Date(now);
        user.passwordResetAttempts = 0;
        await user.save();

        try {
            await EmailService.sendPasswordResetCode(user.email, user.name, code);
        } catch (error) {
            user.passwordResetCodeHash = null;
            user.passwordResetExpiresAt = null;
            user.passwordResetRequestedAt = null;
            user.passwordResetAttempts = 0;
            await user.save();
            console.error("Password reset email failed", error);
            throw new Error("EMAIL_DELIVERY_FAILED");
        }
    }

    static async resetPassword(data: ResetPasswordDto): Promise<void> {
        const user = await User.findOne({ email: data.email }).select(
            "+password +authVersion +passwordResetCodeHash +passwordResetExpiresAt +passwordResetRequestedAt +passwordResetAttempts"
        );
        if (
            !user ||
            !user.passwordResetCodeHash ||
            !user.passwordResetExpiresAt ||
            user.passwordResetExpiresAt.getTime() <= Date.now() ||
            (user.passwordResetAttempts ?? 0) >= RESET_MAX_ATTEMPTS
        ) {
            throw new Error("INVALID_RESET_CODE");
        }

        const expected = Buffer.from(user.passwordResetCodeHash, "hex");
        const supplied = Buffer.from(
            resetCodeHash(user._id.toString(), data.code),
            "hex"
        );
        const valid =
            expected.length === supplied.length &&
            timingSafeEqual(expected, supplied);

        if (!valid) {
            user.passwordResetAttempts = (user.passwordResetAttempts ?? 0) + 1;
            if (user.passwordResetAttempts >= RESET_MAX_ATTEMPTS) {
                user.passwordResetCodeHash = null;
                user.passwordResetExpiresAt = null;
            }
            await user.save();
            throw new Error("INVALID_RESET_CODE");
        }

        user.password = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
        user.authVersion = (user.authVersion ?? 0) + 1;
        user.passwordResetCodeHash = null;
        user.passwordResetExpiresAt = null;
        user.passwordResetRequestedAt = null;
        user.passwordResetAttempts = 0;
        await user.save();
    }

    static async register(data: RegisterUserDto): Promise<IAuthResponse> {
        const existingUser = await User.findOne({ email: data.email });
        if (existingUser) throw new Error("EMAIL_EXISTS");

        const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
        const user = await User.create({
            name: data.name,
            email: data.email,
            password: hashedPassword,
        });

        const token = generateToken(user._id.toString(), user.email, user.authVersion);
        return { user: toUserResponse(user), token };
    }

    static async login(data: LoginUserDto): Promise<IAuthResponse> {
        const user = await User.findOne({ email: data.email }).select("+password +authVersion");
        if (!user) throw new Error("INVALID_CREDENTIALS");
        if (user.status === "suspended") throw new Error("ACCOUNT_SUSPENDED");

        const isPasswordValid = await bcrypt.compare(data.password, user.password);
        if (!isPasswordValid) throw new Error("INVALID_CREDENTIALS");

        const token = generateToken(user._id.toString(), user.email, user.authVersion);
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

}
