"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{
    id: number;
    username: string;
  } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        setCurrentUser(JSON.parse(userStr));
      } catch {
        setCurrentUser(null);
      }
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("user");
    setCurrentUser(null);
    router.push("/login");
  };

  if (!mounted) return null;

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-100">
      <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
        {/* Left: App name */}
        <button
          onClick={() => router.push("/")}
          className="text-sm font-semibold text-gray-800 hover:text-pink-500 transition"
        >
          纸片人男友
        </button>

        {/* Right: Auth state */}
        <div className="flex items-center gap-3">
          {currentUser ? (
            <>
              <button
                onClick={() => router.push("/profile")}
                className="text-xs text-gray-500 hover:text-pink-500 transition"
              >
                {currentUser.username}
              </button>
              <button
                onClick={handleLogout}
                className="text-xs text-gray-400 hover:text-pink-500 transition"
              >
                退出登录
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => router.push("/login")}
                className="text-xs text-pink-500 hover:text-pink-600 transition font-medium"
              >
                登录
              </button>
              <button
                onClick={() => router.push("/register")}
                className="text-xs px-3 py-1 bg-pink-500 text-white rounded-full hover:bg-pink-600 transition font-medium"
              >
                注册
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
