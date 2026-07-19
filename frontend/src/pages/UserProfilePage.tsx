import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getUserProfile } from "../api/profile";
import type { PublicProfile } from "../api/profile";
import { useAuth } from "../context/AuthContext";
import {
  MatchHistory,
  Row,
  dlStyle,
  fmtDate,
  pageStyle,
  sectionStyle,
  subTitleStyle,
} from "./ProfilePage";

// Public profile page — read-only view of another user's account (avatar,
// username, member since, match history). No email, no editing.
export function UserProfilePage(): JSX.Element {
  const { username } = useParams<{ username: string }>();
  const { accessToken } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    if (!accessToken || !username) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    getUserProfile(username, accessToken)
      .then((d) => {
        if (!cancelled) setProfile(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [username, accessToken]);

  return (
    <div style={pageStyle}>
      <h1 style={{ margin: 0 }}>Profile</h1>

      <section style={sectionStyle}>
        {loading && <p style={{ color: "#aaa" }}>Loading...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
        {profile && (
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
                src={`/users/${profile.id}/avatar`}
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
              <div style={{ fontWeight: 700 }}>{profile.username}</div>
            </div>

            <h3 style={subTitleStyle}>Identity</h3>
            <dl style={dlStyle}>
              <Row label="Username" value={profile.username} />
              <Row label="Member since" value={fmtDate(profile.createdAt)} />
            </dl>

            <MatchHistory profile={profile} />
          </>
        )}
      </section>
    </div>
  );
}
