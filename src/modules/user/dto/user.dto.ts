import { z } from "zod";

export const registerUserDto = z.object({
    name: z
        .string()
        .min(2, "Name must be at least 2 characters")
        .max(50, "Name must not exceed 50 characters"),
    email: z.string().email("Please provide a valid email address"),
    password: z
        .string()
        .min(6, "Password must be at least 6 characters")
        .max(100, "Password must not exceed 100 characters"),
});

export const loginUserDto = z.object({
    email: z.string().email("Please provide a valid email address"),
    password: z.string().min(1, "Password is required"),
});

export const updateProfileDto = z
    .object({
        name: z
            .string()
            .min(2, "Name must be at least 2 characters")
            .max(50, "Name must not exceed 50 characters")
            .optional(),
        email: z
            .string()
            .email("Please provide a valid email address")
            .optional(),
        currentPassword: z.string().min(1).optional(),
        newPassword: z
            .string()
            .min(6, "New password must be at least 6 characters")
            .max(100, "New password must not exceed 100 characters")
            .optional(),
    })
    .refine(
        (data) => {
            const hasCurrent = Boolean(data.currentPassword);
            const hasNew = Boolean(data.newPassword);
            if (hasCurrent || hasNew) {
                return hasCurrent && hasNew;
            }
            return true;
        },
        {
            message:
                "Both current password and new password are required to change password",
            path: ["newPassword"],
        }
    );

export type RegisterUserDto = z.infer<typeof registerUserDto>;
export type LoginUserDto = z.infer<typeof loginUserDto>;
export type UpdateProfileDto = z.infer<typeof updateProfileDto>;
