
import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  username: z
    .string()
    .trim()
    .min(3, "Username must have at least 3 characters")
    .max(20, "Username cannot exceed 20 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers and underscores allowed"),
  displayName: z
    .string()
    .trim()
    .min(2, "Name must have at least 2 characters")
    .max(40, "Name is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const problemSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(5000),
  difficulty: z.enum(["easy", "medium", "hard"]),
  platform: z.enum([
    "leetcode",
    "codeforces",
    "codechef",
    "geeksforgeeks",
    "hackerrank",
    "other",
    "manual",
  ]),
  externalUrl: z.string().url().optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(30)).max(10),
});

export const submissionSchema = z.object({
  challengeId: z.string().min(1),
  problemId: z.string().min(1),
  submissionUrl: z.string().url().optional().or(z.literal("")),
  code: z.string().max(50000).optional(),
  language: z.string().max(30).optional(),
}).refine(
  (data) => Boolean(data.submissionUrl || data.code?.trim()),
  { message: "Provide a submission URL or code" }
);

export type RegisterFormData = z.infer<typeof registerSchema>;
export type LoginFormData = z.infer<typeof loginSchema>;
export type ProblemFormData = z.infer<typeof problemSchema>;
export type SubmissionFormData = z.infer<typeof submissionSchema>;
