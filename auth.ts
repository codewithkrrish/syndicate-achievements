import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";

// Panel authentication — exactly two accounts, no registration, no user
// table; credentials live in environment variables, so the database
// never holds password material.
// - The owner: ADMIN_USERNAME + ADMIN_PASSWORD_HASH, role "admin" —
//   full control, including deleting records.
// - The helper: EDITOR_USERNAME + EDITOR_PASSWORD_HASH, role "editor" —
//   can add and edit records but can NEVER delete: the delete button is
//   hidden for this account, its delete page refuses, and the delete
//   server action rejects it (added 2026-11-29 on Krrish's order).
// - Passwords are only ever compared as bcrypt hashes. A plaintext is
//   never written to code, seed, or docs.
// - Sessions are JWTs in an httpOnly cookie (Auth.js default), signed with
//   AUTH_SECRET; the role rides on the token (see auth.config.ts).

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username =
          typeof credentials?.username === "string" ? credentials.username : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";
        if (!username || !password) return null;

        // Bcrypt hashes are full of "$" — and .env loaders with variable
        // expansion (Next.js applies dotenv-expand locally) read "$12$abc"
        // as variable references and mangle the value. The documented local
        // form therefore escapes every dollar (\$), which expansion turns
        // back into a literal $. This unescape is the safety net for the
        // opposite path (escaped value pasted somewhere with no expansion,
        // e.g. directly into Vercel): a raw bcrypt hash never contains a
        // backslash, so stripping "\$" can only repair, never corrupt.
        const unescape = (h: string | undefined) => h?.replace(/\\\$/g, "$");

        // The two accounts. An account whose env pair is unset simply does
        // not exist — the helper login stays dark until it is configured.
        const accounts = [
          {
            username: process.env.ADMIN_USERNAME,
            hash: unescape(process.env.ADMIN_PASSWORD_HASH),
            role: "admin",
          },
          {
            username: process.env.EDITOR_USERNAME,
            hash: unescape(process.env.EDITOR_PASSWORD_HASH),
            role: "editor",
          },
        ];

        // Username comparison is exact; password comparison is bcrypt.
        // Both must pass. Any failure returns null, and the login page shows
        // one generic error — never which field was wrong.
        for (const account of accounts) {
          if (!account.username || !account.hash) continue;
          if (username !== account.username) continue;
          const ok = await bcrypt.compare(password, account.hash);
          if (!ok) return null;
          return { id: account.role, name: username, role: account.role };
        }
        return null;
      },
    }),
  ],
});
