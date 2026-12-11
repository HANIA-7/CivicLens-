import { requireUser } from "@/server/guards";
import { handleRouteError, paginated } from "@/server/responses";
import { complaintFilterSchema, paginationSchema } from "@/validators/common";
import { listComplaints } from "@/server/services/complaint";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const params = Object.fromEntries(url.searchParams);
    const filters = complaintFilterSchema.parse(params);
    const pagination = paginationSchema.parse(params);

    const result = await listComplaints({ filters, pagination, userId: user.id });
    return paginated(result.items, result.page, result.pageSize, result.total, {
      scope: "mine",
    });
  } catch (error) {
    return handleRouteError(error, "GET /api/complaints/my");
  }
}
