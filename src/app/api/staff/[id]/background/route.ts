import { getSessionUser } from '@/lib/auth/auth';
import { query } from '@/lib/database/db';
import { parseProfileBackgroundDataUrl } from '@/lib/profile/background';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return Response.json({ success: false, error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const { id } = await params;
    const userId = Number(id);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return Response.json({ success: false, error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const users = await query<{ profile_background: string | null }[]>(
      `SELECT profile_background FROM users
       WHERE id = ? AND (status = 'ACTIVE' OR ? = 'ADMIN')
       LIMIT 1`,
      [userId, session.role]
    );
    const background = users[0]?.profile_background;
    const parsedBackground = background
      ? parseProfileBackgroundDataUrl(background)
      : null;

    if (!parsedBackground) {
      return Response.json(
        { success: false, error: 'Background profil tidak ditemukan.' },
        { status: 404, headers: { 'Cache-Control': 'private, max-age=60' } }
      );
    }

    return new Response(Buffer.from(parsedBackground.base64, 'base64'), {
      headers: {
        'Cache-Control': 'private, max-age=300',
        'Content-Type': parsedBackground.mimeType,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: unknown) {
    console.error('[Staff Profile Background Error]:', error);
    return Response.json(
      { success: false, error: 'Gagal memuat background profil.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
