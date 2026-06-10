import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// GET /api/game-records?userId=xxx&characterId=yyy
// 查询用户的游戏记录
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const characterId = searchParams.get('characterId');

    if (!userId) {
      return NextResponse.json({ error: '缺少 userId 参数' }, { status: 400 });
    }

    const client = getSupabaseClient();

    let query = client
      .from('game_records')
      .select('*')
      .eq('user_id', parseInt(userId))
      .order('achieved_at', { ascending: false });

    if (characterId) {
      query = query.eq('character_id', characterId);
    }

    const { data: records, error } = await query;

    if (error) {
      console.error('查询游戏记录失败:', error);
      return NextResponse.json({ error: '查询游戏记录失败' }, { status: 500 });
    }

    return NextResponse.json({ records });
  } catch (error) {
    console.error('查询游戏记录失败:', error);
    return NextResponse.json({ error: '查询游戏记录失败' }, { status: 500 });
  }
}

// POST /api/game-records
// 保存游戏记录（亲密度里程碑）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, characterId, intimacyLevel, milestoneName, totalRounds } = body;

    if (!userId || !characterId || !intimacyLevel || !milestoneName || totalRounds === undefined) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    const client = getSupabaseClient();

    // 检查是否已有相同里程碑记录（避免重复）
    const { data: existing } = await client
      .from('game_records')
      .select('id')
      .eq('user_id', userId)
      .eq('character_id', characterId)
      .eq('intimacy_level', intimacyLevel)
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json({ message: '该里程碑已记录', record: existing[0] });
    }

    const { data: record, error } = await client
      .from('game_records')
      .insert({
        user_id: userId,
        character_id: characterId,
        intimacy_level: intimacyLevel,
        milestone_name: milestoneName,
        total_rounds: totalRounds,
      })
      .select()
      .single();

    if (error) {
      console.error('保存游戏记录失败:', error);
      return NextResponse.json({ error: '保存游戏记录失败' }, { status: 500 });
    }

    return NextResponse.json({ message: '游戏记录已保存', record });
  } catch (error) {
    console.error('保存游戏记录失败:', error);
    return NextResponse.json({ error: '保存游戏记录失败' }, { status: 500 });
  }
}
