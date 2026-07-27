import { Schema, model } from "mongoose";

const notificationSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["booking", "payment", "system"], default: "system" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    href: { type: String, default: null },
    read: { type: Boolean, default: false, index: true },
}, { timestamps: true });

export const Notification = model("Notification", notificationSchema);

const announcementSchema = new Schema({
    sentBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    href: { type: String, default: null },
    audience: { type: String, enum: ["all", "user", "owner"], default: "all" },
    recipients: { type: Number, required: true, min: 0 },
}, { timestamps: true });

export const Announcement = model("Announcement", announcementSchema);
