import { Request, Response } from "express";
import { UserService } from "../service/user.service";
import { updateProfileDto } from "../dto/user.dto";
import { ApiResponseHelper } from "../../../utils/apihelper.util";

export class UserController {
    static async forgotPassword(req: Request, res: Response): Promise<Response> {
        try {
            await UserService.requestPasswordReset(req.body);
            return ApiResponseHelper.success(
                res,
                null,
                "If an active account exists for that email, a reset code has been sent."
            );
        } catch (error) {
            if (error instanceof Error && error.message === "EMAIL_NOT_CONFIGURED") {
                return ApiResponseHelper.error(
                    res,
                    "Password reset email is not configured. Contact support.",
                    503
                );
            }
            return ApiResponseHelper.error(
                res,
                "The reset email could not be sent. Please try again later.",
                503
            );
        }
    }

    static async resetPassword(req: Request, res: Response): Promise<Response> {
        try {
            await UserService.resetPassword(req.body);
            return ApiResponseHelper.success(
                res,
                null,
                "Password reset successfully. You can now sign in."
            );
        } catch (error) {
            if (error instanceof Error && error.message === "INVALID_RESET_CODE") {
                return ApiResponseHelper.error(
                    res,
                    "The reset code is invalid, expired, or has too many failed attempts.",
                    400
                );
            }
            return ApiResponseHelper.error(res, "Password reset failed.", 500);
        }
    }

    static async register(req: Request, res: Response): Promise<Response> {
        try {
            const result = await UserService.register(req.body);
            return ApiResponseHelper.success(
                res,
                result,
                "User registered successfully",
                201
            );
        } catch (error) {
            if (error instanceof Error && error.message === "EMAIL_EXISTS") {
                return ApiResponseHelper.error(
                    res,
                    "An account with this email already exists",
                    409
                );
            }
            return ApiResponseHelper.error(
                res,
                "Registration failed. Please try again.",
                500
            );
        }
    }

    static async login(req: Request, res: Response): Promise<Response> {
        try {
            const result = await UserService.login(req.body);
            return ApiResponseHelper.success(
                res,
                result,
                "Login successful"
            );
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "INVALID_CREDENTIALS"
            ) {
                return ApiResponseHelper.error(
                    res,
                    "Invalid email or password",
                    401
                );
            }
            if (error instanceof Error && error.message === "ACCOUNT_SUSPENDED") {
                return ApiResponseHelper.error(res, "This account has been suspended", 403);
            }
            return ApiResponseHelper.error(
                res,
                "Login failed. Please try again.",
                500
            );
        }
    }

    static async whoami(req: Request, res: Response): Promise<Response> {
        try {
            const user = await UserService.getProfile(req.userId!);
            return ApiResponseHelper.success(
                res,
                user,
                "User profile fetched successfully"
            );
        } catch (error) {
            if (
                error instanceof Error &&
                error.message === "USER_NOT_FOUND"
            ) {
                return ApiResponseHelper.error(res, "User not found", 404);
            }
            return ApiResponseHelper.error(
                res,
                "Failed to fetch user profile",
                500
            );
        }
    }

    static async updateProfile(req: Request, res: Response): Promise<Response> {
        try {
            const validation = updateProfileDto.safeParse(req.body);

            if (!validation.success) {
                const message = validation.error.issues
                    .map((issue) => issue.message)
                    .join(", ");
                return ApiResponseHelper.error(res, message, 400);
            }

            const profileImagePath = req.file
                ? `/uploads/profiles/${req.file.filename}`
                : undefined;

            const user = await UserService.updateProfile(
                req.userId!,
                validation.data,
                profileImagePath
            );

            return ApiResponseHelper.success(
                res,
                user,
                "Profile updated successfully"
            );
        } catch (error) {
            if (error instanceof Error) {
                if (error.message === "USER_NOT_FOUND") {
                    return ApiResponseHelper.error(res, "User not found", 404);
                }
                if (error.message === "EMAIL_EXISTS") {
                    return ApiResponseHelper.error(
                        res,
                        "An account with this email already exists",
                        409
                    );
                }
                if (error.message === "INVALID_PASSWORD") {
                    return ApiResponseHelper.error(
                        res,
                        "Current password is incorrect",
                        401
                    );
                }
            }
            return ApiResponseHelper.error(
                res,
                "Profile update failed. Please try again.",
                500
            );
        }
    }
}
