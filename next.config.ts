import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/tt",
        destination: "/?utm_source=tiktok&utm_medium=organic",
        permanent: false,
      },
      {
        source: "/ig",
        destination: "/?utm_source=instagram&utm_medium=organic",
        permanent: false,
      },
      {
        source: "/yt",
        destination: "/?utm_source=ytshorts&utm_medium=organic",
        permanent: false,
      },
      {
        source: "/th",
        destination: "/?utm_source=threads&utm_medium=organic",
        permanent: false,
      },
      {
        source: "/x",
        destination: "/?utm_source=x&utm_medium=organic",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;