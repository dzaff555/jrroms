import { NextResponse } from 'next/server';
import { getActiveSession } from '@/lib/auth/active-session';
import { query } from '@/lib/database/db';
import { isAttendanceRole } from '@/types';
import { isValidProfileBackgroundDataUrl } from '@/lib/profile/background';
import { getProfileImageVersion } from '@/lib/profile/image-version';

export async function GET() {
  try {
    const active = await getActiveSession();
    if (!active) {
      return NextResponse.json(
        { success: false, error: 'Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }
    if (active.role === 'INACTIVE') {
      return NextResponse.json(
        { success: false, error: 'Role Nonaktif hanya memiliki akses ke Chat Staf.' },
        { status: 403 }
      );
    }
    const { session } = active;

    const rows = await query<{
      id: number;
      username: string;
      role: 'USER' | 'ADMIN' | 'DEVELOPER' | 'INACTIVE';
      real_name: string | null;
      nip: string | null;
      attendance_role: string | null;
      profile_photo: string | null;
      has_profile_background: boolean | number;
      updated_at: Date | string;
      roblox_username: string | null;
      discord_username: string | null;
      profile_completed: boolean;
    }[]>(
      'SELECT id, username, role, real_name, nip, attendance_role, profile_photo, profile_background IS NOT NULL AS has_profile_background, updated_at, roblox_username, discord_username, profile_completed FROM users WHERE id = ? LIMIT 1',
      [session.id]
    );

    const user = rows[0];
    if (!user) {
      return NextResponse.json({ success: false, error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
        real_name: user.real_name || '',
        nip: user.nip || null,
        attendance_role: user.attendance_role || 'CSOT',
        profile_photo: user.profile_photo || '',
        profile_background_preview: user.has_profile_background
          ? `/api/staff/${user.id}/background?v=${encodeURIComponent(getProfileImageVersion(user.updated_at))}`
          : '',
        roblox_username: user.roblox_username || '',
        discord_username: user.discord_username || '',
        profile_completed: Boolean(user.profile_completed),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memuat data profil.';
    console.error('[Profile GET Error]:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const active = await getActiveSession();
    if (!active) {
      return NextResponse.json(
        { success: false, error: 'Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }
    if (active.role === 'INACTIVE') {
      return NextResponse.json(
        { success: false, error: 'Role Nonaktif hanya memiliki akses ke Chat Staf.' },
        { status: 403 }
      );
    }
    const { session } = active;

    const body = await request.json();
    const profile_photo = typeof body.profile_photo === 'string' ? body.profile_photo.trim() : '';
    const hasProfileBackground = Object.hasOwn(body, 'profile_background');
    const profile_background = typeof body.profile_background === 'string'
      ? body.profile_background.trim()
      : '';

    if (hasProfileBackground && body.profile_background !== '' && (
      !profile_background ||
      !isValidProfileBackgroundDataUrl(profile_background)
    )) {
      return NextResponse.json(
        { success: false, error: 'Background profil harus berupa JPG, PNG, atau WebP dengan ukuran maksimal 2MB.' },
        { status: 400 }
      );
    }

    if (session.role === 'ADMIN') {
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const roblox_username = typeof body.roblox_username === 'string' ? body.roblox_username.trim() : '';
      const discord_username = typeof body.discord_username === 'string' ? body.discord_username.trim() : '';

      if (!username || username.length > 50) {
        return NextResponse.json(
          { success: false, error: 'Nama pengguna admin wajib diisi dan maksimal 50 karakter.' },
          { status: 400 }
        );
      }

      if (roblox_username.length > 100 || discord_username.length > 100) {
        return NextResponse.json(
          { success: false, error: 'Username Roblox dan Discord maksimal 100 karakter.' },
          { status: 400 }
        );
      }

      if (profile_photo && (
        profile_photo.length > 3_000_000 ||
        !profile_photo.startsWith('data:image/')
      )) {
        return NextResponse.json(
          { success: false, error: 'Foto profil tidak valid atau ukurannya melebihi batas.' },
          { status: 400 }
        );
      }

      const existingUsers = await query<{ id: number }[]>(
        'SELECT id FROM users WHERE username = ? AND id != ? LIMIT 1',
        [username, session.id]
      );
      if (existingUsers.length > 0) {
        return NextResponse.json(
          { success: false, error: 'Nama pengguna sudah digunakan oleh pengguna lain.' },
          { status: 409 }
        );
      }

      if (hasProfileBackground) {
        await query(
          'UPDATE users SET username = ?, profile_photo = ?, profile_background = ?, roblox_username = ?, discord_username = ? WHERE id = ?',
          [username, profile_photo || null, profile_background || null, roblox_username || null, discord_username || null, session.id]
        );
      } else {
        await query(
          'UPDATE users SET username = ?, profile_photo = ?, roblox_username = ?, discord_username = ? WHERE id = ?',
          [username, profile_photo || null, roblox_username || null, discord_username || null, session.id]
        );
      }
      return NextResponse.json({
        success: true,
        message: 'Biodata administrator berhasil diperbarui.',
        data: {
          username,
          profile_photo,
          ...(hasProfileBackground ? { profile_background } : {}),
          roblox_username,
          discord_username,
        },
      });
    }

    const roblox_username = typeof body.roblox_username === 'string' ? body.roblox_username.trim() : '';
    const discord_username = typeof body.discord_username === 'string' ? body.discord_username.trim() : '';

    if (!roblox_username) {
      return NextResponse.json(
        { success: false, error: 'Nama pengguna Roblox wajib diisi.' },
        { status: 400 }
      );
    }

    if (!discord_username) {
      return NextResponse.json(
        { success: false, error: 'Nama pengguna Discord wajib diisi.' },
        { status: 400 }
      );
    }

    const userRows = await query<{ attendance_role: string | null; profile_completed: boolean | number }[]>(
      'SELECT attendance_role, profile_completed FROM users WHERE id = ? LIMIT 1',
      [session.id]
    );

    const currentUser = userRows[0];
    if (!currentUser) {
      return NextResponse.json({ success: false, error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const attendanceRole = isAttendanceRole(currentUser.attendance_role)
      ? currentUser.attendance_role
      : 'CSOT';

    const profileCompletedColumns = await query<{ data_type: string }[]>(
      `SELECT data_type
       FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = 'users'
         AND column_name = 'profile_completed'`
    );
    const profileCompletedType = profileCompletedColumns[0]?.data_type;
    if (profileCompletedType !== 'boolean' && profileCompletedType !== 'smallint') {
      throw new Error(`Unsupported users.profile_completed column type: ${profileCompletedType ?? 'missing'}`);
    }
    const completedValue = profileCompletedType === 'boolean' ? 'TRUE' : '1';

    if (hasProfileBackground) {
      await query(
        `UPDATE users SET profile_photo = ?, profile_background = ?, attendance_role = ?, roblox_username = ?,
         discord_username = ?, profile_completed = ${completedValue} WHERE id = ?`,
        [profile_photo || null, profile_background || null, attendanceRole, roblox_username, discord_username, session.id]
      );
    } else {
      await query(
        `UPDATE users SET profile_photo = ?, attendance_role = ?, roblox_username = ?,
         discord_username = ?, profile_completed = ${completedValue} WHERE id = ?`,
        [profile_photo || null, attendanceRole, roblox_username, discord_username, session.id]
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Biodata berhasil disimpan.',
      data: {
        profile_photo,
        attendance_role: attendanceRole,
        ...(hasProfileBackground ? { profile_background } : {}),
        roblox_username,
        discord_username,
        profile_completed: true,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal menyimpan biodata.';
    console.error('[Profile POST Error]:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
