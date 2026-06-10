import { NextResponse } from "next/server";
import { characters } from "@/lib/characters";

export async function GET() {
  const list = characters.map((c) => ({
    id: c.id,
    name: c.name,
    title: c.title,
    description: c.description,
    greeting: c.greeting,
    avatar: c.avatarLocal,
  }));
  return NextResponse.json(list);
}
