import { createContext, useContext, useEffect } from "react";
import { supabase } from "@/api/supabase";
const Auth = createContext(null);
export const useAuth = () => useContext(Auth);
export async function logout() {
  await supabase().auth.signOut({ scope: "local" });
  location.replace("/login");
}
export function AuthProvider({ children }) {
  useEffect(() => {
    if (
      !import.meta.env.VITE_SUPABASE_URL ||
      !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    )
      return;
    let previous;
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      if (previous && previous !== session?.user.id) location.replace("/login");
      previous = session?.user.id;
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return <Auth.Provider value={{ logout }}>{children}</Auth.Provider>;
}
