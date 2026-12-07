import { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  buildPaginationMeta,
  paginationQuerySchema,
  requireAuth,
  validate,
  OrganizationModel,
  OrganizationMemberModel,
  UserModel,
} from "../lib/index.js";
import { AuditEventModel } from "../lib/models/audit.model.js";

export const organizationsRouter = Router();
organizationsRouter.use(requireAuth);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || `org-${Date.now()}`;

const createBody = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(80).optional(),
  defaultLanguage: z.string().max(10).optional().default("en"),
  defaultCurrency: z.string().max(3).optional().default("USD"),
  supportedLanguages: z.array(z.string().max(10)).max(20).optional().default(["en"]),
  supportedCurrencies: z.array(z.string().max(3)).max(20).optional().default(["USD"]),
});

const patchBody = z.object({
  name: z.string().min(1).max(200).optional(),
  defaultLanguage: z.string().max(10).optional(),
  defaultCurrency: z.string().max(3).optional(),
  supportedLanguages: z.array(z.string().max(10)).max(20).optional(),
  supportedCurrencies: z.array(z.string().max(3)).max(20).optional(),
  sso: z
    .object({
      enabled: z.boolean().optional(),
      provider: z.enum(["saml", "oidc"]).optional(),
      issuerUrl: z.string().url().optional(),
      ssoUrl: z.string().url().optional(),
      certificate: z.string().max(10000).optional(),
      clientId: z.string().max(200).optional(),
      clientSecret: z.string().max(200).optional(),
    })
    .optional(),
});

const addMemberBody = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "finance", "marketing", "scanner", "member"]),
});

const patchMemberBody = z.object({
  role: z.enum(["admin", "finance", "marketing", "scanner", "member"]),
});

/** Helper: assert caller is owner or admin of org. */
async function assertOrgAdmin(userId: import("mongoose").Types.ObjectId, orgId: import("mongoose").Types.ObjectId) {
  const org = await OrganizationModel.findById(orgId).lean();
  if (!org) throw ApiError.notFound("Organization not found");
  if (org.ownerUserId.toString() === userId.toString()) return org;

  const member = await OrganizationMemberModel.findOne({ organizationId: orgId, userId }).lean();
  if (!member || member.role !== "admin") throw ApiError.forbidden("Admin access required");
  return org;
}

/** Create organization. */
organizationsRouter.post(
  "/",
  validate({ body: createBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createBody>;
    const userId = req.authUserId!;

    let orgSlug = slugify(body.slug || body.name);
    for (let i = 0; i < 12; i++) {
      const exists = await OrganizationModel.findOne({ slug: orgSlug }).select("_id").lean();
      if (!exists) break;
      orgSlug = `${slugify(body.slug || body.name)}-${i + 2}`;
    }

    const org = await OrganizationModel.create({
      name: body.name,
      slug: orgSlug,
      ownerUserId: userId,
      defaultLanguage: body.defaultLanguage,
      defaultCurrency: body.defaultCurrency,
      supportedLanguages: body.supportedLanguages,
      supportedCurrencies: body.supportedCurrencies,
    });

    // Add owner as a member with "owner" role
    await OrganizationMemberModel.create({
      organizationId: org._id,
      userId,
      role: "owner",
    });

    await AuditEventModel.create({
      actorUserId: userId.toString(),
      action: "organization.created",
      targetType: "organization",
      targetId: org.pub_id,
      meta: { name: body.name },
    });

    res.status(201).json({
      id: org.pub_id,
      name: org.name,
      slug: org.slug,
      defaultLanguage: org.defaultLanguage,
      defaultCurrency: org.defaultCurrency,
      supportedLanguages: org.supportedLanguages,
      supportedCurrencies: org.supportedCurrencies,
      createdAt: (org as any).createdAt,
    });
  }),
);

/** List user's organizations. */
organizationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.authUserId!;

    const memberships = await OrganizationMemberModel.find({ userId }).lean();
    const orgIds = memberships.map((m) => m.organizationId);

    const orgs = await OrganizationModel.find({ _id: { $in: orgIds } })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      data: orgs.map((o) => {
        const membership = memberships.find((m) => m.organizationId.toString() === o._id.toString());
        return {
          id: o.pub_id,
          name: o.name,
          slug: o.slug,
          role: membership?.role ?? "member",
          defaultLanguage: o.defaultLanguage,
          defaultCurrency: o.defaultCurrency,
          supportedLanguages: o.supportedLanguages,
          supportedCurrencies: o.supportedCurrencies,
          ssoEnabled: o.sso?.enabled ?? false,
          createdAt: (o as any).createdAt,
        };
      }),
    });
  }),
);

/** Update organization settings (including SSO). */
organizationsRouter.patch(
  "/:orgId",
  validate({ body: patchBody }),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof patchBody>;
    const org = await OrganizationModel.findOne({ pub_id: req.params.orgId });
    if (!org) throw ApiError.notFound("Organization not found");
    await assertOrgAdmin(req.authUserId!, org._id);

    if (body.name !== undefined) org.name = body.name;
    if (body.defaultLanguage !== undefined) org.defaultLanguage = body.defaultLanguage;
    if (body.defaultCurrency !== undefined) org.defaultCurrency = body.defaultCurrency;
    if (body.supportedLanguages !== undefined) org.supportedLanguages = body.supportedLanguages;
    if (body.supportedCurrencies !== undefined) org.supportedCurrencies = body.supportedCurrencies;
    if (body.sso !== undefined) {
      org.set("sso", { ...org.sso, ...body.sso });
    }
    await org.save();

    await AuditEventModel.create({
      actorUserId: req.authUserId!.toString(),
      action: "organization.updated",
      targetType: "organization",
      targetId: org.pub_id,
      meta: { fields: Object.keys(body) },
    });

    res.json({
      id: org.pub_id,
      name: org.name,
      slug: org.slug,
      defaultLanguage: org.defaultLanguage,
      defaultCurrency: org.defaultCurrency,
      supportedLanguages: org.supportedLanguages,
      supportedCurrencies: org.supportedCurrencies,
      sso: {
        enabled: org.sso?.enabled ?? false,
        provider: org.sso?.provider,
      },
    });
  }),
);

/** List organization members. */
organizationsRouter.get(
  "/:orgId/members",
  asyncHandler(async (req, res) => {
    const org = await OrganizationModel.findOne({ pub_id: req.params.orgId }).lean();
    if (!org) throw ApiError.notFound("Organization not found");

    // Verify caller is a member
    const callerMember = await OrganizationMemberModel.findOne({
      organizationId: org._id,
      userId: req.authUserId!,
    }).lean();
    if (!callerMember) throw ApiError.forbidden("Not a member of this organization");

    const members = await OrganizationMemberModel.find({ organizationId: org._id }).lean();
    const userIds = members.map((m) => m.userId);
    const users = await UserModel.find({ _id: { $in: userIds } })
      .select("pub_id name email avatarUrl")
      .lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    res.json({
      data: members.map((m) => {
        const u = userMap.get(m.userId.toString());
        return {
          id: m.pub_id,
          role: m.role,
          user: u
            ? { id: u.pub_id, name: u.name, email: u.email, avatarUrl: u.avatarUrl }
            : null,
          createdAt: (m as any).createdAt,
        };
      }),
    });
  }),
);

/** Add a member to an organization. */
organizationsRouter.post(
  "/:orgId/members",
  validate({ body: addMemberBody }),
  asyncHandler(async (req, res) => {
    const { email, role } = req.body as z.infer<typeof addMemberBody>;
    const org = await OrganizationModel.findOne({ pub_id: req.params.orgId }).lean();
    if (!org) throw ApiError.notFound("Organization not found");
    await assertOrgAdmin(req.authUserId!, org._id);

    const targetUser = await UserModel.findOne({ email: email.toLowerCase() }).lean();
    if (!targetUser) throw ApiError.notFound("User not found with that email");

    const existing = await OrganizationMemberModel.findOne({
      organizationId: org._id,
      userId: targetUser._id,
    });
    if (existing) {
      existing.role = role as any;
      await existing.save();
    } else {
      await OrganizationMemberModel.create({
        organizationId: org._id,
        userId: targetUser._id,
        role,
        invitedByUserId: req.authUserId!,
      });
    }

    await AuditEventModel.create({
      actorUserId: req.authUserId!.toString(),
      action: "organization.member_added",
      targetType: "organization",
      targetId: org.pub_id,
      meta: { email, role },
    });

    res.status(201).json({ success: true, email, role });
  }),
);

/** Update a member's role. */
organizationsRouter.patch(
  "/:orgId/members/:memberId",
  validate({ body: patchMemberBody }),
  asyncHandler(async (req, res) => {
    const { role } = req.body as z.infer<typeof patchMemberBody>;
    const org = await OrganizationModel.findOne({ pub_id: req.params.orgId }).lean();
    if (!org) throw ApiError.notFound("Organization not found");
    await assertOrgAdmin(req.authUserId!, org._id);

    const member = await OrganizationMemberModel.findOne({
      pub_id: req.params.memberId,
      organizationId: org._id,
    });
    if (!member) throw ApiError.notFound("Member not found");
    if (member.role === "owner") throw ApiError.forbidden("Cannot change owner role");

    member.role = role;
    await member.save();

    res.json({ success: true, role });
  }),
);

/** Remove a member from an organization. */
organizationsRouter.delete(
  "/:orgId/members/:memberId",
  asyncHandler(async (req, res) => {
    const org = await OrganizationModel.findOne({ pub_id: req.params.orgId }).lean();
    if (!org) throw ApiError.notFound("Organization not found");
    await assertOrgAdmin(req.authUserId!, org._id);

    const member = await OrganizationMemberModel.findOne({
      pub_id: req.params.memberId,
      organizationId: org._id,
    });
    if (!member) throw ApiError.notFound("Member not found");
    if (member.role === "owner") throw ApiError.forbidden("Cannot remove the owner");

    await member.deleteOne();

    await AuditEventModel.create({
      actorUserId: req.authUserId!.toString(),
      action: "organization.member_removed",
      targetType: "organization",
      targetId: org.pub_id,
      meta: { memberId: req.params.memberId },
    });

    res.json({ success: true });
  }),
);
