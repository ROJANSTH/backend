import { env } from "../../../config/env.config";
import { Booking } from "../../hostel/schema/engagement.schema";

interface KhaltiInitiation {
    pidx: string;
    payment_url: string;
    expires_at: string;
    expires_in: number;
}

interface KhaltiLookup {
    pidx: string;
    total_amount: number;
    status: string;
    transaction_id: string | null;
    refunded: boolean;
}

const khaltiUrl = (path: string) =>
    `${env.khaltiBaseUrl.replace(/\/+$/, "")}${path}`;

async function khaltiRequest<T>(path: string, body: object): Promise<T> {
    if (!env.khaltiSecretKey) throw new Error("KHALTI_NOT_CONFIGURED");

    const response = await fetch(khaltiUrl(path), {
        method: "POST",
        headers: {
            Authorization: `Key ${env.khaltiSecretKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null) as T | null;

    if (!response.ok || !payload) {
        console.error("Khalti request failed", response.status, payload);
        throw new Error("KHALTI_REQUEST_FAILED");
    }
    return payload;
}

const bookingAmountInPaisa = (totalPrice: number) =>
    Math.round(totalPrice * 100);

export class KhaltiService {
    static async initiate(bookingId: string, userId: string) {
        const booking = await Booking.findOne({
            _id: bookingId,
            user: userId,
        })
            .select("+khaltiPidx")
            .populate("hostel", "name")
            .populate("user", "name email");

        if (!booking) throw new Error("BOOKING_NOT_FOUND");
        if (booking.status === "cancelled") throw new Error("BOOKING_CANCELLED");
        if (booking.paymentStatus === "paid") throw new Error("ALREADY_PAID");
        if (booking.paymentMethod !== "khalti") {
            throw new Error("INVALID_PAYMENT_METHOD");
        }

        const hostel = booking.hostel as unknown as { name?: string };
        const user = booking.user as unknown as { name?: string; email?: string };
        const result = await khaltiRequest<KhaltiInitiation>(
            "/epayment/initiate/",
            {
                return_url: `${env.clientUrl}/payments/khalti/callback?bookingId=${booking._id}`,
                website_url: env.clientUrl,
                amount: bookingAmountInPaisa(booking.totalPrice),
                purchase_order_id: String(booking._id),
                purchase_order_name: (hostel?.name || "Hostel booking").slice(0, 100),
                customer_info: {
                    name: user?.name || "Hostel Finder customer",
                    email: user?.email,
                },
            }
        );

        booking.khaltiPidx = result.pidx;
        booking.paymentStatus = "pending";
        await booking.save();
        return result;
    }

    static async verify(bookingId: string, userId: string, pidx: string) {
        const booking = await Booking.findOne({
            _id: bookingId,
            user: userId,
        }).select("+khaltiPidx");

        if (!booking) throw new Error("BOOKING_NOT_FOUND");
        if (booking.status === "cancelled") throw new Error("BOOKING_CANCELLED");
        if (booking.paymentMethod !== "khalti") {
            throw new Error("INVALID_PAYMENT_METHOD");
        }
        if (!booking.khaltiPidx || booking.khaltiPidx !== pidx) {
            throw new Error("PAYMENT_REFERENCE_MISMATCH");
        }
        if (booking.paymentStatus === "paid") return booking;

        const lookup = await khaltiRequest<KhaltiLookup>(
            "/epayment/lookup/",
            { pidx }
        );
        const expectedAmount = bookingAmountInPaisa(booking.totalPrice);

        if (lookup.total_amount !== expectedAmount) {
            throw new Error("PAYMENT_AMOUNT_MISMATCH");
        }
        if (lookup.status !== "Completed" || !lookup.transaction_id) {
            if (lookup.status === "Refunded") booking.paymentStatus = "refunded";
            await booking.save();
            throw new Error("PAYMENT_NOT_COMPLETED");
        }

        booking.paymentStatus = "paid";
        booking.transactionId = lookup.transaction_id;
        booking.paymentAmount = lookup.total_amount / 100;
        booking.paymentTimestamp = new Date();
        await booking.save();
        return booking;
    }
}
