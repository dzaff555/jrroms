import { NextResponse } from 'next/server';
import { query, testConnection } from '@/lib/database/db';
import { comparePassword, signToken, TOKEN_COOKIE_NAME } from '@/lib/auth/auth';
import { User, AuthSession, AttendanceRole, isAttendanceRole } from '@/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nip, password, rememberMe } = body;
    const loginNip = typeof nip === 'string' ? nip.trim() : '';

    // Check connection first
    const connCheck = await testConnection();
    if (!connCheck.connected) {
      const configError = connCheck.error?.startsWith('Production requires DATABASE_URL')
        ? connCheck.error
        : connCheck.error?.startsWith('Production PostgreSQL is configured to use localhost')
          ? connCheck.error
          : connCheck.error?.startsWith('DB_SSL_MODE=required')
            ? connCheck.error
            : connCheck.error?.toLowerCase().includes('too many connections')
              ? 'Server database sedang mencapai batas koneksi. Coba lagi sebentar; jika masih gagal, restart deployment aplikasi.'
              : 'Koneksi database PostgreSQL gagal. Periksa DATABASE_URL dan konfigurasi SSL database pada environment server.';

      return NextResponse.json(
        {
          success: false,
          error: configError,
        },
        { status: 503 }
      );
    }

    if (!loginNip || typeof password !== 'string' || !password) {
      return NextResponse.json(
        { success: false, error: 'NIP dan kata sandi wajib diisi.' },
        { status: 400 }
      );
    }

    const users = await query<User[]>(
      'SELECT id, username, email, password, role, status FROM users WHERE nip = ? LIMIT 2',
      [loginNip]
    );

    if (!users || users.length === 0) {
      return NextResponse.json(
        { success: false, error: 'NIP atau kata sandi salah.' },
        { status: 401 }
      );
    }
    if (users.length > 1) {
      return NextResponse.json(
        { success: false, error: 'NIP ini terdaftar pada lebih dari satu akun. Hubungi administrator untuk memperbaikinya.' },
        { status: 409 }
      );
    }

    const user = users[0];

    // Check account status
    if (user.status === 'DISABLED') {
      return NextResponse.json(
        { success: false, error: 'Akun Anda telah dinonaktifkan oleh Administrator.' },
        { status: 403 }
      );
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password || '');
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'NIP atau kata sandi salah.' },
        { status: 401 }
      );
    }

    // Create session payload
    let profileData: {
      attendance_role?: string | null;
      profile_completed?: boolean | number | string | null;
    } = {};

    try {
      const profileRows = await query<{
        attendance_role?: string | null;
        profile_completed?: number | boolean | null;
      }[]>(
        'SELECT attendance_role, profile_completed FROM users WHERE id = ? LIMIT 1',
        [user.id]
      );

      if (profileRows && profileRows.length > 0) {
        profileData = profileRows[0];
      }
    } catch {
      profileData = {};
    }

    const normalizedAttendanceRole: AttendanceRole = isAttendanceRole(profileData.attendance_role)
      ? profileData.attendance_role
      : 'CSOT';

    const profileCompleted =
      profileData.profile_completed === true ||
      profileData.profile_completed === 1 ||
      profileData.profile_completed === '1';

    const sessionPayload: AuthSession = {
      id: user.id,
      username: user.username,
      email: user.email || '',
      role: user.role,
      status: user.status,
      attendance_role: normalizedAttendanceRole,
      profile_completed: profileCompleted,
    };

    const expiresIn = rememberMe ? '30d' : '7d';
    const token = signToken(sessionPayload, expiresIn);

    const redirectUrl = user.role === 'INACTIVE'
      ? '/chat'
      : user.role === 'ADMIN'
      ? '/admin/dashboard'
      : !profileCompleted
        ? '/complete-profile'
        : user.role === 'DEVELOPER'
          ? '/developer/tasks'
          : '/dashboard';

    const response = NextResponse.json({
      success: true,
      message: 'Berhasil masuk!',
      data: {
        user: sessionPayload,
        redirectUrl,
      },
    });

    // Set secure cookie
    const maxAge = rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
    response.cookies.set({
      name: TOKEN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge,
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server saat proses masuk.';
    console.error('[Login API Error]:', error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
