import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
) {
  try {
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existingByUid.length > 0) {
      return existingByUid[0];
    }

    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingByEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({ uid })
        .where(eq(users.userId, existingByEmail[0].userId))
        .returning();
      return updated[0];
    }

    const fallbackName =
      displayName && displayName.trim().length > 0
        ? displayName.trim().slice(0, 100)
        : email.split('@')[0].slice(0, 100);

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fallbackName,
        passwordHash: 'firebase-oauth',
        whatsappNumber: '',
        role: 'Customer',
        verificationStatus: 'Pending',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Failed to get or create user:', error);
    throw new Error('Database user lookup failed. Please try again.', {
      cause: error,
    });
  }
}
