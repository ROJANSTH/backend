import bcrypt from "bcryptjs";
import { User } from "../../../user/schema/user.schema";
import { AdminCreateUserDto, AdminUpdateUserDto } from "../dto/user.dto";
import { IAdminUserResponse } from "../types/user.types";
import { PaginationMeta } from "../../../../utils/apihelper.util";
import { Types } from "mongoose";

const SALT_ROUNDS = 10;

const toResponse = (user: {
    _id: { toString(): string };
    name: string;
    email: string;
    role: string;
    status: string;
    profileImage?: string | null;
    createdAt: Date;
    updatedAt: Date;
}): IAdminUserResponse => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status || "active",
    profileImage: user.profileImage ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});

export class AdminUserService {
    static async list(
        page: number,
        limit: number,
        search?: string,
        role?: string,
        status?: string
    ): Promise<{ data: IAdminUserResponse[]; meta: PaginationMeta }> {
        const query: Record<string, unknown> = {};

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }
        if (role) query.role = role;
        if (status === "active") query.status = { $ne: "suspended" };
        else if (status) query.status = status;

        const total = await User.countDocuments(query);
        const users = await User.find(query)
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({ createdAt: -1 });

        return {
            data: users.map(toResponse),
            meta: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    static async getById(id: string): Promise<IAdminUserResponse> {
        if (!Types.ObjectId.isValid(id)) throw new Error("USER_NOT_FOUND");
        const user = await User.findById(id).select("+authVersion");
        if (!user) throw new Error("USER_NOT_FOUND");
        return toResponse(user);
    }

    static async create(data: AdminCreateUserDto): Promise<IAdminUserResponse> {
        const existing = await User.findOne({ email: data.email });
        if (existing) throw new Error("EMAIL_EXISTS");

        const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
        const user = await User.create({
            name: data.name,
            email: data.email,
            password: hashedPassword,
            role: data.role || "user",
            status: data.status || "active",
        });

        return toResponse(user);
    }

    static async update(
        id: string,
        data: AdminUpdateUserDto,
        actorId: string
    ): Promise<IAdminUserResponse> {
        if (!Types.ObjectId.isValid(id)) throw new Error("USER_NOT_FOUND");
        const user = await User.findById(id).select("+authVersion");
        if (!user) throw new Error("USER_NOT_FOUND");

        const removesAdminAccess =
            user.role === "admin" &&
            (data.role && data.role !== "admin" || data.status === "suspended");
        if (id === actorId && removesAdminAccess) throw new Error("SELF_ADMIN_CHANGE");
        if (
            removesAdminAccess &&
            await User.countDocuments({ role: "admin", status: { $ne: "suspended" } }) <= 1
        ) {
            throw new Error("LAST_ADMIN");
        }

        if (data.email && data.email !== user.email) {
            const existing = await User.findOne({
                email: data.email,
                _id: { $ne: id },
            });
            if (existing) throw new Error("EMAIL_EXISTS");
        }

        if (data.name) user.name = data.name;
        if (data.email) user.email = data.email;
        const revokeSessions = Boolean(
            data.password ||
            (data.status === "suspended" && user.status !== "suspended")
        );
        if (data.password) user.password = await bcrypt.hash(data.password, SALT_ROUNDS);
        if (revokeSessions) user.authVersion = (user.authVersion ?? 0) + 1;
        if (data.role) user.role = data.role;
        if (data.status) user.status = data.status;

        await user.save();
        return toResponse(user);
    }

    static async delete(id: string, actorId: string): Promise<void> {
        if (id === actorId) throw new Error("SELF_DELETE");
        if (!Types.ObjectId.isValid(id)) throw new Error("USER_NOT_FOUND");
        const user = await User.findById(id).select("+authVersion");
        if (!user) throw new Error("USER_NOT_FOUND");
        if (user.role === "admin" && await User.countDocuments({ role: "admin", status: { $ne: "suspended" } }) <= 1) throw new Error("LAST_ADMIN");
        user.status = "suspended";
        user.authVersion = (user.authVersion ?? 0) + 1;
        await user.save();
    }
}
