/**
 * AUTHENTICATION AND AUTHORIZATION
 *
 * This file handles:
 * - NextAuth.js configuration
 * - Entity-level permission checking
 * - Password hashing/verification
 *
 * SECURITY: Changes here affect data access control.
 */

import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import prisma from '../prisma';
import { UserRole } from '@prisma/client';

// ==================== TYPE EXTENSIONS ====================

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: UserRole;
    };
  }

  interface User {
    id: string;
    email: string;
    name?: string | null;
    role: UserRole;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
  }
}

// ==================== NEXTAUTH CONFIG ====================

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password required');
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        if (!user) {
          throw new Error('No user found with this email');
        }

        const isValid = await bcrypt.compare(credentials.password, user.passwordHash);

        if (!isValid) {
          throw new Error('Invalid password');
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET,
};

// ==================== PERMISSION CHECKING ====================

/**
 * Check if user has VIEW access to an entity
 *
 * Rules:
 * - ADMIN: Always has access
 * - Others: Must have EntityPermission record
 */
export async function checkEntityAccess(userId: string, entityId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  // Admins have access to all entities
  if (user?.role === 'ADMIN') {
    return true;
  }

  // Check specific entity permission
  const permission = await prisma.entityPermission.findUnique({
    where: {
      userId_entityId: {
        userId,
        entityId,
      },
    },
  });

  return !!permission;
}

/**
 * Check if user has WRITE access to an entity
 *
 * Rules:
 * - ADMIN: Always has write access
 * - EDITOR: Has write access if they have any permission to the entity
 * - VIEWER: Only if they have FULL access level
 */
export async function checkEntityWriteAccess(userId: string, entityId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  // Admins and Editors have write access if they have entity access
  if (user?.role === 'ADMIN' || user?.role === 'EDITOR') {
    const hasAccess = await checkEntityAccess(userId, entityId);
    if (hasAccess) return true;
  }

  // Check for FULL access level
  const permission = await prisma.entityPermission.findUnique({
    where: {
      userId_entityId: {
        userId,
        entityId,
      },
    },
  });

  return permission?.accessLevel === 'FULL';
}

// ==================== USER ENTITY ACCESS ====================

/**
 * Get all entities a user has access to
 *
 * Rules:
 * - ADMIN: Returns all entities
 * - Others: Returns only entities with permission records
 */
export async function getUserEntities(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  // Admins see all entities
  if (user?.role === 'ADMIN') {
    return prisma.entity.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // Others see only entities they have permission for
  const permissions = await prisma.entityPermission.findMany({
    where: { userId },
    select: { entityId: true },
  });

  return prisma.entity.findMany({
    where: {
      id: { in: permissions.map((p) => p.entityId) },
    },
    orderBy: { name: 'asc' },
  });
}

// ==================== PASSWORD UTILITIES ====================

/**
 * Hash password for user creation/update
 * Uses bcrypt with 12 rounds
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
