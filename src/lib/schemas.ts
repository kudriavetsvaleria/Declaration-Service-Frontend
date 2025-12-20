import { z } from "zod";

export const userProfileSchema = z.object({
    country: z.string().min(1, { message: "required" }),
    incomeType: z.string().min(1, { message: "required" }),
    employmentStatus: z.string().min(1, { message: "required" }),
    annualIncome: z.string().refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
        message: "mustBePositiveNumber",
    }),
});

export type UserProfileFormValues = z.infer<typeof userProfileSchema>;
