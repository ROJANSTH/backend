import { z } from "zod";

export const adminCreateUserDto = z.object({
    name: z
        .string()
        .min(2, "Name must be at least 2 characters")
        .max(50, "Name must not exceed 50 characters"),
    email: z.string().email("Please provide a valid email address"),
    password: z
        .string()
        .min(6, "Password must be at least 6 characters")
        .max(100, "Password must not exceed 100 characters"),
    role: z.enum(["user", "owner", "admin"]).default("user"),
    status: z.enum(["active", "suspended"]).default("active"),
});

export const adminUpdateUserDto = z.object({
    name: z
        .string()
        .min(2, "Name must be at least 2 characters")
        .max(50, "Name must not exceed 50 characters")
        .optional(),
    email: z.string().email("Please provide a valid email address").optional(),
    password: z.string().min(6, "Password must be at least 6 characters").max(100).optional(),
    role: z.enum(["user", "owner", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
});

export type AdminCreateUserDto = z.infer<typeof adminCreateUserDto>;
export type AdminUpdateUserDto = z.infer<typeof adminUpdateUserDto>;
