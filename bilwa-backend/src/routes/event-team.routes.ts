import type { Router } from "express";
import { z } from "zod";
import {
  ApiError,
  asyncHandler,
  EventModel,
  EventTeamMemberModel,
  requireAuth,
  resolveAuthUserId,
  UserModel,
  validate,
} from "../lib/index.js";
import { resolveEventAccess, ownsEvent, resolveOwnerScope } from "../lib/events/event-organizer.js";

const idParamsEvent = z.object({
  id: z.string().regex(/^evt_[A-Za-z0-9]+$/, "Invalid event id").max(64),
});

const memberParams = idParamsEvent.extend({
  userId: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid user id"),
});

const addMemberBody = z.object({
  emailOrHandle: z.string().min(1).max(255).transform((s) => s.trim().toLowerCase()),
  role: z.enum(["admin", "scanner"]),
});

export function mountEventTeam(router: Router) {
  router.get(
    "/:id/team",
    requireAuth,
    validate({ params: idParamsEvent }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit && !access.isScanner) throw ApiError.notFound("Event not found");

      const members = await EventTeamMemberModel.find({ eventId: event._id }).lean();
      if (!members.length) return res.json({ data: [] });

      const userIds = members.map((m) => m.userId);
      const inviterIds = members.map((m) => m.invitedByUserId).filter(Boolean);
      const users = await UserModel.find({ _id: { $in: [...userIds, ...inviterIds] } }).select("name email handle avatarUrl").lean();
      const userMap = new Map(users.map((u) => [String(u._id), u]));

      res.json({
        data: members.map((m) => ({
          _id: m._id,
          eventId: m.eventId,
          role: m.role,
          createdAt: (m as any).createdAt,
          user: userMap.get(String(m.userId)),
          invitedBy: m.invitedByUserId ? userMap.get(String(m.invitedByUserId)) : null,
        })),
      });
    }),
  );

  router.post(
    "/:id/team",
    requireAuth,
    validate({ params: idParamsEvent, body: addMemberBody }),
    asyncHandler(async (req, res) => {
      const { id: eventId } = req.params as z.infer<typeof idParamsEvent>;
      const { emailOrHandle, role } = req.body as z.infer<typeof addMemberBody>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit) throw ApiError.forbidden("Only admins can manage team members");

      let targetUser = await UserModel.findOne({ email: emailOrHandle }).lean();
      if (!targetUser) {
        const handle = emailOrHandle.replace(/^@/, "");
        targetUser = await UserModel.findOne({ handle }).lean();
      }

      if (!targetUser) {
        throw ApiError.notFound("User not found with that email or handle");
      }

      const inviterUserId = await resolveAuthUserId(req.user!.sub);

      if (String(targetUser._id) === String(inviterUserId)) {
        throw ApiError.badRequest("You cannot invite yourself");
      }

      let teamMember = await EventTeamMemberModel.findOne({ eventId: event._id, userId: targetUser._id });
      if (teamMember) {
        if (teamMember.role !== role) {
          teamMember.role = role;
          await teamMember.save();
        }
      } else {
        teamMember = await EventTeamMemberModel.create({
          eventId: event._id,
          userId: targetUser._id,
          role,
          invitedByUserId: inviterUserId,
        });
      }

      const safeUser = await UserModel.findById(targetUser._id).select("name email handle avatarUrl").lean();

      res.status(201).json({
        _id: teamMember._id,
        eventId: teamMember.eventId,
        role: teamMember.role,
        createdAt: (teamMember as any).createdAt,
        user: safeUser,
      });
    }),
  );

  router.delete(
    "/:id/team/:userId",
    requireAuth,
    validate({ params: memberParams }),
    asyncHandler(async (req, res) => {
      const { id: eventId, userId } = req.params as z.infer<typeof memberParams>;
      const event = await EventModel.findOne({ pub_id: eventId }).lean();
      if (!event) throw ApiError.notFound("Event not found");

      const access = await resolveEventAccess(event, req.user!);
      if (!access.canEdit) throw ApiError.forbidden("Only admins can manage team members");

      await EventTeamMemberModel.findOneAndDelete({ eventId: event._id, userId });
      res.status(204).send();
    }),
  );
}
