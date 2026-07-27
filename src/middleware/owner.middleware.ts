import { Request, Response, NextFunction } from "express";
import { User } from "../modules/user/schema/user.schema";
import { ApiResponseHelper } from "../utils/apihelper.util";

export async function authorizeOwner(req: Request, res: Response, next: NextFunction): Promise<void | Response> {
    const user = await User.findById(req.userId);
    if (!user) return ApiResponseHelper.error(res, "User not found", 404);
    if (!["owner", "admin"].includes(user.role)) return ApiResponseHelper.error(res, "Hostel owner access only", 403);
    next();
}
