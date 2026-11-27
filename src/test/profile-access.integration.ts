import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Run in a browser with a newly created, disposable signed-in test account. */
export async function verifyProfileAccess(client: SupabaseClient<Database>) {
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) throw new Error("A verified test account is required");
  const id = auth.user.id;

  const own = await client
    .from("profiles")
    .select("id,display_name,avatar_url")
    .eq("id", id)
    .single();
  if (own.error || own.data.id !== id)
    throw new Error("Signup must automatically create the owner's profile");
  const metadata = auth.user.user_metadata;
  const expectedName = metadata["full_name"] ?? metadata["name"] ?? "";
  const expectedAvatar = metadata["avatar_url"] ?? metadata["picture"] ?? null;
  if (own.data.display_name !== expectedName || own.data.avatar_url !== expectedAvatar) {
    throw new Error("Signup profile must copy the available name and avatar");
  }

  const others = await client.from("profiles").select("id").neq("id", id);
  if (others.error || others.data.length !== 0)
    throw new Error("Other users' profiles must remain private");
  const foreignWrite = await client
    .from("profiles")
    .update({ display_name: "Forbidden test update" })
    .neq("id", id)
    .select("id");
  if (foreignWrite.error || foreignWrite.data.length !== 0)
    throw new Error("Users must not update other profiles");

  try {
    const write = await client
      .from("profiles")
      .update({ display_name: "Profile access test" })
      .eq("id", id)
      .select("display_name")
      .single();
    if (write.error || write.data.display_name !== "Profile access test")
      throw new Error("Owners must be able to update their own profiles");
  } finally {
    const restore = await client
      .from("profiles")
      .update({ display_name: own.data.display_name })
      .eq("id", id);
    if (restore.error) throw new Error("Could not restore the test profile");
  }
  return {
    profileCreated: true,
    metadataCopied: true,
    otherProfilesPrivate: true,
    ownerUpdateVerified: true,
  };
}
