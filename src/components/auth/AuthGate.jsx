import { redirect } from "@tanstack/react-router";
import { currentActor } from "@/lib/queries";
import { supabase } from "@/api/supabase";
import { logout } from "@/lib/AuthContext";
export async function requireSignedIn() {
  if (
    !import.meta.env.VITE_SUPABASE_URL ||
    !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  )
    throw redirect({ to: "/login" });
  if (!(await supabase().auth.getSession()).data.session)
    throw redirect({ to: "/login" });
  const actor = await currentActor();
  const { data } = await supabase().auth.getSession();
  return {
    actor: {
      ...actor,
      user: {
        ...actor.user,
        data: { language: data.session?.user.user_metadata.language },
      },
    },
  };
}
export function AuthGateError({ error }) {
  return (
    <main className="p-10">
      <p>{error.message}</p>
      <button onClick={logout}>Return to login</button>
    </main>
  );
}
