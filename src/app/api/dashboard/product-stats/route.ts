import { NextRequest } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { Visit, User, Client } from "@/lib/models";
import { ok, err, getAuthUserDoc, periodRange } from "@/lib/utils";

type ProductStatsAggregation = {
  overall: Array<{ _id: string; count: number }>;
  byClientType: Array<{ _id: { type: string; product: string }; count: number }>;
};

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const me = await getAuthUserDoc(req);
    if (!me) return err("Unauthorized", 401);

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "month";
    const range = periodRange(period);

    let mrIds: string[] = [];
    if (me.role === "mr") {
      mrIds = [me._id.toString()];
    } else if (me.role === "admin") {
      const mrs = await User.find({ regionId: me.regionId, role: "mr" }).select("_id").lean();
      mrIds = mrs.map((u: any) => u._id.toString());
    } else {
      const regionId = searchParams.get("regionId");
      const query: any = { role: "mr" };
      if (regionId) query.regionId = regionId;
      const mrs = await User.find(query).select("_id").lean();
      mrIds = mrs.map((u: any) => u._id.toString());
    }

    if (!mrIds.length) {
      return ok({ overall: {}, byClientType: { doctor: {}, retailer: {}, stockist: {} } });
    }

    const overall: Record<string, number> = {};
    const byType: Record<string, Record<string, number>> = {
      doctor: {}, retailer: {}, stockist: {},
    };

    const [stats] = await Visit.aggregate<ProductStatsAggregation>([
      { $match: { mrId: { $in: mrIds }, date: { $gte: range.start, $lte: range.end } } },
      { $unwind: "$products" },
      {
        $group: {
          _id: { clientId: "$clientId", product: "$products" },
          mentions: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: Client.collection.name,
          let: {
            clientObjectId: {
              $convert: { input: "$_id.clientId", to: "objectId", onError: null, onNull: null },
            },
          },
          pipeline: [
            { $match: { $expr: { $eq: ["$_id", "$$clientObjectId"] } } },
            { $project: { _id: 0, type: 1 } },
          ],
          as: "client",
        },
      },
      {
        $set: {
          clientType: { $ifNull: [{ $arrayElemAt: ["$client.type", 0] }, "unknown"] },
        },
      },
      {
        $facet: {
          overall: [
            { $group: { _id: "$_id.product", count: { $sum: "$mentions" } } },
          ],
          byClientType: [
            {
              $group: {
                _id: { type: "$clientType", product: "$_id.product" },
                count: { $sum: "$mentions" },
              },
            },
          ],
        },
      },
    ]);

    for (const product of stats?.overall ?? []) {
      overall[product._id] = product.count;
    }
    for (const entry of stats?.byClientType ?? []) {
      if (byType[entry._id.type]) {
        byType[entry._id.type][entry._id.product] = entry.count;
      }
    }

    return ok({ overall, byClientType: byType });
  } catch (e: any) {
    return err(e.message, 500);
  }
}
