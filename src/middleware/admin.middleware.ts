import { Request, Response, NextFunction } from "express";
import { User } from "../modules/user/schema/user.schema";
import { ApiResponseHelper } from "../utils/apihelper.util";

export const authorizeAdmin = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void | Response> => {
    try {
        const user = await User.findById(req.userId);

        if (!user) {
            return ApiResponseHelper.error(res, "User not found", 404);
        }

        if (user.role !== "admin") {
            return ApiResponseHelper.error(res, "Admin access only", 403);
        }

        next();
    } catch {
        return ApiResponseHelper.error(res, "Authorization failed", 500);
    }
};
