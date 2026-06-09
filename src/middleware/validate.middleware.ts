import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";
import { ApiResponseHelper } from "../utils/apihelper.util";

export const validate =
    (schema: ZodSchema) =>
    (req: Request, res: Response, next: NextFunction): void => {
        const result = schema.safeParse(req.body);

        if (!result.success) {
            const message = result.error.issues
                .map((issue) => issue.message)
                .join(", ");
            ApiResponseHelper.error(res, message, 400);
            return;
        }

        req.body = result.data;
        next();
    };
