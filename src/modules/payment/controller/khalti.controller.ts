import { Request, Response } from "express";
import { z } from "zod";
import { ApiResponseHelper } from "../../../utils/apihelper.util";
import { KhaltiService } from "../service/khalti.service";

const verificationInput = z.object({ pidx: z.string().trim().min(1) });

const messages: Record<string, [string, number]> = {
    BOOKING_NOT_FOUND: ["Booking not found", 404],
    BOOKING_CANCELLED: ["A cancelled booking cannot be paid", 409],
    ALREADY_PAID: ["This booking is already paid", 409],
    INVALID_PAYMENT_METHOD: ["This booking was not created with Khalti", 409],
    KHALTI_NOT_CONFIGURED: ["Khalti is not configured on the server", 503],
    KHALTI_REQUEST_FAILED: ["Khalti could not process the request", 502],
    PAYMENT_REFERENCE_MISMATCH: ["The Khalti payment reference is invalid", 400],
    PAYMENT_AMOUNT_MISMATCH: ["The verified payment amount does not match the booking", 409],
    PAYMENT_NOT_COMPLETED: ["The Khalti payment is not completed", 409],
};

export class KhaltiController {
    static async initiate(req: Request, res: Response): Promise<Response> {
        try {
            const payment = await KhaltiService.initiate(
                String(req.params.bookingId),
                req.userId!
            );
            return ApiResponseHelper.success(
                res,
                payment,
                "Khalti payment initiated"
            );
        } catch (error) {
            const code = error instanceof Error ? error.message : "";
            const [message, status] = messages[code] ?? ["Khalti payment could not be initiated", 500];
            return ApiResponseHelper.error(res, message, status);
        }
    }

    static async verify(req: Request, res: Response): Promise<Response> {
        const parsed = verificationInput.safeParse(req.body);
        if (!parsed.success) {
            return ApiResponseHelper.error(res, "A valid Khalti payment reference is required", 400);
        }
        try {
            const booking = await KhaltiService.verify(
                String(req.params.bookingId),
                req.userId!,
                parsed.data.pidx
            );
            return ApiResponseHelper.success(res, booking, "Khalti payment verified");
        } catch (error) {
            const code = error instanceof Error ? error.message : "";
            const [message, status] = messages[code] ?? ["Khalti payment could not be verified", 500];
            return ApiResponseHelper.error(res, message, status);
        }
    }
}
