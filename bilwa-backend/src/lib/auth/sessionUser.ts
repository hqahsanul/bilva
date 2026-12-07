/** API session shape returned from login / OAuth / verify endpoints. */
export function toSessionUser(user: {
  pub_id?: string;
  id?: string;
  name: string;
  email: string;
  role: string;
  emailVerifiedAt?: Date | string | null;
}) {
  const id = user.pub_id ?? user.id;
  if (!id) throw new Error("Missing user id");
  const emailVerifiedAt =
    user.emailVerifiedAt instanceof Date
      ? user.emailVerifiedAt.toISOString()
      : user.emailVerifiedAt ?? null;
  return { id, name: user.name, email: user.email, role: user.role, emailVerifiedAt };
}
