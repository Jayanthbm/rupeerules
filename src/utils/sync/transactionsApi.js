import { getSupabaseClient } from "./supabaseClient";
import { getMonthDateBounds, summarizeByCategory } from "../transactionMapping";

/**
 * Fetch Expense transactions for the given YYYY-MM month from the shared
 * `jexpense` Supabase tables (`transactions` + `categories`), grouped by category.
 */
export async function fetchMonthExpenseSummary(monthKey) {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: "Cloud sync is not configured." };
  }

  const { data: sessionData } = await client.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) {
    return { success: false, error: "Sign in on the Sync page first to load transactions." };
  }

  const bounds = getMonthDateBounds(monthKey);
  if (!bounds) {
    return { success: false, error: "Invalid month key." };
  }

  try {
    const [{ data, error }, { data: cats, error: catsError }] = await Promise.all([
      client
        .from("transactions")
        .select("amount, category_id, categories(name)")
        .eq("user_id", userId)
        .eq("type", "Expense")
        .gte("transaction_timestamp", bounds.start)
        .lt("transaction_timestamp", bounds.end),
      client
        .from("categories")
        .select("id, name")
        .eq("user_id", userId)
        .eq("type", "Expense"),
    ]);

    if (error) throw error;
    if (catsError) throw catsError;

    const summaries = summarizeByCategory(data || [], cats || []);
    return { success: true, summaries, txCount: (data || []).length };
  } catch (err) {
    return { success: false, error: err.message || "Failed to fetch transactions." };
  }
}
