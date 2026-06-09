import { Request, Response } from "express";
import { UserService } from "../service/user.service";
import { ApiResponseHelper } from "../../../utils/apihelper.util";

export class UserController {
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
            return ApiResponseHelper.error(
                res,
                "Login failed. Please try again.",
                500
            );
        }
    }
}
