"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface GameRecord {
  id: number;
  user_id: number;
  character_id: string;
  intimacy_level: number;
  milestone_name: string;
  total_rounds: number;
  achieved_at: string;
}

interface CharacterInfo {
  id: string;
  name: string;
  title: string;
  avatar: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; username: string } | null>(null);
  const [records, setRecords] = useState<GameRecord[]>([]);
  const [characters, setCharacters] = useState<CharacterInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      router.push("/login");
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);

    // Fetch characters and game records in parallel
    Promise.all([
      fetch("/api/characters").then((r) => r.json()),
      fetch(`/api/game-records?userId=${userData.id}`).then((r) => r.json()),
    ])
      .then(([charsData, recordsData]) => {
        setCharacters(charsData);
        setRecords(recordsData.records || []);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [router]);

  const getCharacterInfo = (charId: string) => {
    return characters.find((c) => c.id === charId);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getLevelEmoji = (level: number) => {
    const emojis: Record<number, string> = {
      2: "👋",
      3: "🤝",
      4: "💕",
      5: "💗",
      6: "💘",
    };
    return emojis[level] || "✨";
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F5]">
        <div className="w-6 h-6 border-2 border-pink-300 border-t-pink-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#F5F5F5] max-w-lg mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-br from-pink-400 to-rose-500 px-6 pt-12 pb-8">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-white/30 flex items-center justify-center text-white text-2xl font-bold">
            {user.username.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{user.username}</h1>
            <p className="text-white/80 text-sm">游戏记录</p>
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="px-4 -mt-4">
        <div className="bg-white rounded-2xl shadow-sm p-4 flex justify-around">
          <div className="text-center">
            <div className="text-2xl font-bold text-pink-500">
              {records.length}
            </div>
            <div className="text-xs text-gray-500 mt-1">达成里程碑</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-pink-500">
              {new Set(records.map((r) => r.character_id)).size}
            </div>
            <div className="text-xs text-gray-500 mt-1">互动角色</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-pink-500">
              {records.reduce((max, r) => Math.max(max, r.intimacy_level), 0)}
            </div>
            <div className="text-xs text-gray-500 mt-1">最高等级</div>
          </div>
        </div>
      </div>

      {/* Records List */}
      <div className="px-4 py-4">
        <h2 className="text-base font-semibold text-gray-800 mb-3 px-1">
          亲密度里程碑
        </h2>

        {records.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">
            <div className="text-4xl mb-3">💬</div>
            <p className="text-gray-500 text-sm">
              还没有游戏记录
            </p>
            <p className="text-gray-400 text-xs mt-1">
              去和心仪的TA聊天吧，亲密度升级后会自动记录
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-4 px-6 py-2 bg-pink-400 text-white rounded-full text-sm font-medium hover:bg-pink-500 transition-colors"
            >
              去聊天
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {records.map((record) => {
              const charInfo = getCharacterInfo(record.character_id);
              return (
                <div
                  key={record.id}
                  className="bg-white rounded-2xl shadow-sm p-4 flex items-center gap-3"
                >
                  {/* Character avatar */}
                  {charInfo && (
                    <div className="w-12 h-12 rounded-full overflow-hidden flex-shrink-0">
                      <img
                        src={charInfo.avatar}
                        alt={charInfo.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* Record info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-gray-800">
                        {charInfo?.name || record.character_id}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-pink-50 text-pink-500 font-medium">
                        {getLevelEmoji(record.intimacy_level)}{" "}
                        {record.milestone_name}
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      对话 {record.total_rounds} 轮达成 ·{" "}
                      {formatDate(record.achieved_at)}
                    </div>
                  </div>

                  {/* Level badge */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-400 to-rose-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    Lv{record.intimacy_level}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
