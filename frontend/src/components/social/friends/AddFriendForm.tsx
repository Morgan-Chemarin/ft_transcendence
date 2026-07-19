import React from "react";
import { type SearchedUser } from "../../../api/friends";

type AddFriendFormProps = {
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onSearchUsersByUsername: (e: React.FormEvent) => void;
  searchResults: SearchedUser[];
  onAddFriend: (userId: number) => void;
  disabled: boolean;
  searching: boolean;
};

export function AddFriendForm({
  searchQuery,
  onSearchQueryChange,
  onSearchUsersByUsername,
  searchResults,
  onAddFriend,
  disabled,
  searching,
}: AddFriendFormProps): JSX.Element {
  return (
    <div className="bg-black/20 p-4">
      
      {/* query pour rechercher par username */}
      <form onSubmit={onSearchUsersByUsername} className="flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Rechercher par pseudo..."
          disabled={disabled}
          className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={disabled || searching || !searchQuery.trim()}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-500/40"
        >
          {searching ? "Recherche..." : "Rechercher"}
        </button>
      </form>

      {/* resultats */}
      {searchResults.length > 0 && (
        <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
          <p className="text-xs font-semibold text-gray-400">Résultats :</p>
          {searchResults.map((user) => (
            <div
              key={user.id}
              className="flex items-center justify-between rounded bg-white/5 px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2">

                <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/30 text-[10px] font-bold text-indigo-200">
                  {user.username.charAt(0).toUpperCase()}
                  <img
                    src={`/users/${user.id}/avatar`}
                    alt=""
                    className="absolute inset-0 h-full w-full rounded-full object-cover bg-indigo-500/30"
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                  />
                </div>

                <span className="font-medium text-white">{user.username}</span>
              </div>
              
              <button
                type="button"
                onClick={() => onAddFriend(user.id)}
                disabled={disabled}
                className="rounded bg-indigo-600 px-3 py-1 text-xs text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Ajouter
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}