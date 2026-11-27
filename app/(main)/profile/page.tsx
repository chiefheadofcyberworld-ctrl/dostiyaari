import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileEditor, type ProfileData } from "@/app/_components/profile-editor";

export default async function ProfilePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username, bio, dob, avatar_url")
    .eq("id", user.id)
    .single();

  const data: ProfileData = {
    fullName: profile?.full_name ?? "",
    username: profile?.username ?? "",
    bio: profile?.bio ?? null,
    dob: profile?.dob ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  };

  return (
    <div className="max-w-3xl mx-auto mt-4">
      <ProfileEditor profile={data} />
    </div>
  );
}