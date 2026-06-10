import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json({ error: '用户名和密码不能为空' }, { status: 400 });
    }

    if (username.length < 2 || username.length > 50) {
      return NextResponse.json({ error: '用户名长度需要在2-50个字符之间' }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: '密码长度不能少于6位' }, { status: 400 });
    }

    const client = getSupabaseClient();

    // Check if username already exists
    const { data: existing, error: queryError } = await client
      .from('users')
      .select('id')
      .eq('username', username)
      .maybeSingle();

    if (queryError) {
      return NextResponse.json({ error: '注册失败，请稍后重试' }, { status: 500 });
    }

    if (existing) {
      return NextResponse.json({ error: '用户名已存在' }, { status: 409 });
    }

    // Hash password with bcrypt
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insert user
    const { data: newUser, error: insertError } = await client
      .from('users')
      .insert({ username, password: hashedPassword })
      .select('id, username, created_at')
      .single();

    if (insertError) {
      return NextResponse.json({ error: '注册失败，请稍后重试' }, { status: 500 });
    }

    return NextResponse.json({
      user: { id: newUser.id, username: newUser.username },
      message: '注册成功',
    });
  } catch {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
