import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(32)
    .regex(/^[a-zA-Z0-9_]+$/, "Username may only contain letters, numbers, and underscores"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(24).optional(),
  avatar: z.string().url().or(z.literal("")).optional(),
  settings: z
    .object({
      theme: z.enum(["light", "dark", "system"]).optional(),
      notifications: z.boolean().optional(),
      soundEnabled: z.boolean().optional(),
      enterToSend: z.boolean().optional(),
    })
    .optional(),
});

export const privacyUpdateSchema = z.object({
  lastSeen: z.enum(["everyone", "contacts", "nobody"]).optional(),
  profilePhoto: z.enum(["everyone", "contacts", "nobody"]).optional(),
  about: z.enum(["everyone", "contacts", "nobody"]).optional(),
  readReceipts: z.boolean().optional(),
  groupAddPermission: z.enum(["everyone", "contacts", "nobody"]).optional(),
});

export const messageCreateSchema = z.object({
  conversationId: z.string().min(1),
  type: z
    .enum(["text", "image", "video", "audio", "voice", "document", "pdf", "system", "call"])
    .default("text"),
  content: z.string().max(5000).default(""),
  replyTo: z.string().nullable().optional(),
  attachment: z
    .object({
      url: z.string().min(1),
      publicId: z.string().optional(),
      name: z.string().optional(),
      mimeType: z.string().optional(),
      size: z.number().optional(),
      duration: z.number().optional(),
    })
    .nullable()
    .optional(),
});

export const groupCreateSchema = z.object({
  name: z.string().trim().min(2, "Group name must be at least 2 characters").max(80),
  description: z.string().trim().max(400).default(""),
  avatar: z.string().default(""),
  memberIds: z.array(z.string()).default([]),
});

export const statusCreateSchema = z.object({
  type: z.enum(["text", "image", "video"]),
  text: z.string().max(500).default(""),
  backgroundColor: z.string().max(20).default("#7C3AED"),
  mediaUrl: z.string().default(""),
  publicId: z.string().default(""),
  caption: z.string().max(200).default(""),
  privacy: z.enum(["contacts", "everyone", "selected", "except"]).default("contacts"),
});
