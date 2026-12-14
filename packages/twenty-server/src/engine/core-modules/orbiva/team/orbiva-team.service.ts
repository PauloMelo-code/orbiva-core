import { Injectable, Logger } from '@nestjs/common';

import { MEMBER_ROLE_UNIVERSAL_IDENTIFIER } from 'twenty-shared/constants';
import { isDefined } from 'twenty-shared/utils';

import {
  buildOrbivaTeamView,
  decideOrbivaRoleChange,
  ORBIVA_TEAM_MESSAGES,
  type OrbivaTeamMemberState,
  type OrbivaTeamMemberView,
  type OrbivaTeamRefusal,
  type OrbivaTeamView,
} from 'src/engine/core-modules/orbiva/team/orbiva-team.policy';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { buildSystemAuthContext } from 'src/engine/twenty-orm/utils/build-system-auth-context.util';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

// Append-only record of the orbiva-base app (teamRoleChange): written here, before the change.
export const ORBIVA_TEAM_ROLE_CHANGE_OBJECT_NAME = 'teamRoleChange';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type OrbivaTeamCaller = {
  workspaceId: string;
  workspaceMemberId: string | null;
  userWorkspaceId: string | null;
};

export type OrbivaTeamResult<T> =
  | { ok: true; value: T }
  | { ok: false; refusal: OrbivaTeamRefusal };

const refused = (
  status: number,
  message: string,
): OrbivaTeamResult<never> => ({ ok: false, refusal: { status, message } });

// The account's Dono changes a team member's role among the four client roles (orbiva-base),
// without the ROLES permission flag, which client roles never hold. The whole policy is in
// orbiva-team.policy.ts; this service reads the state, writes the audit record, then assigns
// the role through the core's own service (its checks still apply).
@Injectable()
export class OrbivaTeamService {
  private readonly logger = new Logger(OrbivaTeamService.name);
  // ponytail: serializes changes per workspace inside one server process; with more than one
  // server instance, two simultaneous changes could race (needs a database lock then).
  private readonly queues = new Map<string, Promise<unknown>>();

  constructor(
    private readonly workspaceCacheService: WorkspaceCacheService,
    private readonly workspaceOrmManager: WorkspaceOrmManager,
    private readonly roleAssignmentWriteService: RoleAssignmentWriteService,
  ) {}

  async list(caller: OrbivaTeamCaller): Promise<OrbivaTeamView> {
    const { members } = await this.loadState(caller.workspaceId);

    return buildOrbivaTeamView(members, caller.workspaceMemberId);
  }

  async setRole(
    caller: OrbivaTeamCaller,
    body: unknown,
  ): Promise<OrbivaTeamResult<OrbivaTeamMemberView>> {
    const workspaceMemberId = (body as Record<string, unknown> | null)
      ?.workspaceMemberId;
    const roleUniversalIdentifier = (body as Record<string, unknown> | null)
      ?.roleUniversalIdentifier;

    if (
      typeof workspaceMemberId !== 'string' ||
      !UUID.test(workspaceMemberId) ||
      typeof roleUniversalIdentifier !== 'string' ||
      !UUID.test(roleUniversalIdentifier)
    ) {
      return refused(400, ORBIVA_TEAM_MESSAGES.invalidRequest);
    }

    return this.serialize(caller.workspaceId, () =>
      this.applyRoleChange(caller, workspaceMemberId, roleUniversalIdentifier),
    );
  }

  private async applyRoleChange(
    caller: OrbivaTeamCaller,
    targetWorkspaceMemberId: string,
    roleUniversalIdentifier: string,
  ): Promise<OrbivaTeamResult<OrbivaTeamMemberView>> {
    const { workspaceId } = caller;
    const state = await this.loadState(workspaceId);
    const decision = decideOrbivaRoleChange({
      members: state.members,
      callerWorkspaceMemberId: caller.workspaceMemberId,
      targetWorkspaceMemberId,
      roleUniversalIdentifier,
    });

    if (decision.kind === 'refuse') {
      return { ok: false, refusal: decision.refusal };
    }

    const newRole = state.roleByUniversalIdentifier.get(roleUniversalIdentifier);

    if (!isDefined(newRole)) {
      return refused(409, ORBIVA_TEAM_MESSAGES.unavailable);
    }

    if (decision.kind === 'change') {
      // No audit object (orbiva-base older than 0.18): no change without its record.
      if (!state.hasAuditObject) {
        return refused(409, ORBIVA_TEAM_MESSAGES.unavailable);
      }

      try {
        await this.writeAuditRecord(workspaceId, {
          caller: decision.caller,
          target: decision.target,
          toRoleLabel: newRole.label,
        });
        await this.roleAssignmentWriteService.assignRoleToWorkspaceMember({
          workspaceId,
          workspaceMemberId: decision.target.workspaceMemberId,
          roleId: newRole.id,
          actingUserWorkspaceId: caller.userWorkspaceId ?? undefined,
        });
      } catch (error) {
        // The record stays: it says what was authorized and attempted. Logged without data.
        this.logger.error(
          `set-role ${workspaceId} failed: ${error instanceof Error ? error.name : 'Error'}`,
        );

        return refused(500, ORBIVA_TEAM_MESSAGES.failed);
      }
      this.logger.log(`set-role ${workspaceId}`);
    }

    return {
      ok: true,
      value: {
        id: decision.target.workspaceMemberId,
        name: decision.target.name,
        email: decision.target.email,
        roleLabel: newRole.label,
        canChange: true,
      },
    };
  }

  private async writeAuditRecord(
    workspaceId: string,
    {
      caller,
      target,
      toRoleLabel,
    }: {
      caller: OrbivaTeamMemberState;
      target: OrbivaTeamMemberState;
      toRoleLabel: string;
    },
  ): Promise<void> {
    const fromRoleLabel = target.roleLabel ?? 'Sem papel';

    await this.workspaceOrmManager.executeInWorkspaceContext(
      () =>
        this.workspaceOrmManager
          .getRepositoryWithoutPermissionChecks(
            ORBIVA_TEAM_ROLE_CHANGE_OBJECT_NAME,
          )
          .insert({
            name: `${target.name}: ${fromRoleLabel} → ${toRoleLabel}`,
            changedByName: caller.name,
            changedByMemberId: caller.workspaceMemberId,
            memberName: target.name,
            memberId: target.workspaceMemberId,
            fromRole: fromRoleLabel,
            toRole: toRoleLabel,
          }),
      buildSystemAuthContext(workspaceId),
    );
  }

  private async loadState(workspaceId: string): Promise<{
    members: OrbivaTeamMemberState[];
    roleByUniversalIdentifier: Map<string, { id: string; label: string }>;
    hasAuditObject: boolean;
  }> {
    const {
      flatRoleMaps,
      flatRoleTargetMaps,
      flatWorkspaceMemberMaps,
      objectIdByName,
    } = await this.workspaceCacheService.getOrRecompute(workspaceId, [
      'flatRoleMaps',
      'flatRoleTargetMaps',
      'flatWorkspaceMemberMaps',
      'objectIdByName',
    ]);

    const roles = Object.values(flatRoleMaps.byUniversalIdentifier).filter(
      isDefined,
    );
    const roleById = new Map(
      roles.map((role): [string, (typeof roles)[number]] => [role.id, role]),
    );
    // One role per member; system side effects are not assignments.
    const roleIdByUserWorkspaceId = new Map(
      Object.values(flatRoleTargetMaps.byUniversalIdentifier)
        .filter(isDefined)
        .filter(
          (roleTarget) =>
            isDefined(roleTarget.userWorkspaceId) &&
            !roleTarget.isSystemSideEffect,
        )
        .map((roleTarget): [string, string] => [
          roleTarget.userWorkspaceId as string,
          roleTarget.roleId,
        ]),
    );

    const members = Object.entries(flatWorkspaceMemberMaps.idByUserWorkspaceId)
      .map(([userWorkspaceId, workspaceMemberId]) => {
        const member = isDefined(workspaceMemberId)
          ? flatWorkspaceMemberMaps.byId[workspaceMemberId]
          : undefined;

        if (!isDefined(member) || isDefined(member.deletedAt)) {
          return undefined;
        }
        const roleId = roleIdByUserWorkspaceId.get(userWorkspaceId);
        const role = isDefined(roleId) ? roleById.get(roleId) : undefined;
        const fullName = [member.name?.firstName, member.name?.lastName]
          .filter((part) => isDefined(part) && part.trim() !== '')
          .join(' ')
          .trim();

        return {
          workspaceMemberId: member.id,
          userWorkspaceId,
          name: fullName !== '' ? fullName : (member.userEmail ?? ''),
          email: member.userEmail ?? '',
          roleUniversalIdentifier: role?.universalIdentifier ?? null,
          // Twenty's "Member" reads in Portuguese, like the client roles.
          roleLabel:
            role?.universalIdentifier === MEMBER_ROLE_UNIVERSAL_IDENTIFIER
              ? 'Membro'
              : (role?.label ?? null),
        };
      })
      .filter(isDefined);

    return {
      members,
      roleByUniversalIdentifier: new Map(
        roles.map((role): [string, { id: string; label: string }] => [
          role.universalIdentifier,
          { id: role.id, label: role.label },
        ]),
      ),
      hasAuditObject: isDefined(
        objectIdByName[ORBIVA_TEAM_ROLE_CHANGE_OBJECT_NAME],
      ),
    };
  }

  private serialize<T>(key: string, run: () => Promise<T>): Promise<T> {
    const next = (this.queues.get(key) ?? Promise.resolve())
      .catch(() => undefined)
      .then(run);

    this.queues.set(key, next);
    next
      .catch(() => undefined)
      .finally(() => {
        if (this.queues.get(key) === next) {
          this.queues.delete(key);
        }
      });

    return next;
  }
}
