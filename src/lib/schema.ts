import { z } from "zod";

export const CLAW_VISIBILITY = ["usually", "rarely", "hooves"] as const;
export const GAIT_PATTERNS = ["straight-line", "pairs", "groups-of-4"] as const;
export const WIDTH_BUCKETS = ["under-4", "4-to-6", "over-6"] as const;
export const QUIZ_IMAGE_KEYS = ["trackPhoto", "trailPhoto"] as const;

export const ClawVisibilitySchema = z.enum(CLAW_VISIBILITY);
export const GaitPatternSchema = z.enum(GAIT_PATTERNS);
export const WidthBucketSchema = z.enum(WIDTH_BUCKETS);

export const LicensedImageSchema = z.object({
  webp: z.string().min(1),
  avif: z.string().min(1),
  commonsTitle: z.string().min(1),
  sourceUrl: z.string().url(),
  author: z.string().min(1),
  license: z.string().min(1),
  licenseUrl: z.string().url(),
  alt: z.string().min(1),
  changes: z.string().min(1),
});

export const AnimalSchema = z.object({
  id: z.string().regex(/^[a-z]+(?:-[a-z]+)*$/, "id must be kebab-case letters"),
  commonName: z.string().min(1),
  germanName: z.string().min(1),
  scientificName: z.string().min(1),
  presence: z.string().min(1),
  toes: z.object({
    front: z.number().int().min(2).max(5),
    hind: z.number().int().min(2).max(5),
    lookup: z.array(z.union([z.literal(2), z.literal(4), z.literal(5)])).min(1),
    note: z.string().min(1),
  }),
  claws: z.object({
    visible: ClawVisibilitySchema,
    note: z.string().min(1),
  }),
  widthCm: z
    .object({
      min: z.number().positive(),
      max: z.number().positive(),
      typical: z.string().min(1),
      buckets: z.array(WidthBucketSchema).min(1),
    })
    .refine((w) => w.max >= w.min, { message: "width max must be >= min" }),
  gait: z.object({
    typical: GaitPatternSchema,
    also: z.array(GaitPatternSchema),
    note: z.string().min(1),
  }),
  fieldClues: z.array(z.string().min(1)).min(3),
  lookalikeIds: z.array(z.string().min(1)).min(1),
  caution: z.string().min(1),
  images: z.object({
    trackPhoto: LicensedImageSchema.nullable(),
    trailPhoto: LicensedImageSchema.nullable(),
    diagramId: z.string().min(1),
  }),
});

export const QuizItemSchema = z.object({
  id: z.string().min(1),
  animalId: z.string().min(1),
  image: z.enum(QUIZ_IMAGE_KEYS),
  choices: z.array(z.string().min(1)).length(4),
  prompt: z.string().min(1),
  why: z.string().min(1),
});

export const CatalogueSchema = z
  .object({
    version: z.number().int().positive(),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    region: z.string().min(1),
    measurementNote: z.string().min(1),
    animals: z.array(AnimalSchema).min(6),
    quiz: z.array(QuizItemSchema).min(1),
  })
  .superRefine((data, ctx) => {
    const ids = data.animals.map((a) => a.id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "animal ids must be unique", path: ["animals"] });
    }
    const idSet = new Set(ids);
    for (const animal of data.animals) {
      if (animal.images.diagramId !== animal.id) {
        ctx.addIssue({
          code: "custom",
          message: "diagramId must match animal id",
          path: ["animals", data.animals.indexOf(animal), "images", "diagramId"],
        });
      }
      for (const lookalike of animal.lookalikeIds) {
        if (!idSet.has(lookalike)) {
          ctx.addIssue({
            code: "custom",
            message: `unknown lookalike id "${lookalike}"`,
            path: ["animals", data.animals.indexOf(animal), "lookalikeIds"],
          });
        }
      }
    }
    const quizIds = data.quiz.map((q) => q.id);
    if (new Set(quizIds).size !== quizIds.length) {
      ctx.addIssue({ code: "custom", message: "quiz ids must be unique", path: ["quiz"] });
    }
    for (const [index, item] of data.quiz.entries()) {
      if (!idSet.has(item.animalId)) {
        ctx.addIssue({
          code: "custom",
          message: `unknown animalId "${item.animalId}"`,
          path: ["quiz", index, "animalId"],
        });
      }
      if (new Set(item.choices).size !== item.choices.length) {
        ctx.addIssue({
          code: "custom",
          message: "choices must be unique",
          path: ["quiz", index, "choices"],
        });
      }
      if (!item.choices.includes(item.animalId)) {
        ctx.addIssue({
          code: "custom",
          message: "choices must include the correct animalId",
          path: ["quiz", index, "choices"],
        });
      }
      for (const choice of item.choices) {
        if (!idSet.has(choice)) {
          ctx.addIssue({
            code: "custom",
            message: `unknown choice id "${choice}"`,
            path: ["quiz", index, "choices"],
          });
        }
      }
      if (item.image === "trailPhoto") {
        const animal = data.animals.find((a) => a.id === item.animalId);
        if (animal && animal.images.trailPhoto === null) {
          ctx.addIssue({
            code: "custom",
            message: "quiz asks for a trail photo that is missing",
            path: ["quiz", index, "image"],
          });
        }
      }
      if (item.image === "trackPhoto") {
        const animal = data.animals.find((a) => a.id === item.animalId);
        if (animal && animal.images.trackPhoto === null) {
          ctx.addIssue({
            code: "custom",
            message: "quiz asks for a track photo that is missing",
            path: ["quiz", index, "image"],
          });
        }
      }
    }
  });

export type LicensedImage = z.infer<typeof LicensedImageSchema>;
export type Animal = z.infer<typeof AnimalSchema>;
export type QuizItem = z.infer<typeof QuizItemSchema>;
export type Catalogue = z.infer<typeof CatalogueSchema>;
export type GaitPattern = z.infer<typeof GaitPatternSchema>;
export type WidthBucket = z.infer<typeof WidthBucketSchema>;
export type ClawVisibility = z.infer<typeof ClawVisibilitySchema>;

export class CatalogueDataError extends Error {
  constructor(detail: string) {
    super(`Track data is invalid: ${detail}`);
    this.name = "CatalogueDataError";
  }
}

/** Validate already-parsed JSON. Throws CatalogueDataError with the failing paths. */
export function parseCatalogue(raw: unknown): Catalogue {
  const result = CatalogueSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new CatalogueDataError(detail);
  }
  return result.data;
}
