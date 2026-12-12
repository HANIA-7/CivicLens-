import { requireUser } from "@/server/guards";
import { handleRouteError, ok } from "@/server/responses";
import { notificationPatchSchema } from "@/validators/notifications";
import { listNotifications, markNotificationsRead } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireUser();
    const result = await listNotifications(user);
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "GET /api/notifications");
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = notificationPatchSchema.parse(await request.json());
    const result = await markNotificationsRead(user, body);
    return ok(result);
  } catch (error) {
    return handleRouteError(error, "PATCH /api/notifications");
  }
}
