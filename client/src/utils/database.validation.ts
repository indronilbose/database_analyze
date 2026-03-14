import { z } from "zod";

export const databaseConnectionSchema = z.object({
    name: z.string().trim().min(1, "Connection name is required"),
    host: z.string().trim().min(1, "Host is required"),
    port: z.union([
        z.number()
            .min(1, "Port must be between 1 and 65535")
            .max(65535, "Port must be between 1 and 65535"),
        z.undefined()
    ]).refine((val) => val !== undefined, {
        message: "Port is required and must be a valid number",
    }),
    database: z.string().trim().min(1, "Database name is required"),
    username: z.string().trim().min(1, "Username is required"),
    password: z.string().trim().min(1, "Password is required"),
    currency: z.string().trim().optional(),
});

export type DatabaseConnectionFormData = z.infer<typeof databaseConnectionSchema>;

export const validateDatabaseConnection = (data: any, isEdit = false) => {
    const schema = isEdit
        ? databaseConnectionSchema.extend({ password: z.string().trim().optional() })
        : databaseConnectionSchema;

    const result = schema.safeParse(data);
    if (!result.success) {
        const errors: Record<string, string> = {};
        result.error.issues.forEach((issue) => {
            if (issue.path[0]) {
                errors[issue.path[0] as string] = issue.message;
            }
        });
        return { success: false, errors };
    }
    return { success: true, data: result.data };
};