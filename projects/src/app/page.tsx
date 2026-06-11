"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface CharacterInfo {
  id: string;
  name: string;
  title: string;
  description: string;
  greeting: string;
  avatar: string;
}

export default function HomePage() {
  const router = useRouter();
  const [characters, setCharacters] = useState<CharacterInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    setIsLoggedIn(!!userStr);

    fetch("/api/characters")
      .then((res) => res.json())
      .then((data) => {
        setCharacters(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSelect = (charId: string) => {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }
    router.push(`/chat/${charId}`);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-rose-50 via-pink-50 to-orange-50" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-pink-200/30 rounded-full blur-3xl -translate-y-1/2" />

      <div className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-purple-600 mb-2">
            纸片人男友
          </h1>
          <p className="text-sm text-gray-500">
            选择你心仪的虚拟男友，开始沉浸式聊天
          </p>
        </div>

        {/* Leaderboard entry */}
        <div className="mb-4">
          <button
            onClick={() => {
              if (!isLoggedIn) {
                router.push("/login");
                return;
              }
              router.push("/leaderboard");
            }}
            className="w-full bg-gradient-to-r from-amber-50 to-orange-50 backdrop-blur-sm rounded-xl p-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-all duration-300 hover:scale-[1.01] active:scale-[0.99] border border-amber-100/50"
          >
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center flex-shrink-0">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path
                  d="M10 2L12.5 7.5H17.5L13.5 11L15 16.5L10 13L5 16.5L6.5 11L2.5 7.5H7.5L10 2Z"
                  fill="white"
                  stroke="white"
                  strokeWidth="0.5"
                />
              </svg>
            </div>
            <div className="flex-1 text-left">
              <span className="font-semibold text-gray-800 text-sm">
                排行榜
              </span>
              <p className="text-xs text-gray-500">
                查看最受欢迎的虚拟男友
              </p>
            </div>
            <div className="text-amber-400 flex-shrink-0">
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
              >
                <path
                  d="M7 4l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </button>
        </div>

        {/* Character cards */}
        <div className="space-y-4">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block w-6 h-6 border-2 border-pink-300 border-t-pink-500 rounded-full animate-spin" />
            </div>
          ) : (
            characters.map((char) => (
              <button
                key={char.id}
                onClick={() => handleSelect(char.id)}
                className="w-full bg-white/80 backdrop-blur-sm rounded-2xl p-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] text-left border border-pink-100/50"
              >
                {/* Avatar */}
                <div className="w-16 h-16 rounded-full overflow-hidden flex-shrink-0 ring-2 ring-pink-200/50">
                  <img
                    src={char.avatar}
                    alt={char.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-gray-800">
                      {char.name}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-pink-50 text-pink-500 font-medium">
                      {char.title}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 line-clamp-2">
                    {char.description}
                  </p>
                </div>

                {/* Arrow */}
                <div className="text-pink-300 flex-shrink-0">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    fill="none"
                  >
                    <path
                      d="M7 4l6 6-6 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Footer hint */}
        {!isLoggedIn && (
          <p className="text-center text-xs text-gray-400 mt-8">
            登录后即可开始聊天
          </p>
        )}
      </div>
    </div>
  );
}
