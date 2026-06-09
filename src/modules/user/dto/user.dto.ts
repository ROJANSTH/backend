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

export type RegisterUserDto = z.infer<typeof registerUserDto>;
export type LoginUserDto = z.infer<typeof loginUserDto>;
