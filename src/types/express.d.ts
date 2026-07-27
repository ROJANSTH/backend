import { IUserResponse } from "../modules/user/types/user.types";

declare global {
    namespace Express {
        interface Request {
            userId?: string;
            userEmail?: string;
            userRole?: string;
        }
    }
}

export {};
