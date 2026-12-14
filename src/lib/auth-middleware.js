import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/api/supabase";
import { withDatabase } from "./database.server";

export const requireUser = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { data } = await supabase().auth.getSession();
    return next({ sendContext: { token: data.session?.access_token } });
  })
  .server(async ({ next, context }) => {
    if (!context.token) throw new Error("Sign in required.");
    const {
      data: { user },
      error,
    } = await supabase().auth.getUser(context.token);
    if (error || !user?.email_confirmed_at || !user.email)
      throw new Error("Verified email required.");
    return withDatabase(user.email.toLowerCase(), (db, actor) =>
      next({ context: { db, actor } }),
    );
  });
