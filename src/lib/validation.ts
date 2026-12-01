import { z } from "zod";

export const PLATFORM_IDS = [
  "spotify",
  "apple-music",
  "youtube-music",
  "deezer",
  "tidal",
  "amazon-music",
  "soundcloud",
  "qobuz",
] as const;

export const platformIdSchema = z.enum(PLATFORM_IDS);

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères.")
    .max(60, "Le nom est trop long."),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z
    .string()
    .min(10, "Le mot de passe doit contenir au moins 10 caractères.")
    .max(200, "Le mot de passe est trop long."),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Mot de passe requis."),
});

export const selectionSchema = z.object({
  playlistId: z.string().min(1).max(200),
  playlistName: z.string().min(1).max(200),
});

export const prepareTransferSchema = z.object({
  sourcePlatform: platformIdSchema,
  targetPlatform: platformIdSchema,
  playlistName: z.string().trim().min(1).max(120).optional(),
  selections: z.array(selectionSchema).min(1).max(50),
});

export const manualMatchSchema = z.object({
  matchId: z.string().min(1).max(300).nullable(),
  matchTitle: z.string().min(1).max(300).nullable(),
  matchArtist: z.string().max(300).nullable().optional(),
  matchAlbum: z.string().max(300).nullable().optional(),
  matchDuration: z.number().int().min(0).max(100000).nullable().optional(),
  confidence: z.number().int().min(0).max(100).optional(),
});

export const appleMusicConnectSchema = z.object({
  musicUserToken: z
    .string()
    .trim()
    .min(20, "Jeton utilisateur Apple Music invalide.")
    .max(8000, "Jeton utilisateur Apple Music trop long."),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(60),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Mot de passe actuel requis."),
  newPassword: z
    .string()
    .min(10, "Le nouveau mot de passe doit contenir au moins 10 caractères.")
    .max(200),
});
