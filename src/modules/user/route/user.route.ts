import { Router, Request, Response, NextFunction } from "express";
import { UserController } from "../controller/user.controller";
import {
    registerUserDto,
    loginUserDto,
    forgotPasswordDto,
    resetPasswordDto,
} from "../dto/user.dto";
import { validate } from "../../../middleware/validate.middleware";
import { authenticate } from "../../../middleware/auth.middleware";
import { uploadProfileImage } from "../../../middleware/upload.middleware";
import { ApiResponseHelper } from "../../../utils/apihelper.util";

const userRouter = Router();

const handleUpload = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    uploadProfileImage(req, res, (error) => {
        if (error instanceof Error) {
            ApiResponseHelper.error(res, error.message, 400);
            return;
        }
        next();
    });
};

userRouter.post(
    "/register",
    validate(registerUserDto),
    UserController.register
);

userRouter.post("/login", validate(loginUserDto), UserController.login);
userRouter.post(
    "/forgot-password",
    validate(forgotPasswordDto),
    UserController.forgotPassword
);
userRouter.post(
    "/reset-password",
    validate(resetPasswordDto),
    UserController.resetPassword
);

userRouter.get("/whoami", authenticate, UserController.whoami);

userRouter.put(
    "/update",
    authenticate,
    handleUpload,
    UserController.updateProfile
);

export default userRouter;
