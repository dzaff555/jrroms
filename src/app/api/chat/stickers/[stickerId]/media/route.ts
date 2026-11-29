import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/auth';
import { query } from '@/lib/database/db';
import { isSupportedChatPhotoType } from '@/lib/storage/chat-photos';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ stickerId: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }
    const { stickerId: stickerIdParam } = await params;
    if (!/^\d+$/.test(stickerIdParam) || !Number.isSafeInteger(Number(stickerIdParam))) {
      return NextResponse.json({ success: false, error: 'ID stiker tidak valid.' }, { status: 400 });
    }

    const stickers = await query<{
      status: string;
      role: string;
      image_type: string | null;
      image_data: Buffer | null;
    }[]>(
      `SELECT users.status, users.role, stickers.image_type, stickers.image_data
       FROM users
       LEFT JOIN chat_favorite_stickers AS stickers
         ON stickers.id = ? AND stickers.user_id = users.id
       WHERE users.id = ?
       LIMIT 1`,
      [Number(stickerIdParam), session.id]
    );
    const sticker = stickers[0];
    if (!sticker || sticker.status !== 'ACTIVE' || !['USER', 'ADMIN', 'DEVELOPER', 'INACTIVE'].includes(sticker.role)) {
      return NextResponse.json({ success: false, error: 'Akses chat tidak diizinkan.' }, { status: 403 });
    }

    if (!sticker.image_type || !sticker.image_data || !isSupportedChatPhotoType(sticker.image_type)) {
      return NextResponse.json({ success: false, error: 'Stiker favorit tidak ditemukan.' }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(sticker.image_data), {
      headers: {
        'Content-Type': sticker.image_type,
        'Content-Length': String(sticker.image_data.byteLength),
        'Cache-Control': 'private, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: unknown) {
    console.error('[Chat Favorite Sticker Media GET Error]:', error);
    return NextResponse.json({ success: false, error: 'Gagal memuat stiker favorit.' }, { status: 500 });
  }
}
