import { Router } from "express";
import userRouter from "../modules/user/route/user.route";

const router = Router();

router.use("/auth", userRouter);

export default router;
