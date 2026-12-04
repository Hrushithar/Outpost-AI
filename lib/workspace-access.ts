import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { workspaceOwnerId, workspaceOwnerSelect } from "@/lib/billing";

// Org workspaces are open to every member of that org; personal (org-less) ones only to their creator.
export async function getAccessibleWorkspaceOwner(workspaceId: string) {
  const { userId, orgId } = await auth();
  if (!userId) return null;

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: workspaceOwnerSelect,
  });
  if (!workspace) return null;

  const ownerId = workspaceOwnerId(workspace);
  if (!workspace.clerkOrgId) return ownerId === userId ? ownerId : null;
  if (ownerId === orgId) return ownerId;

  // The session only knows the active org, so check full membership for links into another org.
  const clerk = await clerkClient();
  const { data: memberships } = await clerk.users.getOrganizationMembershipList({ userId, limit: 100 });
  return memberships.some((m) => m.organization.id === ownerId) ? ownerId : null;
}

export async function canAccessWorkspace(workspaceId: string) {
  return (await getAccessibleWorkspaceOwner(workspaceId)) !== null;
}
