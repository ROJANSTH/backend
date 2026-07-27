import { Schema, model } from "mongoose";
const auditSchema = new Schema({
    admin: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String, default: null },
    details: { type: Schema.Types.Mixed, default: {} },
}, { timestamps: true });
export const AuditLog = model("AuditLog", auditSchema);
export async function logAdminAction(admin:string|undefined,action:string,entityType:string,entityId?:unknown,details:Record<string,unknown>={}){if(admin)await AuditLog.create({admin,action,entityType,entityId:entityId?String(entityId):null,details});}
