import { test, expect } from "@jest/globals";
import {
    forgotPasswordDto,
    loginUserDto,
    registerUserDto,
    resetPasswordDto,
    updateProfileDto,
} from "../../../src/modules/user/dto/user.dto";

const validRegistration = {
    name: "Test User",
    email: "test@example.com",
    password: "secret123",
};

test("registration accepts a valid user", () => {
    expect(registerUserDto.safeParse(validRegistration).success).toBe(true);
});

test("registration rejects a one-character name", () => {
    const result = registerUserDto.safeParse({ ...validRegistration, name: "A" });
    expect(result.success).toBe(false);
});

test("registration rejects an invalid email", () => {
    const result = registerUserDto.safeParse({ ...validRegistration, email: "invalid" });
    expect(result.success).toBe(false);
});

test("registration rejects a short password", () => {
    const result = registerUserDto.safeParse({ ...validRegistration, password: "12345" });
    expect(result.success).toBe(false);
});

test("login accepts valid credentials", () => {
    expect(
        loginUserDto.safeParse({
            email: validRegistration.email,
            password: validRegistration.password,
        }).success
    ).toBe(true);
});

test("login rejects an empty password", () => {
    expect(
        loginUserDto.safeParse({ email: validRegistration.email, password: "" }).success
    ).toBe(false);
});

test("forgot-password normalizes email casing and whitespace", () => {
    const result = forgotPasswordDto.parse({ email: "  TEST@EXAMPLE.COM " });
    expect(result.email).toBe("test@example.com");
});

test("forgot-password rejects a malformed email", () => {
    expect(forgotPasswordDto.safeParse({ email: "test@" }).success).toBe(false);
});

test("password reset accepts a six-digit code", () => {
    expect(
        resetPasswordDto.safeParse({
            email: validRegistration.email,
            code: "123456",
            newPassword: "newsecret",
        }).success
    ).toBe(true);
});

test("password reset rejects a nonnumeric code", () => {
    expect(
        resetPasswordDto.safeParse({
            email: validRegistration.email,
            code: "12AB56",
            newPassword: "newsecret",
        }).success
    ).toBe(false);
});

test("password reset rejects a code with the wrong length", () => {
    expect(
        resetPasswordDto.safeParse({
            email: validRegistration.email,
            code: "12345",
            newPassword: "newsecret",
        }).success
    ).toBe(false);
});

test("profile update accepts a name-only change", () => {
    expect(updateProfileDto.safeParse({ name: "Updated User" }).success).toBe(true);
});

test("profile update accepts both password fields", () => {
    expect(
        updateProfileDto.safeParse({
            currentPassword: "oldsecret",
            newPassword: "newsecret",
        }).success
    ).toBe(true);
});

test("profile update rejects a new password without the current password", () => {
    const result = updateProfileDto.safeParse({ newPassword: "newsecret" });
    expect(result.success).toBe(false);
});

test("profile update rejects a current password without a new password", () => {
    const result = updateProfileDto.safeParse({ currentPassword: "oldsecret" });
    expect(result.success).toBe(false);
});
