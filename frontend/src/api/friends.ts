export interface Friend {
  id: number;
  username: string;
  avatarUrl: string;
  status: "ONLINE" | "OFFLINE";
}

export async function getFriends(token: string): Promise<Friend[]> {
  const res = await fetch("/friends/list", {
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    },
  });

  // On vérifie le texte brut AVANT de le parser en JSON
  const text = await res.text(); 
  console.log("TEXTE BRUT REÇU PAR LE FRONT :", text);

  // On parse manuellement
  try {
    const data = JSON.parse(text);
    console.log("ARRAY FINAL ENVOYÉ À REACT :", data, "Length:", data.length);
    return data;
  } catch (e) {
    console.error("CE N'EST PAS DU JSON VALIDE !", text);
    throw new Error("Invalid JSON response");
  }
}