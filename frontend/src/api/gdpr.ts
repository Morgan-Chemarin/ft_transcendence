// Appels RGPD. Auth = header Bearer (cf. backend jwt.strategy :
// ExtractJwt.fromAuthHeaderAsBearerToken). Le token est pose au login dans localStorage.

// Une partie, vue depuis l'export. Selon la couleur jouee, seul l'ID de l'adversaire
// est present (whiteId OU blackId) — cf. le select du backend (gdpr.service).
export interface GameRecord {
  id: number;
  result: string;
  createdAt: string;
  whiteId?: number | null;
  blackId?: number | null;
}

// Type aligne sur GdprService.exportData. A garder synchro si le select evolue.
export interface MyData {
  exportedAt: string;
  schemaVersion: number;
  user: {
    id: number;
    username: string;
    email: string | null;
    anonymized: boolean;
    createdAt: string;
    gamesAsWhite: GameRecord[];
    gamesAsBlack: GameRecord[];
  };
}

export async function getMyData(): Promise<MyData> {
  const token = localStorage.getItem("accessToken");
  if (!token) throw new Error("Non authentifie");

  const res = await fetch("/users/me/gdpr", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Session expiree, reconnecte-toi");
    throw new Error(`Erreur ${res.status}`);
  }
  return (await res.json()) as MyData;
}
