import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.config";
import { ApiResponseHelper } from "../utils/apihelper.util";
import { User } from "../modules/user/schema/user.schema";

interface JwtPayload {
    userId: string;
    email: string;
    authVersion?: number;
}

export const authenticate = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void | Response> => {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
        return ApiResponseHelper.error(res, "Authentication required", 401);
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
        const user = await User.findById(decoded.userId).select("status role +authVersion");
        if (!user) return ApiResponseHelper.error(res, "Account not found", 401);
        if (user.status === "suspended") return ApiResponseHelper.error(res, "Account suspended. Contact support.", 403);
        if ((decoded.authVersion ?? 0) !== (user.authVersion ?? 0)) {
            return ApiResponseHelper.error(res, "Your session has been revoked. Please log in again.", 401);
        }
        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        req.userRole = user.role;
        next();
    } catch {
        return ApiResponseHelper.error(res, "Invalid or expired token", 401);
    }
};
