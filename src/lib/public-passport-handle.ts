import { unstable_cache } from "next/cache";
import { resolveAnonymousPassportHandle } from "./anonymous-passport-handle";

/** Anonymous only: private aliases never enter a public cache or redirect. */
export const resolvePublicPassportHandle = unstable_cache(resolveAnonymousPassportHandle,
  ["public-passport-handles-v1"], { revalidate: 600, tags: ["public-cards"] });
