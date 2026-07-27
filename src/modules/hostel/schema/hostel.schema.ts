import { Schema, model } from "mongoose";

const hostelSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true, index: true },
        address: { type: String, required: true, trim: true },
        description: { type: String, required: true, trim: true },
        pricePerNight: { type: Number, required: true, min: 0 },
        totalBeds: { type: Number, required: true, min: 1 },
        availableBeds: { type: Number, required: true, min: 0 },
        roomTypes: [{ type: String, enum: ["mixed-dorm", "female-dorm", "male-dorm", "private"] }],
        genderPolicy: { type: String, enum: ["mixed", "female-only", "male-only"], default: "mixed" },
        amenities: [{ type: String, trim: true }],
        images: [{ type: String, trim: true }],
        rating: { type: Number, default: 0, min: 0, max: 5 },
        reviewCount: { type: Number, default: 0, min: 0 },
        featured: { type: Boolean, default: false },
        active: { type: Boolean, default: true },
        moderationStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "approved", index: true },
        rejectionReason: { type: String, default: null },
        owner: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    },
    { timestamps: true }
);

hostelSchema.index({ name: "text", city: "text", address: "text" });
export const Hostel = model("Hostel", hostelSchema);
