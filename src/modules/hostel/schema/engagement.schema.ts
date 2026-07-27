import { Schema, model } from "mongoose";

const savedHostelSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
    },
    { timestamps: true }
);
savedHostelSchema.index({ user: 1, hostel: 1 }, { unique: true });

const bookingSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
        checkIn: { type: Date, required: true },
        checkOut: { type: Date, required: true },
        guests: { type: Number, required: true, min: 1 },
        totalPrice: { type: Number, required: true, min: 0 },
        paymentMethod: { type: String, enum: ["cash", "esewa", "khalti"], default: "cash" },
        paymentStatus: { type: String, enum: ["unpaid", "pending", "paid", "refunded"], default: "unpaid" },
        transactionId: { type: String, default: null, trim: true },
        paymentAmount: { type: Number, default: null, min: 0 },
        paymentTimestamp: { type: Date, default: null },
        khaltiPidx: { type: String, default: null, trim: true, select: false },
        status: {
            type: String,
            enum: ["pending", "confirmed", "cancelled", "completed"],
            default: "confirmed",
        },
    },
    { timestamps: true }
);

const reviewSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        hostel: { type: Schema.Types.ObjectId, ref: "Hostel", required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, required: true, trim: true },
    },
    { timestamps: true }
);
reviewSchema.index({ user: 1, hostel: 1 }, { unique: true });

export const SavedHostel = model("SavedHostel", savedHostelSchema);
export const Booking = model("Booking", bookingSchema);
export const Review = model("Review", reviewSchema);
