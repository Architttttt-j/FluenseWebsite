import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Visit, Attendance, User } from "@/lib/models";
import { ok, err, getAuthUserDoc, today, daysAgo, periodRange } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);

    const { searchParams } = new URL(req.url);
    const targetMrId = searchParams.get("mrId");
    const reportRange = periodRange(searchParams.get("period") || "month");

    let mrIds: string[] = [];
    if (targetMrId) {
      const target = await User.findById(targetMrId).select("_id role regionId").lean();
      if (!target || (target as any).role !== "mr") return err("MR not found", 404);
      if (me.role === "mr" && (target as any)._id.toString() !== me._id.toString()) return err("Unauthorized", 403);
      if (me.role === "admin" && (target as any).regionId !== me.regionId) return err("Unauthorized", 403);
      mrIds = [targetMrId];
    } else if (me.role === "mr") {
      mrIds = [me._id.toString()];
    } else if (me.role === "admin") {
      const mrs = await User.find({ regionId: me.regionId, role: "mr", status: "active" }).select("_id").lean();
      mrIds = mrs.map((u: any) => u._id.toString());
    } else {
      const regionId = searchParams.get("regionId");
      const query: any = { role: "mr", status: "active" };
      if (regionId) query.regionId = regionId;
      const mrs = await User.find(query).select("_id").lean();
      mrIds = mrs.map((u: any) => u._id.toString());
    }

    if (mrIds.length === 0) {
      return ok({
        totalMrs: 0,
        presentToday: 0,
        visitsToday: 0,
        visitsThisWeek: 0,
        visitsThisMonth: 0,
        visitsInPeriod: 0,
        uniqueClientsVisited: 0,
        visitedMrIds: [],
        avgVisitsPerMr: 0,
      });
    }

    const todayStr = today();
    const weekCutoff = daysAgo(7);
    const monthCutoff = daysAgo(30);

    const [presentToday, recentVisitStats, periodVisitStats] = await Promise.all([
      Attendance.countDocuments({ mrId: { $in: mrIds }, date: todayStr }),
      Visit.aggregate<{
        visitsToday: number;
        visitsThisWeek: number;
        visitsThisMonth: number;
      }>([
        { $match: { mrId: { $in: mrIds }, date: { $gte: monthCutoff } } },
        {
          $group: {
            _id: null,
            visitsToday: { $sum: { $cond: [{ $eq: ["$date", todayStr] }, 1, 0] } },
            visitsThisWeek: { $sum: { $cond: [{ $gte: ["$date", weekCutoff] }, 1, 0] } },
            visitsThisMonth: { $sum: 1 },
          },
        },
      ]),
      Visit.aggregate<{
        visitsInPeriod: number;
        uniqueClientsVisited: number;
        visitedMrIds: string[];
      }>([
        { $match: { mrId: { $in: mrIds }, date: { $gte: reportRange.start, $lte: reportRange.end } } },
        {
          $group: {
            _id: null,
            visitsInPeriod: { $sum: 1 },
            uniqueClientIds: { $addToSet: "$clientId" },
            visitedMrIds: { $addToSet: "$mrId" },
          },
        },
        {
          $project: {
            _id: 0,
            visitsInPeriod: 1,
            uniqueClientsVisited: { $size: "$uniqueClientIds" },
            visitedMrIds: 1,
          },
        },
      ]),
    ]);
    const recentStats = recentVisitStats[0];
    const periodStats = periodVisitStats[0];
    const visitsInPeriod = periodStats?.visitsInPeriod ?? 0;

    return ok({
      totalMrs: mrIds.length,
      presentToday,
      visitsToday: recentStats?.visitsToday ?? 0,
      visitsThisWeek: recentStats?.visitsThisWeek ?? 0,
      visitsThisMonth: recentStats?.visitsThisMonth ?? 0,
      visitsInPeriod,
      uniqueClientsVisited: periodStats?.uniqueClientsVisited ?? 0,
      visitedMrIds: periodStats?.visitedMrIds ?? [],
      avgVisitsPerMr: mrIds.length > 0 ? +(visitsInPeriod / mrIds.length).toFixed(1) : 0,
    });
  } catch (e: any) {
    return err(e.message, 500);
  }
}
