import bcrypt from "bcryptjs";
import { User } from "../../../user/schema/user.schema";
import { AdminCreateUserDto, AdminUpdateUserDto } from "../dto/user.dto";
import { IAdminUserResponse } from "../types/user.types";
import { PaginationMeta } from "../../../../utils/apihelper.util";

const SALT_ROUNDS = 10;

const toResponse = (user: {
    _id: { toString(): string };
    name: string;
    email: string;
    role: string;
    profileImage?: string | null;
    createdAt: Date;
    updatedAt: Date;
}): IAdminUserResponse => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    profileImage: user.profileImage ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
});

export class AdminUserService {
    static async list(
        page: number,
        limit: number,
        search?: string
    ): Promise<{ data: IAdminUserResponse[]; meta: PaginationMeta }> {
        const query: Record<string, unknown> = {};

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } },
            ];
        }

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
        const user = await User.findById(id);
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
        });

        return toResponse(user);
    }

    static async update(
        id: string,
        data: AdminUpdateUserDto
    ): Promise<IAdminUserResponse> {
        const user = await User.findById(id);
        if (!user) throw new Error("USER_NOT_FOUND");

        if (data.email && data.email !== user.email) {
            const existing = await User.findOne({
                email: data.email,
                _id: { $ne: id },
            });
            if (existing) throw new Error("EMAIL_EXISTS");
        }

        if (data.name) user.name = data.name;
        if (data.email) user.email = data.email;
        if (data.role) user.role = data.role;

        await user.save();
        return toResponse(user);
    }

    static async delete(id: string): Promise<void> {
        const user = await User.findByIdAndDelete(id);
        if (!user) throw new Error("USER_NOT_FOUND");
    }
}
