import nodemailer from "nodemailer";
import { env } from "../../../config/env.config";

const isConfigured = () =>
    Boolean(
        env.smtpHost &&
        env.smtpPort &&
        env.smtpUser &&
        env.smtpPass &&
        env.smtpFrom
    );

const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
    },
    disableFileAccess: true,
    disableUrlAccess: true,
});

export class EmailService {
    static ensureConfigured(): void {
        if (!isConfigured()) throw new Error("EMAIL_NOT_CONFIGURED");
    }

    static async sendPasswordResetCode(
        recipient: string,
        name: string,
        code: string
    ): Promise<void> {
        this.ensureConfigured();
        await transporter.sendMail({
            from: env.smtpFrom,
            to: recipient,
            subject: "Your Hostel Finder password reset code",
            text: [
                `Hello ${name},`,
                "",
                `Your Hostel Finder password reset code is: ${code}`,
                "",
                "This code expires in 10 minutes. If you did not request this reset, you can ignore this email.",
            ].join("\n"),
            html: `
                <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#18181b">
                    <h2>Reset your Hostel Finder password</h2>
                    <p>Hello ${escapeHtml(name)},</p>
                    <p>Use this one-time code to reset your password:</p>
                    <p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#4f46e5">${code}</p>
                    <p>This code expires in 10 minutes. If you did not request this reset, you can ignore this email.</p>
                </div>
            `,
        });
    }
}

function escapeHtml(value: string): string {
    return value.replace(
        /[&<>"']/g,
        (character) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;",
            })[character]!
    );
}
