"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { getAuthUser } from "@/features/auth/dal";
import { rememberRole } from "@/features/auth/role-cookie";
import { claimVendor } from "./claim";
import { isClaimToken } from "./token";

// "Yes, this is my page" on the claim page. The locale comes from a hidden field: getLocale is not
// available in Server Actions. Anything that went wrong is shown by the claim page it returns to.
export async function confirmClaim(formData: FormData): Promise<void> {
  const locale = toLocale(formData.get("locale")?.toString());
  const token = formData.get("token")?.toString();
  if (!isClaimToken(token)) return redirect({ href: "/", locale });

  const user = await getAuthUser();
  if (!user || !(await claimVendor(user, token, locale))) return redirect({ href: `/claim/${token}`, locale });

  await rememberRole("vendor");
  revalidatePath("/[locale]/account", "page");
  revalidatePath("/admin", "layout");
  redirect({ href: "/account", locale });
}
