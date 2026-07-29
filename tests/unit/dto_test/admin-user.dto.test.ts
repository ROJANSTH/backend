import { test, expect } from "@jest/globals";
import {
    adminCreateUserDto,
    adminUpdateUserDto,
} from "../../../src/modules/admin/user/dto/user.dto";

const validAdminUser = {
    name: "Managed User",
    email: "managed@example.com",
    password: "secret123",
};

test("admin creation applies user and active defaults", () => {
    const result = adminCreateUserDto.parse(validAdminUser);
    expect(result.role).toBe("user");
    expect(result.status).toBe("active");
});

test("admin creation accepts an owner role", () => {
    const result = adminCreateUserDto.safeParse({ ...validAdminUser, role: "owner" });
    expect(result.success).toBe(true);
});

test("admin creation accepts a suspended status", () => {
    const result = adminCreateUserDto.safeParse({
        ...validAdminUser,
        status: "suspended",
    });
    expect(result.success).toBe(true);
});

test("admin creation rejects an unsupported role", () => {
    const result = adminCreateUserDto.safeParse({
        ...validAdminUser,
        role: "moderator",
    });
    expect(result.success).toBe(false);
});

test("admin creation rejects an unsupported status", () => {
    const result = adminCreateUserDto.safeParse({
        ...validAdminUser,
        status: "deleted",
    });
    expect(result.success).toBe(false);
});

test("admin update accepts an empty partial update", () => {
    expect(adminUpdateUserDto.safeParse({}).success).toBe(true);
});

test("admin update accepts valid role and status changes", () => {
    const result = adminUpdateUserDto.safeParse({
        role: "admin",
        status: "suspended",
    });
    expect(result.success).toBe(true);
});

test("admin update rejects a short replacement password", () => {
    expect(adminUpdateUserDto.safeParse({ password: "12345" }).success).toBe(false);
});
