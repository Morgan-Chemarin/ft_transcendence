import React, { useEffect, useState } from "react";
import { getMyProfile, updateProfile, uploadAvatar } from "../api/profile";
import type {
  MyProfile,
  ProfileFields,
  UpdateProfileInput,
} from "../api/profile";
// import { fetchAvatar } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { getFriends, type Friend } from "../api/friends";
import { useNavigate } from "react-router-dom";

// Profile page — a read-only view of the authenticated user's account details
// plus an edit form (PATCH /users/me).
export function ProfilePage(): JSX.Element {
  const { user, login: setAuthUser, accessToken } = useAuth();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  // const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<Friend[]>([]);
  // Cache-busting: changing this value forces the browser to reload the avatar
  // image after an upload, since its URL is otherwise identical.
  const [avatarVersion, setAvatarVersion] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    // On lance les deux requêtes
    const p1 = getMyProfile(accessToken)
      .then((d) => {
        if (!cancelled) setProfile(d);
      })
      .catch((e) => {
        if (!cancelled) setError("Err Profile: " + e.message);
      });

    const p2 = getFriends(accessToken)
      .then((f) => {
        console.log("✅ MISE A JOUR DU STATE FRIENDS AVEC :", f);
        if (!cancelled) setFriends(f);
      })
      .catch((e) => {
        console.error("❌ ERREUR GETFRIENDS :", e);
        if (!cancelled) setError("Err Friends: " + e.message);
      });

    // On attend que les deux soient finies (bien ou mal)
    Promise.allSettled([p1, p2]).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  // useEffect(() => {
  //   let cancelled = false;

  //   if (!data?.user?.id) {
  //     setAvatarUrl(null);
  //     return;
  //   }

  //   fetchAvatar(data.user.id)
  //     .then((res) => {
  //       if (cancelled) return;
  //       setAvatarUrl(
  //         res.avatarUrl ? `/uploads/avatars/${res.avatarUrl}` : null,
  //       );
  //     })
  //     .catch(() => {
  //       if (!cancelled) setAvatarUrl(null);
  //     });

  //   return () => {
  //     cancelled = true;
  //   };
  // }, [data?.user?.id]);

  const handleSaved = (updated: ProfileFields) => {
    setProfile((prev) => (prev ? { ...prev, ...updated } : prev));

    if (user) {
      setAuthUser({
        ...user,
        username: updated.username,
        email: updated.email ?? user.email,
      });
    }
  };

  return (
    <div style={pageStyle}>
      <h1 style={{ margin: 0 }}>Profile</h1>

      <section style={sectionStyle}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Account</h2>
        <p style={{ color: "#aaa", marginTop: 0 }}>Your account details.</p>

        {loading && <p style={{ color: "#aaa" }}>Loading...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
        {profile && (
          <>
            <DataView
              profile={profile}
              avatarUrl={`/users/${profile.id}/avatar?v=${avatarVersion}`}
              friends={friends}
              accessToken={accessToken}
              onAvatarChange={() => setAvatarVersion(Date.now())}
            />
            <EditProfile
              current={{ username: profile.username, email: profile.email }}
              onSaved={handleSaved}
              accessToken={accessToken}
            />
          </>
        )}
      </section>
    </div>
  );
}

function DataView({
  profile,
  avatarUrl,
  friends,
  accessToken,
  onAvatarChange,
}: {
  profile: MyProfile;
  avatarUrl: string | null;
  friends: Friend[];
  accessToken: string | null;
  onAvatarChange: () => void;
}): JSX.Element {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Reset so selecting the same file again re-triggers.
    if (!file || !accessToken) return;

    setUploadError(null);
    setUploading(true);
    try {
      await uploadAvatar(file, accessToken);
      onAvatarChange();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          marginBottom: 12,
        }}
      >
        <img
          src={avatarUrl}
          alt="Profile avatar"
          style={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            objectFit: "cover",
            border: "1px solid #444",
            background: "#111",
          }}
        />
        <div>
          <div style={{ fontWeight: 700 }}>{profile.username}</div>
          <div style={{ color: "#aaa", fontSize: 13 }}>{profile.email}</div>
          <label style={uploadLabelStyle}>
            {uploading ? "Uploading..." : "Change avatar"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFile}
              disabled={uploading}
              style={{ display: "none" }}
            />
          </label>
          {uploadError && (
            <div style={{ color: "#ff6b6b", fontSize: 13, marginTop: 4 }}>
              {uploadError}
            </div>
          )}
        </div>
      </div>

      <h3 style={subTitleStyle}>Identity</h3>
      <dl style={dlStyle}>
        <Row label="Username" value={profile.username} />
        <Row label="Email" value={profile.email} />
        <Row label="Member since" value={fmtDate(profile.createdAt)} />
      </dl>
    </>
  );
}

function EditProfile({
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
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!accessToken) {
      setError("Not authenticated");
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
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} style={formStyle}>
      <h3 style={subTitleStyle}>Edit profile</h3>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        style={inputStyle}
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        style={inputStyle}
      />
      {error && <p style={{ color: "#ff6b6b", margin: 0 }}>{error}</p>}
      {saved && <p style={{ color: "#5cd67a", margin: 0 }}>Saved.</p>}
      <button type="submit" disabled={saving} style={saveBtnStyle}>
        {saving ? "..." : "Save changes"}
      </button>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div style={rowStyle}>
      <dt style={{ color: "#888", minWidth: 160 }}>{label}</dt>
      <dd style={{ margin: 0 }}>{value}</dd>
    </div>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB");
}

const pageStyle: React.CSSProperties = {
  minHeight: "100%",
  background: "#1a1a1a",
  color: "#fff",
  display: "flex",
  flexDirection: "column",
  gap: 16,
  padding: 24,
};

const sectionStyle: React.CSSProperties = {
  background: "#242424",
  border: "1px solid #333",
  borderRadius: 12,
  padding: 20,
  maxWidth: 640,
};

const subTitleStyle: React.CSSProperties = {
  fontSize: 15,
  color: "#ccc",
  margin: "16px 0 8px",
};

const dlStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  margin: 0,
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
};

const formStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  maxWidth: 320,
  marginTop: 8,
};

const inputStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#1a1a1a",
  color: "#fff",
};

const uploadLabelStyle: React.CSSProperties = {
  display: "inline-block",
  marginTop: 6,
  padding: "4px 10px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#1a1a1a",
  color: "#ccc",
  fontSize: 13,
  cursor: "pointer",
};

const saveBtnStyle: React.CSSProperties = {
  alignSelf: "flex-start",
  padding: "8px 14px",
  borderRadius: 6,
  border: "none",
  background: "#646cff",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
};
