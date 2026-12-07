import { Router } from "express";
import { z } from "zod";
import {
  AgencyModel,
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  env,
  paginationQuerySchema,
  requireAdmin,
  requireAuth,
  UserModel,
  validate,
} from "../lib/index.js";
import { provisionAgencyBrandAccount } from "../lib/agency/provision.js";
import { buildAgencyInviteUrl, generateAgencyInviteToken } from "../lib/agency/invite.js";

export const adminAgenciesRouter = Router();

adminAgenciesRouter.use(requireAuth, requireAdmin);

const agencyIdParams = z.object({ id: z.string().regex(/^agy_[A-Za-z0-9]+$/).max(64) });

const createAgencyBody = z.object({
  name: z.string().min(1).max(160),
  contactEmail: z.string().email(),
  contactName: z.string().max(120).optional(),
  commissionPercent: z.number().min(0).max(100),
  notes: z.string().max(8000).optional(),
  /** `invite` sends a link; `immediate` creates the brand login now (admin sets password). */
  provision: z.enum(["invite", "immediate"]).default("invite"),
  password: z.string().min(8).max(128).optional(),
});

const patchAgencyBody = z.object({
  name: z.string().min(1).max(160).optional(),
  contactName: z.string().max(120).optional(),
  commissionPercent: z.number().min(0).max(100).optional(),
  notes: z.string().max(8000).optional(),
  status: z.enum(["invited", "active", "suspended"]).optional(),
});

const listQuery = paginationQuerySchema.extend({
  status: z.enum(["invited", "active", "suspended"]).optional(),
  q: z.string().optional(),
});

function serializeAgency(doc: Record<string, unknown>, inviteUrl?: string) {
  return {
    id: doc._id,
    name: doc.name,
    contactEmail: doc.contactEmail,
    contactName: doc.contactName ?? null,
    commissionPercent: doc.commissionPercent,
    notes: doc.notes ?? null,
    status: doc.status,
    userId: doc.userId ?? null,
    brandId: doc.brandId ?? null,
    inviteExpiresAt: doc.inviteExpiresAt ?? null,
    createdByUserId: doc.createdByUserId,
    activatedAt: doc.activatedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    inviteUrl: inviteUrl ?? null,
  };
}

adminAgenciesRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listQuery>;
    const filter: Record<string, unknown> = {};
    if (q.status) filter.status = q.status;
    if (q.q?.trim()) {
      const rx = new RegExp(q.q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: rx }, { contactEmail: rx }, { contactName: rx }];
    }
    const [data, total] = await Promise.all([
      AgencyModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((q.page - 1) * q.pageSize)
        .limit(q.pageSize)
        .lean(),
      AgencyModel.countDocuments(filter),
    ]);
    res.json({
      data: data.map((d) => serializeAgency(d as Record<string, unknown>)),
      meta: buildPaginationMeta(q.page, q.pageSize, total),
    });
  }),
);

adminAgenciesRouter.post(
  "/",
  validate({ body: createAgencyBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createAgencyBody>;
    const email = body.contactEmail.toLowerCase().trim();

    const dupAgency = await AgencyModel.findOne({ contactEmail: email, status: { $ne: "suspended" } }).lean();
    if (dupAgency) throw ApiError.conflict("An agency with this contact email already exists");

    if (body.provision === "immediate") {
      if (!body.password) throw ApiError.badRequest("password is required for immediate provision");
      const existingUser = await UserModel.findOne({ email }).lean();
      if (existingUser) throw ApiError.conflict("Email already registered");
    }

    const { token, hash, expiresAt } = generateAgencyInviteToken();
    const agency = await AgencyModel.create({
      name: body.name.trim(),
      contactEmail: email,
      contactName: body.contactName?.trim(),
      commissionPercent: body.commissionPercent,
      notes: body.notes?.trim(),
      status: body.provision === "immediate" ? "invited" : "invited",
      inviteTokenHash: body.provision === "invite" ? hash : undefined,
      inviteExpiresAt: body.provision === "invite" ? expiresAt : undefined,
      createdByUserId: req.authUserId!,
    });

    let inviteUrl: string | undefined;
    if (body.provision === "invite") {
      inviteUrl = buildAgencyInviteUrl(token, env.APP_PUBLIC_URL);
    } else {
      await provisionAgencyBrandAccount({
        agency,
        password: body.password!,
        name: body.contactName ?? body.name,
      });
    }

    const fresh = await AgencyModel.findById(agency._id).lean();
    res.status(201).json(serializeAgency(fresh as Record<string, unknown>, inviteUrl));
  }),
);

adminAgenciesRouter.patch(
  "/:id",
  validate({ params: agencyIdParams, body: patchAgencyBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof agencyIdParams>;
    const body = req.body as z.infer<typeof patchAgencyBody>;
    const agency = await AgencyModel.findById(id);
    if (!agency) throw ApiError.notFound("Agency not found");

    if (body.name !== undefined) agency.name = body.name.trim();
    if (body.contactName !== undefined) agency.contactName = body.contactName.trim();
    if (body.commissionPercent !== undefined) agency.commissionPercent = body.commissionPercent;
    if (body.notes !== undefined) agency.notes = body.notes.trim();
    if (body.status !== undefined) agency.status = body.status;

    await agency.save();
    res.json(serializeAgency(agency.toObject() as Record<string, unknown>));
  }),
);

adminAgenciesRouter.post(
  "/:id/resend-invite",
  validate({ params: agencyIdParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.params as z.infer<typeof agencyIdParams>;
    const agency = await AgencyModel.findById(id);
    if (!agency) throw ApiError.notFound("Agency not found");
    if (agency.status === "active" && agency.userId) {
      throw ApiError.conflict("Agency already has an active account");
    }
    const { token, hash, expiresAt } = generateAgencyInviteToken();
    agency.inviteTokenHash = hash;
    agency.inviteExpiresAt = expiresAt;
    agency.status = "invited";
    await agency.save();
    const inviteUrl = buildAgencyInviteUrl(token, env.APP_PUBLIC_URL);
    res.json({ inviteUrl, inviteExpiresAt: expiresAt });
  }),
);
