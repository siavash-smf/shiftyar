import type { NextConfig } from "next"

const config: NextConfig = {
  // The agent's card, instructions, skills, knowledge and bookings are plain files, read at run time.
  outputFileTracingIncludes: { "/**": ["./content/**/*"] },
  serverExternalPackages: ["ws"],
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }]
  },
}

export default config
