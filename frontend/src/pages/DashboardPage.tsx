import { SocialSection } from "../components/social/SocialSection";
import { ChatSection } from "../components/social/chat/ChatSection";

export function DashboardPage(): JSX.Element {
  return (
    <div className="min-h-screen flex flex-col  items-center px-4 sm:px-6">
      <h1 className="pt-6 md:pt-12 text-3xl md:text-5xl font-bold text-center">Transcendence</h1>

      <p className="mt-3 text-lg text-gray-400 text-center">
        <span className="text-white font-semibold">Play beyond the </span>
        <span className="text-indigo-400 font-semibold">Blindspot</span>
      </p>

      <div className="flex items-center gap-4 mt-6">
        <button
          className="w-full max-w-md p-6 bg-white/5 hover:bg-white/10 rounded-lg shadow-md cursor-pointer text-left"
        >
          <div className="text-xl font-semibold">Mode Solo</div>
          <div className="text-sm text-gray-400 mt-1">Entraînez-vous contre l'IA ou le chrono</div>
        </button>

        <button
          className="w-full max-w-md p-6 bg-white/5 hover:bg-white/10 rounded-lg shadow-md cursor-pointer text-left"
        >
          <div className="text-xl font-semibold">Multijoueur</div>
          <div className="text-sm text-gray-400 mt-1">Jouez avec vos amis en ligne</div>
        </button>
      </div>

      <SocialSection />
      <ChatSection />
    </div>
  );
}