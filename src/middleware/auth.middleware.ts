import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.config";
import { ApiResponseHelper } from "../utils/apihelper.util";

interface JwtPayload {
    userId: string;
    email: string;
}

export const authenticate = (
    req: Request,
    res: Response,
    next: NextFunction
): void | Response => {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
        return ApiResponseHelper.error(res, "Authentication required", 401);
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
        req.userId = decoded.userId;
        req.userEmail = decoded.email;
        next();
    } catch {
        return ApiResponseHelper.error(res, "Invalid or expired token", 401);
    }
};
