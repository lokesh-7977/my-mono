/** What staff decide: departure cancellations, trek role upgrades and eco ratings. */
import type { Context } from "hono";
import {
  approveCancellationRequestService,
  getCancellationRequestsService,
  rejectCancellationRequestService,
} from "../services/departure-cancellation.service.js";
import { setEcoRatingService } from "../services/package.service.js";
import {
  approveTrekRoleRequestService,
  getTrekRoleRequestsService,
  rejectTrekRoleRequestService,
} from "../services/trek-role.service.js";
import { runAction } from "../utils/run-action.js";
import { tablePage, type TableQuery } from "../utils/table-page.js";

type ReviewQuery = TableQuery & { status: "PENDING" | "APPROVED" | "REJECTED" };

const body = <T>(c: Context) => c.req.valid("json" as never) as T;
const query = (c: Context) => c.req.valid("query" as never) as ReviewQuery;

export const listCancellationRequestsController = (c: Context) =>
  runAction(c, "Failed to fetch cancellation requests", async () => ({
    message: "Cancellation requests fetched successfully",
    data: tablePage(await getCancellationRequestsService(query(c)), query(c).limit),
  }));

export const approveCancellationRequestController = (c: Context) =>
  runAction(c, "Failed to approve the cancellation", async () => ({
    message: "Departure cancelled. Refunds are on their way",
    data: await approveCancellationRequestService(c.get("userId"), c.req.param("id")!, body(c)),
  }));

export const rejectCancellationRequestController = (c: Context) =>
  runAction(c, "Failed to reject the cancellation", async () => ({
    message: "Cancellation request rejected",
    data: await rejectCancellationRequestService(c.get("userId"), c.req.param("id")!, body(c)),
  }));

export const listTrekRoleRequestsController = (c: Context) =>
  runAction(c, "Failed to fetch trek role requests", async () => ({
    message: "Trek role requests fetched successfully",
    data: tablePage(await getTrekRoleRequestsService(query(c)), query(c).limit),
  }));

export const approveTrekRoleRequestController = (c: Context) =>
  runAction(c, "Failed to approve the trek role", async () => ({
    message: "Trek role approved",
    data: await approveTrekRoleRequestService(c.get("userId"), c.req.param("id")!),
  }));

export const rejectTrekRoleRequestController = (c: Context) =>
  runAction(c, "Failed to reject the trek role", async () => ({
    message: "Trek role request rejected",
    data: await rejectTrekRoleRequestService(c.get("userId"), c.req.param("id")!, body(c)),
  }));

export const setEcoRatingController = (c: Context) =>
  runAction(c, "Failed to set the eco rating", async () => ({
    message: "Eco rating saved",
    data: await setEcoRatingService(c.req.param("id")!, body<{ ecoRating: number | null }>(c).ecoRating),
  }));
