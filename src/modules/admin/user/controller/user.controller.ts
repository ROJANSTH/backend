import { Request, Response } from "express";
import { AdminUserService } from "../service/user.service";
import { adminCreateUserDto, adminUpdateUserDto } from "../dto/user.dto";
import { ApiResponseHelper } from "../../../../utils/apihelper.util";
import { logAdminAction } from "../../audit/audit.schema";

export class AdminUserController {
    static async list(req: Request, res: Response): Promise<Response> {
        try {
            const page = Math.max(1, parseInt(req.query.page as string) || 1);
            const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
            const search = (req.query.search as string) || undefined;
            const role = (req.query.role as string) || undefined;
            const status = (req.query.status as string) || undefined;

            const { data, meta } = await AdminUserService.list(page, limit, search, role, status);

            return ApiResponseHelper.success(
                res,
                data,
                "Users retrieved successfully",
                200,
                meta
            );
        } catch {
            return ApiResponseHelper.error(res, "Failed to retrieve users", 500);
        }
    }

    static async getById(req: Request<{ id: string }>, res: Response): Promise<Response> {
        try {
            const user = await AdminUserService.getById(req.params.id);
            return ApiResponseHelper.success(res, user, "User retrieved successfully");
        } catch (error) {
            if (error instanceof Error && error.message === "USER_NOT_FOUND") {
                return ApiResponseHelper.error(res, "User not found", 404);
            }
            return ApiResponseHelper.error(res, "Failed to retrieve user", 500);
        }
    }

    static async create(req: Request, res: Response): Promise<Response> {
        try {
            const validation = adminCreateUserDto.safeParse(req.body);
            if (!validation.success) {
                const message = validation.error.issues
                    .map((issue) => issue.message)
                    .join(", ");
                return ApiResponseHelper.error(res, message, 400);
            }

            const user = await AdminUserService.create(validation.data);
            await logAdminAction(req.userId, "user.create", "user", user.id, { role: user.role });
            return ApiResponseHelper.success(res, user, "User created successfully", 201);
        } catch (error) {
            if (error instanceof Error && error.message === "EMAIL_EXISTS") {
                return ApiResponseHelper.error(
                    res,
                    "An account with this email already exists",
                    409
                );
            }
            return ApiResponseHelper.error(res, "Failed to create user", 500);
        }
    }

    static async update(req: Request<{ id: string }>, res: Response): Promise<Response> {
        try {
            const validation = adminUpdateUserDto.safeParse(req.body);
            if (!validation.success) {
                const message = validation.error.issues
                    .map((issue) => issue.message)
                    .join(", ");
                return ApiResponseHelper.error(res, message, 400);
            }

            const user = await AdminUserService.update(req.params.id, validation.data, req.userId!);
            const { password, ...safeChanges } = validation.data;
            await logAdminAction(req.userId, "user.update", "user", user.id, {
                ...safeChanges,
                ...(password ? { passwordReset: true } : {}),
            });
            return ApiResponseHelper.success(res, user, "User updated successfully");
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
                if (error.message === "SELF_ADMIN_CHANGE") {
                    return ApiResponseHelper.error(res, "You cannot remove your own administrator access", 409);
                }
                if (error.message === "LAST_ADMIN") {
                    return ApiResponseHelper.error(res, "The last active administrator cannot be demoted or suspended", 409);
                }
            }
            return ApiResponseHelper.error(res, "Failed to update user", 500);
        }
    }

    static async delete(req: Request<{ id: string }>, res: Response): Promise<Response> {
        try {
            await AdminUserService.delete(req.params.id, req.userId!);
            await logAdminAction(req.userId, "user.suspend", "user", req.params.id);
            return ApiResponseHelper.success(res, null, "User suspended successfully");
        } catch (error) {
            if (error instanceof Error) {
                if (error.message === "USER_NOT_FOUND") return ApiResponseHelper.error(res, "User not found", 404);
                if (error.message === "SELF_DELETE") return ApiResponseHelper.error(res, "You cannot suspend your own account", 409);
                if (error.message === "LAST_ADMIN") return ApiResponseHelper.error(res, "The last active administrator cannot be suspended", 409);
            }
            return ApiResponseHelper.error(res, "Failed to delete user", 500);
        }
    }
}
