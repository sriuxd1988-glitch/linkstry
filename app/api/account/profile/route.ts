import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, crossSiteBlock } from '@/lib/user-auth';
import { hashPassword, verifyPassword } from '@/lib/password';
import { PASSWORD_MIN } from '@/lib/account';

const UpdateNameSchema = z.object({
  action: z.literal('update_name'),
  name: z.string().trim().min(1, 'Please enter a name').max(70, 'Name must be 70 characters or less'),
});

const ChangePasswordSchema = z
  .object({
    action: z.literal('change_password'),
    currentPassword: z.string().min(1, 'Please enter your current password'),
    newPassword: z
      .string()
      .min(PASSWORD_MIN, `New password must be at least ${PASSWORD_MIN} characters`)
      .max(200, 'Password is too long')
      .refine((p) => /[a-z]/i.test(p) && /\d/.test(p), 'New password must contain at least one letter and one number'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export async function POST(request: NextRequest) {
  const blocked = await crossSiteBlock(request);
  if (blocked) return blocked;

  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: 'You must be signed in to perform this action.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }

  if (body.action === 'update_name') {
    const parsed = UpdateNameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid name' }, { status: 400 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: { name: parsed.data.name },
      select: { id: true, name: true, email: true },
    });

    return NextResponse.json({ ok: true, name: updatedUser.name });
  }

  if (body.action === 'change_password') {
    const parsed = ChangePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid password data' }, { status: 400 });
    }

    const { currentPassword, newPassword } = parsed.data;

    // Fetch existing user password hash
    const user = await prisma.user.findUnique({
      where: { id: currentUser.id },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    // Verify current password if user has a password set
    if (user.passwordHash) {
      const match = await verifyPassword(currentPassword, user.passwordHash);
      if (!match) {
        return NextResponse.json({ error: 'The current password you entered is incorrect.' }, { status: 400 });
      }
    }

    // Hash new password
    const newHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: currentUser.id },
      data: { passwordHash: newHash },
    });

    return NextResponse.json({ ok: true, message: 'Password has been updated successfully.' });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
