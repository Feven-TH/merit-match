import { z } from "zod";
export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name.").max(200),
  country_of_residence: z.string().trim().min(2, "Enter your country.").max(100),
  career_stage: z.enum(["student", "new_graduate", "early_career", "other"]),
  skills: z.string().max(2000),
  professional_summary: z.string().max(10000),
});
export type ProfileValues = z.infer<typeof profileSchema>;
export type Profile = Omit<ProfileValues, "skills"> & { id: string; skills: (string | { name?: string })[] };
export function profilePayload(values: ProfileValues) {
  return { ...values, skills: values.skills.split(",").map(s => s.trim()).filter(Boolean).slice(0, 200) };
}
