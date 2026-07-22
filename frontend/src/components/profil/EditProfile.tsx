import React, { useState } from "react";
import { updateProfile } from "../../api/profile";
import type { ProfileFields, UpdateProfileInput } from "../../api/profile";
import { showToast } from "../../lib/toast";

export function EditProfile({
  current,
  onSaved,
  accessToken,
}: {
  current: { username: string; email: string };
  onSaved: (p: ProfileFields) => void;
  accessToken: string | null;
}): JSX.Element {
  const [username, setUsername] = useState(current.username);
  const [email, setEmail] = useState(current.email);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accessToken) {
      showToast("Not authenticated", "error");
      return;
    }

    // Send only the fields that actually changed.
    const input: UpdateProfileInput = {};
    if (username !== current.username) input.username = username;
    if (email !== current.email) input.email = email;
    if (Object.keys(input).length === 0) return;

    setSaving(true);
    try {
      const updated = await updateProfile(input, accessToken);
      onSaved(updated);
      showToast("Profile updated.", "success");
    } catch (err) {
      const apiMsg = err?.response?.data?.message;
      let msg = "Updating error";

      if (Array.isArray(apiMsg) && apiMsg.length > 0) {
        msg = apiMsg.join("\n");
      } else if (typeof apiMsg === "string") {
        msg = apiMsg;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-2 flex max-w-xs flex-col gap-2.5">
      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">Edit profile</h3>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        className="rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-3 py-2.5 text-tavern-cream outline-none focus:border-tavern-gold"
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        className="rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-3 py-2.5 text-tavern-cream outline-none focus:border-tavern-gold"
      />
      <button
        type="submit"
        disabled={saving}
        className="self-start rounded-md border-2 border-tavern-gold bg-tavern-ink px-3.5 py-2 font-semibold text-tavern-cream transition hover:bg-tavern-gold hover:text-tavern-black disabled:opacity-60"
      >
        {saving ? "..." : "Save changes"}
      </button>
    </form>
  );
}