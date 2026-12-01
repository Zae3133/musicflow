import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ApiError, jsonError, readJson } from "@/lib/http";
import { manualMatchSchema } from "@/lib/validation";
import { setManualMatch } from "@/lib/transfers";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError(401, "Authentification requise.");

    const { id, itemId } = await params;
    const body = await readJson(request);
    const match = manualMatchSchema.parse(body);

    const transfer = await setManualMatch(user.id, id, itemId, match);
    return NextResponse.json({ transfer });
  } catch (error) {
    return jsonError(error);
  }
}
