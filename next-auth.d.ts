import type { DefaultSession } from "next-auth";

// The panel has exactly two accounts (see auth.ts): the owner ("admin",
// full control) and a helper ("editor", add/edit but never delete).
// The role rides on the JWT and is mirrored onto the session so admin
// pages, components and server actions can gate destructive work.
declare module "next-auth" {
  interface User {
    role?: string;
  }
  interface Session {
    user: {
      role?: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
  }
}
