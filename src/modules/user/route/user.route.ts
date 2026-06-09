import { Router } from "express";
import { UserController } from "../controller/user.controller";
import { registerUserDto, loginUserDto } from "../dto/user.dto";
import { validate } from "../../../middleware/validate.middleware";

const userRouter = Router();

userRouter.post(
    "/register",
    validate(registerUserDto),
    UserController.register
);

userRouter.post("/login", validate(loginUserDto), UserController.login);

export default userRouter;
