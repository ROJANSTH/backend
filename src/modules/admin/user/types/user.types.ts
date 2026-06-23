export interface IAdminUserResponse {
    id: string;
    name: string;
    email: string;
    role: string;
    profileImage?: string | null;
    createdAt: Date;
    updatedAt: Date;
}
