import { z } from "zod";
import { decimal } from "@/lib/validations/common";

export const costFields = ["material", "packaging", "labour", "other"] as const;
export const costSchema = z.object({ material: decimal(2), packaging: decimal(2), labour: decimal(2), other: decimal(2) });
