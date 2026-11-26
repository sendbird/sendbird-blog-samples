# Marketplace (Next.js)

A minimal marketplace: a product list, product detail pages with mock data, and a
demo login. There is no chat yet.

- Demo accounts: two buyers and two sellers (`lib/auth/users.ts`), no password.
- The signed-in user is kept in a signed httpOnly cookie. Server code reads it with
  `getCurrentUser()` from `lib/auth/session.ts`.

```bash
cp .env.example .env.local   # then set SESSION_SECRET to a long random string
npm install
npm run dev
```

## Limits of the demo login

The demo login stands in for your real authentication. Do not ship it:

- There is no password, so anyone can sign in as any demo user.
- Login and logout forms have no CSRF protection.
- The session cookie carries a signed expiry time, but nothing is stored on the server,
  so a copied cookie stays valid until it expires, even after logout.

Replace `getCurrentUser()` with your auth library's current-user function; the chat code
only depends on that function.
