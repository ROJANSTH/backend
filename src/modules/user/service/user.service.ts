import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../schema/user.schema";
import { RegisterUserDto, LoginUserDto } from "../dto/user.dto";
import { IAuthResponse, IUserResponse } from "../types/user.types";
import { env } from "../../../config/env.config";

const SALT_ROUNDS = 10;

const toUserResponse = (user: {
    _id: { toString(): string };
    name: string;
    email: string;
    createdAt: Date;
}): IUserResponse => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
});

const generateToken = (userId: string, email: string): string => {
    return jwt.sign({ userId, email }, env.jwtSecret, {
        expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
    });
};

export class UserService {
    static async register(data: RegisterUserDto): Promise<IAuthResponse> {
        const existingUser = await User.findOne({ email: data.email });
        if (existingUser) {
            throw new Error("EMAIL_EXISTS");
        }

        const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

        const user = await User.create({
            name: data.name,
            email: data.email,
            password: hashedPassword,
        });

        const token = generateToken(user._id.toString(), user.email);

        return {
            user: toUserResponse(user),
            token,
        };
    }

    static async login(data: LoginUserDto): Promise<IAuthResponse> {
        const user = await User.findOne({ email: data.email }).select(
            "+password"
        );

        if (!user) {
            throw new Error("INVALID_CREDENTIALS");
        }

        const isPasswordValid = await bcrypt.compare(
            data.password,
            user.password
        );

        if (!isPasswordValid) {
            throw new Error("INVALID_CREDENTIALS");
        }

        const token = generateToken(user._id.toString(), user.email);

        return {
            user: toUserResponse(user),
            token,
        };
    }
}
