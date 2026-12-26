"use client";

import { useActionState, useRef, useState } from "react";
import {
  User,
  AtSign,
  AlignLeft,
  Calendar,
  ImageIcon,
  Pencil,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Upload,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateProfile, type UpdateProfileState } from "@/app/(main)/profile/actions";

export type ProfileData = {
  fullName: string;
  username: string;
  bio: string | null;
  dob: string | null;
  avatarUrl: string | null;
};

const initialState: UpdateProfileState = { error: null, success: false };

function formatDob(dob: string | null): string {
  if (!dob) return "Not provided";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!match) return dob;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return dob;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function ProfileEditor({ profile }: { profile: ProfileData }) {
  const [editing, setEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSuccess, setAvatarSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const [state, formAction, isPending] = useActionState(
    updateProfile,
    initialState
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setAvatarError("Only JPG, PNG and WebP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("Image must be 5 MB or smaller.");
      return;
    }
    setPreview(URL.createObjectURL(file));
    setShowMenu(false);
    setUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      const publicUrl = `${urlData.publicUrl}?v=${Date.now()}`;
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", user.id);
      if (updateError) throw updateError;
      setAvatarUrl(publicUrl);
      setPreview(null);
      setAvatarSuccess(true);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Upload failed.");
      setPreview(null);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setAvatarError(null);
    setConfirmRemove(false);
    setRemoving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { data: files } = await supabase.storage
        .from("avatars")
        .list(user.id);
      if (files && files.length) {
        await supabase.storage
          .from("avatars")
          .remove(files.map((f) => `${user.id}/${f.name}`));
      }
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: null })
        .eq("id", user.id);
      if (updateError) throw updateError;
      setAvatarUrl(null);
      setAvatarSuccess(true);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Removal failed.");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-96 -translate-x-1/2 rounded-full bg-blue-600/10 blur-[120px]" />

      <div className="relative z-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 mb-8">
          <div className="relative w-20 h-20 shrink-0">
            <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700">
              {preview ? (
                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              ) : avatarUrl ? (
                <img src={avatarUrl} alt={profile.username} className="w-full h-full object-cover" />
              ) : (
                <User size={34} className="text-slate-400" />
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowMenu((v) => !v)}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center border-2 border-slate-900"
              aria-label="Edit avatar"
            >
              {uploading || removing ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={14} />}
            </button>
            {showMenu && (
              <div className="absolute top-24 left-0 bg-slate-900 border border-slate-800 rounded-xl shadow-xl z-20 w-48 overflow-hidden">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                >
                  <Upload size={14} /> Upload photo
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      setConfirmRemove(true);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <Trash2 size={14} /> Remove photo
                  </button>
                )}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-white">Profile Settings</h2>
            <p className="text-sm text-slate-400">
              Update your photo, display name, username, and bio.
            </p>
          </div>

          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 text-sm font-semibold transition-all shrink-0"
            >
              <Pencil size={16} />
              Edit Profile
            </button>
          )}
        </div>

        {/* Feedback messages */}
        {state.success && !editing && (
          <div
            role="status"
            className="bg-green-500/10 border border-green-500/40 text-green-400 p-3 rounded-lg text-sm mb-6 flex items-start gap-3"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>Your profile has been updated.</p>
          </div>
        )}

        {avatarError && (
          <div role="alert" className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-6 flex items-start gap-3">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{avatarError}</p>
          </div>
        )}
        {avatarSuccess && (
          <div role="status" className="bg-green-500/10 border border-green-500/40 text-green-400 p-3 rounded-lg text-sm mb-6 flex items-start gap-3">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>Profile picture updated.</p>
          </div>
        )}
        {state.error && (
          <div
            role="alert"
            className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-6 flex items-start gap-3"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{state.error}</p>
          </div>
        )}

        {editing ? (
          <form action={formAction} className="space-y-5">
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Full Name
              </label>
              <div className="relative">
                <User
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                  defaultValue={profile.fullName}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  placeholder="John Doe"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Username
              </label>
              <div className="relative">
                <AtSign
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                  defaultValue={profile.username}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  placeholder="johndoe_99"
                />
              </div>
              <p className="text-xs text-slate-500 mt-2 ml-1">
                3–20 characters. Letters, numbers and underscores only.
              </p>
            </div>

            <div>
              <label
                htmlFor="bio"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Bio
              </label>
              <div className="relative">
                <AlignLeft
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />
                <textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  maxLength={160}
                  defaultValue={profile.bio ?? ""}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all resize-none"
                  placeholder="Tell people a little about yourself..."
                />
              </div>
              <p className="text-xs text-slate-500 mt-2 ml-1">
                Up to 160 characters.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isPending ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : null}
                {isPending ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={isPending}
                className="sm:w-auto px-6 py-3 rounded-xl border border-slate-700 bg-slate-900/60 hover:bg-slate-800 text-slate-200 font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                <X size={18} />
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <Field
              icon={<AlignLeft size={20} />}
              label="Bio"
              value={profile.bio || "No bio yet."}
            />
            <Field
              icon={<Calendar size={20} />}
              label="Date of Birth"
              value={formatDob(profile.dob)}
            />
            <div className="flex items-start gap-3 text-sm text-slate-500 border-t border-slate-800/60 pt-5">
              <ImageIcon size={18} className="mt-0.5 shrink-0" />
              <p>Use the avatar control to upload, change or remove your profile picture.</p>
            </div>
          </div>
        )}
      </div>
      {confirmRemove && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full">
            <h3 className="text-white font-semibold mb-2">Remove profile picture?</h3>
            <p className="text-slate-400 text-sm mb-5">This will delete your current avatar.</p>
            <div className="flex gap-3">
              <button onClick={handleRemove} className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2 rounded-xl text-sm font-semibold">
                Remove
              </button>
              <button onClick={() => setConfirmRemove(false)} className="flex-1 border border-slate-700 text-slate-200 py-2 rounded-xl text-sm font-semibold">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function Field({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="text-slate-500 mt-0.5">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">
          {label}
        </p>
        <p className="text-slate-200 break-words">{value}</p>
      </div>
    </div>
  );
}
